const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

test('plugin tiles share an even rim without changing GLPI cards or blocking controls', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.setContent('<style>.card{border:1px solid; background:white}.sp-leaf{border-left:2px solid}</style>' +
        '<div id="superpowers-settings"><div class="sp-tiles"><div class="card"><button>Open</button></div></div>' +
        '<form class="card sp-detail sp-settings"><div class="card-body"><fieldset class="sp-view">Settings</fieldset>' +
        '<div class="sp-card"><div id="sp-group-editor"><div class="sp-leaf">Filter</div></div></div></div></form></div>' +
        '<div class="sp-ticket-grid"><div class="card search-card">List</div></div><div class="card" id="native">Native</div>');
    await page.addStyleTag({path:require.resolve('../public/css/tiles.css')});
    const style = (selector, property) => page.locator(selector).evaluate((el, prop) => getComputedStyle(el)[prop], property);
    for (const selector of ['.sp-tiles .card','.sp-view','.sp-card','.search-card']) {
        assert.equal(await style(selector, 'borderRadius'), '16px');
        assert.match(await style(selector, 'boxShadow'), /inset/);
    }
    assert.equal(await style('.sp-settings','borderWidth'), '0px');
    assert.equal(await style('.sp-leaf','borderLeftWidth'), '0px');
    assert.equal(await style('#native','borderWidth'), '1px');
    assert.equal(await style('#native','boxShadow'), 'none');
    await page.getByText('Open').click({timeout:1000});
});
