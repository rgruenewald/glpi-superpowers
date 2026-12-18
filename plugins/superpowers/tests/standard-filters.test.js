const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

test('one tree: protected groups and presets, independent switches and shared searches', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(1800);
    const defaults = {
        open: {enabled:true, group:'team', label:'', days:0},
        idle: {enabled:false, group:'team', label:'', days:7},
    };
    const data = {groups:{team:'Alle', mine:'Meine'}, labels:{open:'Offen', idle:'Seit %d Tagen'}, defaults, matches:{open:5}, deletable:{7:'fingerprint'}};
    await page.setContent(`<html lang="de"><form><input type="hidden" disabled name="standards" data-standard-editor='${JSON.stringify(data)}'>
      <div id="sp-group-editor" data-searches='{"5":"Alt","7":"Eigene"}'></div><div id="sp-group-preview"></div>
      <div id="sp-search-management"></div><span data-unsaved hidden></span>
      <details id="sp-advanced"><textarea id="sp-searches">{}</textarea></details></form></html>`);
    await page.addScriptTag({path: require.resolve('../public/js/search-groups.js')});
    const settings = async () => JSON.parse(await page.locator('[name=standards]').inputValue());
    const group = page.locator('[data-standard-group=team]');
    assert.equal(await group.getByText('×').count(), 0);
    assert.equal(await page.locator('.sp-delete-search').count(), 1);
    assert.equal(await page.locator('#sp-group-editor').getByText('Weitere Suchen').count(), 1);
    page.once('dialog', dialog => dialog.dismiss());
    await page.locator('.sp-delete-search').click();
    assert.ok(await page.locator('#sp-search-7').isVisible());
    await group.locator('[data-preset=idle]').check();
    await group.locator('[id^=sp-plus]').click();
    await group.locator('select').first().selectOption('7');
    assert.deepEqual((await settings())._groups.team.ids, [7]);
    assert.equal(await page.getByText('Weitere Suchen').count(), 0);
    assert.equal(await page.locator('#sp-group-editor .sp-delete-search, #sp-group-editor a').count(), 0);
    const management = page.locator('#sp-search-management');
    assert.equal(await management.locator('.sp-delete-search').count(), 1);
    await page.locator('[data-unsaved]').evaluate(node => { node.hidden = false; });
    const blocked = page.waitForEvent('dialog');
    page.once('dialog', dialog => dialog.dismiss());
    await management.locator('.sp-delete-search').click();
    assert.equal((await blocked).type(), 'alert');
    await group.locator('[data-group-toggle]').uncheck();
    assert.equal((await settings()).idle.enabled, true);
    assert.doesNotMatch(await page.innerText('#sp-group-preview'), /Eigene|Offen|Alt/);
    await group.locator('[data-group-toggle]').check();
    assert.match(await page.innerText('#sp-group-preview'), /Eigene/);
    await group.locator('[data-preset=open]').uncheck();
    assert.doesNotMatch(await page.innerText('#sp-group-preview'), /Offen|Alt/);
    await group.getByText('×').click();
    assert.deepEqual((await settings())._groups.team.ids, []);
    assert.equal(await page.locator('#sp-search-7').count(), 1);
    await group.locator('#sp-grip-idle').press('Alt+ArrowUp');
    assert.equal(Object.keys(await settings())[0], 'idle');
    assert.equal(await page.locator('[id^=sp-edit-], .ti-settings, [title="Standardfilter zurücksetzen"]').count(), 0);
    await page.locator('#sp-grip-idle').dragTo(page.locator('[data-standard-group=mine]'));
    assert.equal((await settings()).idle.group, 'team');
    await page.addStyleTag({path: require.resolve('../public/css/search-groups.css')});
    assert.equal(await group.locator('[data-group-toggle]').evaluate(e => getComputedStyle(e).padding), '0px');
    await page.locator('#sp-add-group').click();
    await page.locator('#sp-label-0').fill('Support');
    await page.locator('#sp-picker-0').selectOption('7');
    for (const accept of [false, true]) {
        page.once('dialog', dialog => accept ? dialog.accept() : dialog.dismiss());
        await page.locator('#sp-plus-team').click();
        await page.locator('#sp-picker-team').selectOption('7');
        assert.equal(await page.locator('#sp-label-0').count(), Number(!accept));
        assert.deepEqual((await settings())._groups.team.ids, accept ? [7] : []);
    }
    await page.locator('#sp-shared-7').uncheck();
    assert.deepEqual((await settings())._hidden, [7]);
    assert.doesNotMatch(await page.innerText('#sp-group-preview'), /Eigene/);
    assert.equal(await management.getByText('Eigene (#7)').getAttribute('href'), '/front/savedsearch.form.php?id=7');
});
