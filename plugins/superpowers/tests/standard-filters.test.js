const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

test('visual editor preserves unavailable search IDs and their group labels on every redraw', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(1800);
    await page.setContent(`<form><fieldset id="sp-groups">
      <input type="hidden" data-standard-editor='{"groups":{},"defaults":{},"matches":{}}'>
      <div id="sp-group-editor" data-searches='{"7":"Shared"}'></div><div id="sp-group-preview"></div>
      <details id="sp-advanced"><textarea id="sp-searches">{"groups":[{"label":"Team","ids":[99,7]}]}</textarea></details>
      </fieldset></form>`);
    await page.addScriptTag({path: require.resolve('../public/js/search-groups.js')});
    assert.match(await page.innerText('#sp-group-preview'), /Team.*Shared/s);
    assert.doesNotMatch(await page.innerText('#sp-group-preview'), /#99/);
    await page.locator('#sp-search-7 button').click();
    assert.doesNotMatch(await page.innerText('#sp-group-preview'), /Team/);
    assert.deepEqual(JSON.parse(await page.locator('#sp-searches').inputValue()).groups, [{label:'Team', ids:[99]}]);
    assert.equal(await page.locator('#sp-search-99 button:enabled').count(), 0);
    assert.equal(await page.locator('#sp-label-0').isEditable(), false);
    assert.equal(await page.getByRole('button', {name:'Remove: Group 1'}).isDisabled(), true);
    await page.locator('#sp-plus-0').click();
    await page.locator('#sp-picker-0').selectOption('7');
    assert.deepEqual(JSON.parse(await page.locator('#sp-searches').inputValue()).groups, [{label:'Team', ids:[99,7]}]);
});

test('group editor keeps desktop and compact layouts with the settings stylesheets', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.setContent(`<div id="superpowers-settings"><form class="sp-settings"><fieldset id="sp-groups">
      <input type="hidden" data-standard-editor='{"groups":{},"defaults":{},"matches":{}}'>
      <div id="sp-group-editor" data-searches='{"7":"Shared"}'></div><div id="sp-group-preview"></div>
      <details id="sp-advanced"><textarea id="sp-searches">{"groups":[{"label":"Team","ids":[7]}]}</textarea></details>
      </fieldset></form></div>`);
    // Match PageAssets::administration load order.
    for (const file of ['search-groups', 'tiles', 'modules']) {
        await page.addStyleTag({path: require.resolve(`../public/css/${file}.css`)});
    }
    await page.addScriptTag({path: require.resolve('../public/js/search-groups.js')});
    const heading = page.locator('.sp-branch .sp-tree-heading').first();
    for (const [width, gap, icon] of [[1024, '8.8px', 'block'], [575, '4px', 'none']]) {
        await page.setViewportSize({width, height: 720});
        assert.equal(await heading.evaluate(e => getComputedStyle(e).gap), gap);
        assert.equal(await heading.locator('i').evaluate(e => getComputedStyle(e).display), icon);
        assert.equal(await page.locator('#sp-label-0').evaluate(e => getComputedStyle(e).flexGrow), '1');
        assert.equal(await page.locator('#sp-search-7').evaluate(e => getComputedStyle(e).display), 'flex');
    }
});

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
    await page.addScriptTag({path: require.resolve('../public/js/locales/de.js')});
    await page.addScriptTag({path: require.resolve('../public/js/search-groups.js')});
    const raw = page.locator('#sp-searches');
    await raw.evaluate(node => {
        node.value = JSON.stringify({groups:[{label:'Support', ids:[5]}]});
        node.dispatchEvent(new Event('input'));
    });
    assert.match(await page.innerText('#sp-group-preview'), /Alt/);
    assert.doesNotMatch(await page.innerText('#sp-group-preview'), /Offen/);
    await raw.evaluate(node => {
        node.value = '{}';
        node.dispatchEvent(new Event('input'));
    });
    assert.match(await page.innerText('#sp-group-preview'), /Offen/);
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
