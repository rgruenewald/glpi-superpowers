// node --test plugins/superpowers/tests/search-groups.test.mjs (Playwright Chromium, no GLPI server)
import {test, before, after} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function editor(t, initial = '{}', separateLanding = true) {
  const page = await browser.newPage({viewport: {width: 390, height: 844}});
  t.after(() => page.close());
  page.setDefaultTimeout(2000);
  await page.setContent(`<form id="superpowers-settings">
    <fieldset ${separateLanding ? 'id="sp-groups"' : ''}><div id="sp-group-editor" data-searches='{"5":"A <img>","9":"B"}'></div>
    <details open id="sp-advanced"><summary>JSON</summary><textarea name="searches" id="sp-searches"></textarea></details></fieldset>
  </form>`);
  const raw = page.locator('#sp-searches');
  await raw.fill(initial);
  await page.addScriptTag({path: fileURLToPath(new URL('../public/js/search-groups.js', import.meta.url))});
  return {page, raw, data: async () => JSON.parse(await raw.inputValue()),
    valid: () => page.locator('form').evaluate(form => form.checkValidity())};
}

test('add, name, reorder and move without dropping unknown IDs or empty source groups', async t => {
  const {page, raw, data, valid} = await editor(t, '{"landing":99,"groups":[{"label":"First","ids":[42,5]}]}');
  const click = name => page.getByRole('button', {name, exact: true}).click();
  assert.equal(await raw.isVisible(), false);
  assert.equal(await page.getByLabel('Start view').count(), 0);
  assert.equal(await page.locator('img').count(), 0);
  assert.equal(await page.getByRole('button', {name:/Move up|Move down/}).count(), 0);
  await page.locator('#sp-grip-5').press('Alt+ArrowUp');
  assert.deepEqual((await data()).groups[0].ids, [5, 42]);
  await click('Add group');
  assert.equal(await valid(), false);
  await page.keyboard.type('Second');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#sp-label-1').getAttribute('type'), 'text');
  await page.locator('#sp-picker-1').selectOption('5');
  assert.deepEqual((await data()).groups[0].ids, [42]);
  assert.equal(await page.locator('#sp-picker-1').isVisible(), false);
  assert.equal(await valid(), true);
  await page.locator('#sp-handle-1').dragTo(page.locator('#sp-handle-0'));
  assert.deepEqual(await data(), {landing:99, groups:[{label:'Second',ids:[5]}, {label:'First',ids:[42]}]});
  await click('Add filter: Group 1');
  assert.ok(await page.locator('#sp-picker-0').isVisible());
  await page.locator('#sp-search-9 .sp-grip').dragTo(page.locator('#sp-handle-0'));
  assert.deepEqual((await data()).groups[0].ids,[5,9]);
  assert.equal(await page.locator('div.sp-branch').count(), 0);
  await page.locator('#sp-grip-9').dragTo(page.locator('#sp-search-5'));
  assert.deepEqual((await data()).groups[0].ids,[9,5]);
  await page.locator('#sp-handle-0').dragTo(page.locator('#sp-handle-1'));
  assert.deepEqual(await data(), {landing:99,groups:[{label:'First',ids:[42]},{label:'Second',ids:[9,5]}]});
  assert.equal(await valid(), true);
});

test('legacy combined form retains the start view and flags empty source groups', async t => {
  const {page, data, valid} = await editor(t, '{"landing":99,"groups":[{"label":"First","ids":[42]},{"label":"Second","ids":[5]}]}', false);
  assert.equal(await page.getByLabel('Start view').inputValue(), '99');
  await page.locator('#sp-handle-1').press('Alt+ArrowUp');
  await page.click('#sp-plus-0');
  await page.locator('#sp-picker-0').selectOption('42');
  assert.equal(await valid(), false);
  await page.getByRole('button', {name:'Remove: Group 2'}).click();
  await page.getByRole('button', {name:'Remove: #42'}).click();
  await page.getByLabel('Start view').selectOption('9');
  assert.deepEqual(await data(), {landing:9, groups:[{label:'Second',ids:[5]}]});
  assert.equal(await valid(), true);
});

