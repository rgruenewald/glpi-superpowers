const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

test('worklist keeps recent visits separate and clears each selection independently', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(2500);
    await page.setContent(
        `<html lang="de"><meta name="sp-ticket-details" content='{"id":1,"user":1,"root":"","layout":{"fields":{},"groups":{}}}'>` +
        '<div id="navigationheader"></div><div class="card-tabs"><nav id="tabspanel">' +
        '<button class="active" data-bs-toggle="tab" data-bs-target="#tab-Ticket_main-1">Ticket</button>' +
        '<button data-bs-toggle="tab" data-bs-target="#other">Other</button></nav>' +
        '<div class="tab-content"><div id="other"></div><div id="tab-Ticket_main-1">' +
        '<div id="itil-object-container"><aside class="itil-right-side"><div id="itil-data"></div></aside>' +
        '<div id="itil-timeline"></div></div></div></div></div></html>'
    );
    await page.evaluate(() => {
        window.bootstrap = {Dropdown:class {},Tab:class {}};
        window.fetch = async () => ({ok:true,json:async () => ({
            page:[{id:1,state:1,status:'Neu',title:'A',mine:true},{id:2,state:4,status:'Wartend',title:'B'}],
            recent:[{id:2,state:4,status:'Wartend',title:'B'}],
        })});
    });
    await page.addStyleTag({path:require.resolve('../public/css/details.css')});
    await page.addScriptTag({path:require.resolve('../public/js/details.js')});
    await page.click('.sp-queue-toggle');
    const parts = page.locator('.sp-list-part');
    await parts.first().locator('summary').click();
    await page.getByText('Suchergebnis · 1').waitFor();
    assert.deepEqual(await parts.last().locator('a small').allTextContents(),['#1']);
    for (const index of [0,1,2]) {
        await page.locator('.sp-queue-choice').nth(index).click();
        await page.locator('.sp-work-menu:popover-open button').nth(1).click();
    }
    assert.equal(await parts.first().locator('a:visible').count(),1);
    assert.equal(await parts.last().locator('a').count(),1);
    assert.equal(await page.locator('.sp-work-menu:visible').count(),0);
    assert.deepEqual(await page.locator('.sp-queue-choice').allTextContents(),['Mir zugewiesen','Status','Status']);
    const reset = page.locator('.sp-queue-control .sp-clear-choice');
    await reset.first().click();
    assert.equal(await parts.last().locator('a').count(),1);
    await parts.first().locator('summary').click();
    await page.getByText('Suchergebnis · 2').waitFor();
    assert.equal(await parts.last().locator('a').count(),2);
    assert.equal(await reset.count(),2);
    await reset.first().click();
    assert.equal(await parts.last().locator('details').count(),0);
    await reset.first().click();
    assert.equal(await reset.count(),0);
    assert.deepEqual(await page.locator('.sp-queue-choice').allTextContents(),['Filter','Gruppieren','Sortieren']);
});
