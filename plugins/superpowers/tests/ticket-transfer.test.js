const {loadWorkspace} = require('./workspace-assets.cjs');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

const prefix = 'ticketworkspace..4.details.transfer.';

async function ticketPage(t, overrides = {}, separateDraft = true) {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(3000);
    const data = {id:1, root:'', user:4, layout:{fields:{entity:'show'},groups:{}},
        transfer:{source:'Team A',revision:'v1',targets:[{id:0,name:'Root',mayLoseAccess:true}]}, ...overrides};
    await page.route('**/*', route => route.fulfill({contentType:'text/html',body:
        `<meta name="sp-ticket-details" content='${JSON.stringify(data)}'>
        <div id="navigationheader"><h1>Original (1)</h1></div><div class="card-tabs"><nav id="tabspanel">
        <button class="active" data-bs-toggle="tab" data-bs-target="#tab-Ticket_main-1">Ticket</button></nav>
        <div class="tab-content"><div id="tab-Ticket_main-1"><div id="itil-object-container">
        <aside class="itil-right-side"><form><input type="hidden" id="_actors" name="_actors" value="[]"><div id="itil-data"><div id="item-main">
        <div class="accordion-body"></div></div></div><div id="right-actions"><button name="update">Save</button></div></form></aside>
        <div id="itil-timeline"><div class="itil-timeline"></div></div><div id="itil-footer"></div></div></div></div></div>
        <textarea id="draft">unsaved</textarea>`}));
    await page.goto('https://glpi.test/front/ticket.form.php?id=1');
    await page.evaluate(() => {
        window.bootstrap = {Dropdown:class {},Tab:class {}};
        window.moves = [];
        window.fetch = async (url, {body}) => {
            if (body.get('action') === 'preview') return Response.json({confirmation:'ok', losesCategory:true, users:0, totalUsers:1, groups:0, totalGroups:0, status:'New'});
            if (url.endsWith('/transfer.php') && body.get('confirmation') === 'ok') window.moves.push(body.get('target'));
            return Response.json({moved:1});
        };
    });
    if (separateDraft) await page.evaluate(() => {
        window.addEventListener('beforeunload', event => event.preventDefault());
    });
    await page.addScriptTag({path:require.resolve('jquery')});
    await loadWorkspace(page, 'details');
    return page;
}

test('focused title protects unsaved text without posting while typing', async t => {
    const page = await ticketPage(t,{name:'Original',revision:'v1'},false);
    await page.evaluate(()=>{window.fetch=()=>{throw Error('unexpected save');};});
    const leave = () => page.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
    await page.locator('.sp-subject').click();
    const input = page.getByLabel('Edit title');
    await input.fill('Draft');
    assert.equal(await leave(),false);
    await input.fill('Original');
    assert.equal(await leave(),true);
    await input.fill('Discard');
    await input.press('Escape');
    assert.equal(await leave(),true);
    assert.equal(await page.locator('.sp-subject').textContent(),'Original');
});

test('manual sidebar edits must be saved before confirming a requester', async t => {
    const page = await ticketPage(t,{revision:'v1',forwardedRequester:{email:'sender@example.test',confirmation:'token'}});
    const form = page.locator('.itil-right-side form');
    await form.evaluate(node=>{
        node.insertAdjacentHTML('beforeend','<div id="linked_itilobjects"><input value="42"></div>');
        window.writes=0;
        window.fetch=async()=>{writes++;return Response.json({});};
    });
    await page.locator('#linked_itilobjects input').fill('73');
    await page.getByRole('button',{name:'Add as requester'}).click();
    await page.getByText('Save your changes first.').waitFor();
    assert.equal(await page.locator('dialog').count(),0);
    assert.equal(await page.evaluate(()=>writes),0);
    assert.equal(await form.evaluate(f=>f.inert),false);
    assert.equal(await page.locator('#linked_itilobjects input').inputValue(),'73');
    assert.equal(await page.locator('[name=update]').isVisible(),true);
});