test('autosave commits standard and custom assignments together and renews the delete token', async t => {
  const page = await browser.newPage();
  t.after(() => page.close());
  page.setDefaultTimeout(2500);
  await page.setContent(`<main id="superpowers-settings"><form data-autosave>
    <input type="checkbox" name="sidebar_counts">
    <fieldset id="sp-groups">
      <input type="hidden" disabled name="standards" data-standard-editor='{"groups":{"team":"Team"},"defaults":{},"matches":{},"deletable":{"9":"old"}}'>
      <div id="sp-group-editor" data-searches='{"5":"A","9":"B"}'></div>
      <details id="sp-advanced"><summary>JSON</summary><textarea name="searches" id="sp-searches">{"groups":[]}</textarea></details>
    </fieldset><div id="sp-search-management"></div></form></main>`);
  await page.evaluate(() => {
    window.sent = [];
    window.fetch = async (_, {body}) => {
      window.sent.push(Object.fromEntries(body));
      return new Response(JSON.stringify({saved:true, searchTokens:{old:'new'}}));
    };
  });
  for (const name of ['search-groups.js','autosave.js']) {
    await page.addScriptTag({path:fileURLToPath(new URL('../public/js/' + name, import.meta.url))});
  }
  await page.click('#sp-plus-team');
  await page.selectOption('#sp-picker-team','5');
  await page.waitForSelector('#sp-save-status.bg-success');
  await page.click('#sp-advanced summary');
  await page.fill('#sp-searches', '{ "groups": [] }');
  // Keep the JSON field focused: a real blur commits immediately. Exercise
  // unrelated edits during the debounce without forcing an early commit.
  await page.evaluate(() => {
    document.querySelector('#sp-shared-5').click();
    document.querySelector('[name=sidebar_counts]').click();
  });
  await page.waitForSelector('#sp-save-status.bg-warning');
  await page.waitForFunction(() => window.sent.length >= 3);
  await page.waitForSelector('#sp-save-status.bg-success');
  const sent = await page.evaluate(() => window.sent);
  assert.equal(sent.length, 3);
  assert.deepEqual(JSON.parse(sent[0].standards)._groups.team.ids, [5]);
  assert.deepEqual(JSON.parse(sent[0].searches), {groups:[]});
  assert.deepEqual(sent[1], {sidebar_counts:'on', inline_save:'1'});
  assert.deepEqual(JSON.parse(sent[2].standards)._hidden, [5]);
  assert.deepEqual(JSON.parse(sent[2].searches), {groups:[]});
  // The autosave response lacks a removal receipt. Finish both dialogs before teardown.
  const confirmation = page.waitForEvent('dialog');
  const click = page.click('.sp-delete-search');
  const dialog = await confirmation;
  assert.equal(dialog.type(), 'confirm');
  const warning = page.waitForEvent('dialog');
  await dialog.accept();
  const alert = await warning;
  assert.match(alert.message(), /Deletion not confirmed/);
  await alert.accept();
  await click;
  assert.equal(await page.locator('form').evaluate(form => form.inert), false);
  assert.deepEqual(await page.evaluate(() => window.sent.at(-1)), {id:'9',expected:'new'});
});

test('invalid advanced text remains intact and blocks stale visual edits until fixed', async t => {
  const {page, raw, valid} = await editor(t, '{');
  assert.equal(await raw.isVisible(), true);
  for (const value of ['{', '[]', '{"landing":1.0}', '{"landing":1,"landing":2}', '{"extra":1}',
    '{"groups":[{"label":"One","ids":[2,2]}]}', '{"groups":[{"label":"One","ids":[-1]}]}']) {
    await raw.fill(value);
    assert.equal(await valid(), false);
    assert.equal(await raw.inputValue(), value);
    assert.equal(await page.locator('#sp-group-editor button').count(), 0);
    assert.ok(await page.locator('#sp-searches-error').textContent());
  }
  for (const value of ['{"groups":[{"label":"Missing","ids":[99999]}]}', '{"groups":[{"label":"Empty","ids":[]}]}', '{"groups":[{"label":"  ","ids":[5]}]}']) {
    await raw.fill(value);
    assert.equal(await valid(), false);
    assert.equal(await raw.getAttribute('aria-invalid'), 'true');
  }
  const fixed = ' { "groups" : [{"label":"A: 1.0","ids":[9]}] } ';
  await raw.fill(fixed);
  assert.equal(await valid(), true);
  assert.equal(await raw.inputValue(), fixed);
  assert.equal(await page.getByLabel('Group name').inputValue(), 'A: 1.0');
  await page.getByLabel('Group name').fill('   ');
  assert.equal(await valid(), false);
  await page.getByLabel('Group name').fill('s');
  assert.equal(await valid(), true);
  await page.getByLabel('Group name').fill('ä'.repeat(6100));
  assert.equal(await valid(), false);
  assert.match(await raw.inputValue(), /ä{6100}/);
});
