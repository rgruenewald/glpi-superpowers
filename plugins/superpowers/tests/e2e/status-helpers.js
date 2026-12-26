const { test, expect } = require('@playwright/test');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const docker = (...args) => execFileSync('docker', [
  '--context', process.env.SUPERPOWERS_DOCKER_CONTEXT || 'rootless', ...args,
], {cwd: path.resolve(__dirname, '../../../..'), encoding: 'utf8'});

// Only the packaged CI worker owns stable DB and GLPI containers for its lifetime.
// Resolve them through this stack's Compose model. Never cache Mailpit or sessions.
const containers = new Map();
function compose(...args) {
  const project = process.env.COMPOSE_PROJECT_NAME;
  const serviceIndex = args[2] === '--user' ? 4 : 2;
  const service = args[serviceIndex];
  if (process.env.RELEASE_E2E_ALL === '1' && /^superpowers-release-\d+$/.test(project)
      && args[0] === 'exec' && args[1] === '-T' && ['db', 'glpi'].includes(service)) {
    const key = [process.env.SUPERPOWERS_DOCKER_CONTEXT, project, service].join(':');
    if (!containers.has(key)) {
      const id = docker('compose', 'ps', '-q', service).trim();
      if (!/^[a-f0-9]{64}$/.test(id)) throw new Error('Expected one running CI container: ' + service);
      containers.set(key, id);
    }
    return docker('exec', ...args.slice(2, serviceIndex), containers.get(key), ...args.slice(serviceIndex + 1));
  }
  return docker('compose', ...args);
}
const sql = query => compose('exec','-T','db','mariadb','-uglpi','-pglpi','--batch','--skip-column-names','glpi','-e',query).trim();
const mailURL = process.env.SUPERPOWERS_MAIL_URL || 'http://127.0.0.1:8025';
async function restartMailpit(request) {
  // A started container can still reset connections. Keep its mailbox and wait
  // for both Mailpit's readyz health check and the published HTTP endpoint.
  const id = compose('ps', '-aq', 'mailpit').trim();
  expect(id).not.toBe('');
  compose('up', '-d', '--no-deps', '--no-recreate', '--wait', '--wait-timeout', '30', 'mailpit');
  expect(compose('ps', '-q', 'mailpit').trim()).toBe(id);
  await expect.poll(async () => {
    try { return (await request.get(mailURL + '/api/v1/info', {timeout: 1500})).ok(); } catch { return false; }
  }, {message: 'Mailpit API must respond after the SMTP outage'}).toBe(true);
}
async function mailIDs(request) {
 const response=await request.get(mailURL+'/api/v1/messages?limit=10000');
 if (!response.ok()) throw new Error('Mailpit unavailable');
 return (await response.json()).messages.map(m=>m.ID).sort();
}
async function openDock(page, mode = 'email') {
  const action = mode === 'email' ? 'reply' : 'internal_note';
  await page.locator('.superpowers-action-' + action).click();
  const dock = page.locator('#superpowers-dock');
  await expect(dock).toBeVisible();
  await expect(dock.locator('[data-delivery-mode][value=' + mode + ']')).toBeChecked();
  await expect(dock.locator('[data-superpowers-panel=' + mode + ']')).toBeVisible();
  return dock;
}
const testWithoutMail = test.extend({
  unchangedMailbox: [async ({ request }, use) => {
    const before = await mailIDs(request);
    await use();
    expect(await mailIDs(request)).toEqual(before);
  }, { auto: true }],
});
module.exports={compose,sql,mailURL,mailIDs,openDock,restartMailpit,testWithoutMail};