test('ticket sidebar has no separate claim action, even with cached claim metadata', async t => {
    const page = await ticketPage(t, {name:'Original', revision:'v1', claim:true});
    await page.locator('.sp-subject').waitFor();
    assert.equal(await page.getByRole('button',{name:'Assign to me',exact:true}).count(),0);
});

test('title locked during delayed requester confirmation', async t => {
    const page = await ticketPage(t, {name:'Original', revision:'v1',
        forwardedRequester:{email:'sender@example.test',confirmation:'token'}});
    await page.evaluate(()=>{
        window.fetch = () => new Promise(resolve=>{window.finishWrite=()=>resolve(Response.json({revision:'v2'}));});
    });
    await page.getByRole('button',{name:'Add as requester',exact:true}).click();
    await page.locator('dialog .btn-danger').click();
    await page.waitForFunction(()=>window.finishWrite !== undefined);
    await page.locator('.sp-subject').evaluate(node=>node.click());
    assert.equal(await page.getByLabel('Edit title').isVisible(),false);
    const prompt = page.waitForEvent('dialog');
    await page.evaluate(()=>window.finishWrite());
    const dialog = await prompt;
    assert.equal(dialog.type(),'beforeunload');
    await dialog.dismiss();
    await page.getByText('Ticket changed. Reload before editing.').waitFor();
    assert.equal(await page.locator('.sp-subject').textContent(),'Original');
});

test('cancelled requester reload cannot resubmit stale actors or erase a separate draft', async t => {
    const page = await ticketPage(t, {name:'Original',revision:'v1',forwardedRequester:{email:'sender@example.test',confirmation:'token'}});
    await page.evaluate(() => {
        window.submissions = 0;
        document.addEventListener('submit',e=>{ e.preventDefault(); window.submissions++; });
        window.fetch = async (_, {body}) => Response.json(JSON.parse(body.get('fields'))._confirmForwardedRequester === 'token'
            ? {revision:'v2'} : {});
    });
    await page.locator('.sp-subject').click();
    await page.getByLabel('Edit title').press('Escape');
    await page.getByRole('button',{name:'Add as requester'}).click();
    const prompt = page.waitForEvent('dialog');
    await page.locator('dialog .btn-danger').click({noWaitAfter:true});
    const dialog = await prompt;
    assert.equal(dialog.type(),'beforeunload');
    await dialog.dismiss();
    await page.getByText('Ticket changed. Reload before editing.').waitFor();
    const form = page.locator('.itil-right-side form');
    assert.equal(await form.evaluate(f=>f.inert),true);
    await page.locator('.sp-subject').click();
    assert.equal(await page.getByLabel('Edit title').isVisible(),false);
    assert.equal(await page.locator('.sp-subject').getAttribute('role'),null);
    await form.evaluate(f=>f.requestSubmit());
    assert.equal(await page.evaluate(()=>window.submissions),0);
    assert.equal(await page.locator('#draft').inputValue(),'unsaved');
});

test('staying for an unsaved draft after transfer leaves the ticket usable without repeating the move', async t => {
    const page = await ticketPage(t);
    const select = async () => {
        await page.locator('.sp-transfer').click();
        await page.getByRole('button',{name:'Root',exact:true}).click();
        await page.waitForSelector('.sp-transfer-dialog .alert-warning');
    };
    await select();
    await page.getByRole('button',{name:'Cancel'}).click();
    assert.deepEqual(await page.evaluate(() => window.moves), []);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), prefix + 'recent'), null);
    await page.evaluate(key => localStorage.setItem(key, '[2,3,0,4,5]'), prefix + 'recent');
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
    assert.equal(await page.evaluate(key => localStorage.getItem(key), prefix + 'recent'), '[0,2,3,4,5]');
});

