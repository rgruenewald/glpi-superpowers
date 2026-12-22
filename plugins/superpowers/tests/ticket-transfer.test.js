const {loadWorkspace} = require('./workspace-assets.cjs');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

test('staying for an unsaved draft after transfer leaves the ticket usable without repeating the move', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(3000);
    const data = {id:1, root:'', user:4, layout:{fields:{entity:'show'},groups:{}},
        transfer:{source:'Team A',revision:'v1',targets:[{id:0,name:'Root',mayLoseAccess:true}]}};
    await page.route('**/*', route => route.fulfill({contentType:'text/html',body:
        `<meta name="sp-ticket-details" content='${JSON.stringify(data)}'>
        <div id="navigationheader"></div><div class="card-tabs"><nav id="tabspanel">
        <button class="active" data-bs-toggle="tab" data-bs-target="#tab-Ticket_main-1">Ticket</button></nav>
        <div class="tab-content"><div id="tab-Ticket_main-1"><div id="itil-object-container">
        <aside class="itil-right-side"><form><div id="itil-data"><div id="item-main">
        <div class="accordion-body"></div></div></div></form></aside>
        <div id="itil-timeline"><div class="itil-timeline"></div></div><div id="itil-footer"></div></div></div></div></div>
        <textarea id="draft">unsaved</textarea>`}));
    await page.goto('https://glpi.test/front/ticket.form.php?id=1');
    await page.evaluate(() => {
        window.bootstrap = {Dropdown:class {},Tab:class {}};
        window.moves = [];
        window.fetch = async (url, {body}) => {
            if (body.get('action') === 'preview') return Response.json({confirmation:'ok', users:0, totalUsers:1, groups:0, totalGroups:0, status:'New'});
            if (url.endsWith('/transfer.php') && body.get('confirmation') === 'ok') window.moves.push(body.get('target'));
            return Response.json({moved:1});
        };
        window.addEventListener('beforeunload', event => event.preventDefault());
    });
    await loadWorkspace(page, 'details');
    const select = async () => {
        await page.locator('.sp-transfer').click();
        await page.getByRole('button',{name:'Root',exact:true}).click();
        await page.waitForSelector('.sp-transfer-dialog .alert-warning');
    };
    await select();
    await page.getByRole('button',{name:'Cancel'}).click();
    assert.deepEqual(await page.evaluate(() => window.moves), []);
    await select();
    const prompt = page.waitForEvent('dialog');
    await page.locator('.sp-transfer-dialog .btn-primary').click({noWaitAfter:true});
    const dialog = await prompt;
    assert.equal(dialog.type(), 'beforeunload');
    await dialog.dismiss();
    await page.locator('#draft').focus();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'draft');
    assert.equal(await page.locator('#draft').inputValue(), 'unsaved');
    assert.equal(await page.locator('.sp-transfer:enabled').count(), 0);
    assert.deepEqual(await page.evaluate(() => window.moves), ['0']);
    await page.getByText('Ticket #1 transferred.').waitFor();
});
