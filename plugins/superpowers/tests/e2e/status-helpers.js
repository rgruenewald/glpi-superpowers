const { test, expect } = require('@playwright/test');
const { promisify } = require('node:util');
const { execFile, execFileSync } = require('node:child_process');
const path = require('node:path');
// The release or workspace shell owns the binding. Never resolve a replacement on a retry
// or in a new Playwright worker. Other projects and Mailpit use Compose.
function dockerArgs(input, args) {
  const env = process.env;
  const context = env.SUPERPOWERS_DOCKER_CONTEXT || 'rootless';
  const project = env.COMPOSE_PROJECT_NAME;
  const serviceIndex = args[2] === '--user' ? 4 : 2;
  const service = args[serviceIndex];
  let command = ['compose', ...args];
  if (args[0] === 'exec' && (env.SP_E2E_PROJECT || /^(?:superpowers-release-\d+|workspace-[a-z0-9]+-sp2)$/.test(project))) {
    const id = service === 'db' ? env.SP_E2E_DB_ID : env.SP_E2E_GLPI_ID;
    if (args[1] !== '-T' || !['glpi', 'db'].includes(service) || !/^[a-f0-9]{64}$/.test(id)
        || env.SP_E2E_PROJECT !== project || env.SP_E2E_CONTEXT !== context) {
      throw new Error('Expected one running bound CI container: ' + service);
    }
    command = ['exec', ...(input ? ['-i'] : []), ...args.slice(2, serviceIndex), id, ...args.slice(serviceIndex + 1)];
  }
  return ['--context', context, ...command];
}
const options = { cwd: path.resolve(__dirname, '../../../..'), encoding: 'utf8' };
function composeWithInput(input, ...args) {
  return execFileSync('docker', dockerArgs(input, args), { ...options, input });
}

// Only the existing default account is independent of these fresh tickets.
// Join both branches even on failure, before teardown or a worker retry.
async function loginWithTicket(page, scenario = 'basic') {
  const { login } = require('./fixture-login');
  const args = dockerArgs(undefined, ['exec', '-T', '--user', 'www-data', 'glpi', 'php',
    '/usr/local/bin/e2e-fixture.php', scenario]);
  const [fixture, session] = await Promise.allSettled([
    promisify(execFile)('docker', args, options), login(page),
  ]);
  if (fixture.status === 'rejected') throw fixture.reason;
  if (session.status === 'rejected') throw session.reason;
  return JSON.parse(fixture.value.stdout);
}
const compose = (...args) => composeWithInput(undefined, ...args);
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
module.exports={loginWithTicket,compose,composeWithInput,sql,mailURL,mailIDs,openDock,restartMailpit,testWithoutMail};