test('favorite and recent destinations only reorder current choices and preserve search and preview', async t => {
    const page = await ticketPage(t, {transfer:{source:'Team A',revision:'v1',targets:[
        {id:0,name:'Root'}, {id:2,name:'Root > B',label:'B'},
        {id:3,name:'Root > C',label:'C',outside:true,mayLoseAccess:true},
    ]}});
    await page.evaluate(key => {
        localStorage.setItem(key + 'recent', '[99,3,2,3]');
        localStorage.setItem(key + 'favorites', '[2,2,99]');
        localStorage.setItem(key.replace('.4.', '.5.') + 'favorites', '[0]');
    }, prefix);
    await page.locator('.sp-transfer').click();
    const choices = page.locator('.sp-destination .dropdown-item:enabled');
    assert.deepEqual(await choices.allTextContents(), ['Root > B','Root > C','Root']);
    const star = page.getByRole('button',{name:'Favorite destination: Root > C'});
    await page.getByRole('searchbox').fill('> c');
    assert.deepEqual(await page.locator('.dropdown-header:visible').allTextContents(), ['Recent destinations']);
    await star.click();
    assert.equal(await star.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(await page.locator('.dropdown-header:visible').allTextContents(), ['Favorite destinations']);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), prefix + 'favorites'), '[2,99,3]');
    await star.press('Space');
    assert.equal(await star.getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('.sp-destination:visible a').count(), 0);
    await page.getByRole('button',{name:'Root > C',exact:true}).click();
    await page.waitForSelector('.sp-transfer-dialog .alert-warning');
    await page.getByText('The current category will be removed.').waitFor();
    await page.evaluate(() => { window.fetch = async () => Response.json({moved:999}); });
    await page.locator('.sp-transfer-dialog .btn-primary').click();
    await page.getByRole('alert').waitFor();
    assert.equal(await page.evaluate(key => localStorage.getItem(key), prefix + 'recent'), '[99,3,2,3]');
});

test('transfer draft survives cancellation and a failed write, but not a confirmed move', async t => {
    const page = await ticketPage(t,{transfer:{note:true,source:'Team A',revision:'v1',targets:[{id:2,name:'Team B'}]}},false);
    const canLeave = () => page.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
    const open = async () => {
        await page.locator('.sp-transfer').click();
        await page.getByRole('button',{name:'Team B',exact:true}).click();
        await page.locator('.sp-transfer-dialog .btn-primary:enabled').waitFor();
    };
    await open();
    const reason = page.locator('.sp-transfer-dialog textarea');
    assert.equal(await canLeave(),true);
    await reason.fill('Private handoff');
    for (const action of ['escape','cancel']) {
        page.once('dialog',d=>d.dismiss());
        if (action === 'escape') await page.keyboard.press('Escape');
        else await page.getByRole('button',{name:'Cancel'}).click();
        assert.equal(await reason.inputValue(),'Private handoff');
    }
    const submit = page.locator('.sp-transfer-dialog .btn-primary');
    await page.evaluate(()=>{window.originalFetch=fetch;window.fetch=async()=>Response.json({moved:999});});
    await submit.click();
    await page.getByRole('alert').waitFor();
    assert.equal(await canLeave(),false);
    page.once('dialog',d=>d.accept());
    await page.getByRole('button',{name:'Cancel'}).click();
    await reason.waitFor({state:'detached'});
    await page.evaluate(()=>{window.fetch=window.originalFetch;});
    await open();
    await reason.fill('Confirmed');
    const warnings = [];
    page.on('dialog',async d=>{warnings.push(d.type());await d.dismiss();});
    await submit.click();
    await page.waitForURL('https://glpi.test/front/ticket.php');
    assert.deepEqual(warnings,[]);
});

test('disabled preference storage ignores saved destinations', async t => {
    const page = await ticketPage(t, {features:{remember:false}});
    await page.evaluate(key => localStorage.setItem(key, '[0]'), prefix + 'favorites');
    await page.locator('.sp-transfer').click();
    assert.equal(await page.locator('.sp-target-tree [aria-pressed], .sp-target-tree .dropdown-header').count(), 0);
    await page.getByRole('button',{name:'Root',exact:true}).click();
    await page.waitForSelector('.sp-transfer-dialog .alert-warning');
});
