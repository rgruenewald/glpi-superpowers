const {loadWorkspace} = require('./workspace-assets.cjs');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

test('card replacement retains the saved title and revision and detaches old handlers', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(2500);
    const html = '<div id="itil-object-container"><aside class="itil-right-side"><form><div id="itil-data"></div>' +
        '<div id="right-actions"><button name="update"></button></div></form></aside>' +
        '<div id="itil-timeline"><div class="itil-timeline"></div></div><div id="itil-footer"></div></div>';
    await page.setContent(`<meta name="sp-ticket-details" content='{"id":1,"name":"Original","revision":"v0","root":"","user":1,"layout":{"fields":{},"groups":{}}}'>
        <div id="navigationheader"><h1>Original (1)</h1></div><div class="card-tabs"><nav id="tabspanel">
        <button class="active" data-bs-toggle="tab" data-bs-target="#tab-Ticket_main-1">Ticket</button>
        <button data-bs-toggle="tab" data-bs-target="#other">Other</button></nav>
        <div class="tab-content"><div id="other"></div><div id="tab-Ticket_main-1">${html}</div></div></div>`);
    await page.evaluate(() => {
        window.bootstrap = {Dropdown:class {},Tab:class {}};
        window.jQuery = Object.assign(() => ({on() {}}), {fn:{}});
        window.writes = [];
        window.fetch = async (_, {body}) => {
            window.writes.push(body.get('revision'));
            return Response.json({revision:'v' + window.writes.length});
        };
    });
    const cdp = await page.context().newCDPSession(page);
    const listeners = async (expression, type) => {
        const {result:{objectId}} = await cdp.send('Runtime.evaluate', {expression});
        const {listeners} = await cdp.send('DOMDebugger.getEventListeners', {objectId});
        return listeners.filter(item => item.type === type).length;
    };
    await loadWorkspace(page, 'details');
    const rename = async name => {
        await page.locator('.sp-subject').click();
        const title = page.locator('.sp-title-field:visible');
        const previous = await title.inputValue();
        await title.fill(name);
        await title.press('Enter');
        await page.waitForSelector('.sp-save-state:text("Saved")');
        return previous;
    };
    assert.equal(await rename('First'), 'Original');
    await page.locator('#itil-object-container').evaluate((card, html) => card.outerHTML = html, html);
    await page.waitForSelector('.sp-work', {state:'attached'});
    const previous = await rename('Second');
    assert.deepEqual(await page.evaluate(() => window.writes), ['v0','v1']);
    assert.equal(previous, 'First');

    // GLPI may replace the card before the response reaches the original editor.
    const startDelayedSave = async name => {
        await page.evaluate(() => {
            const send = window.fetch;
            window.finishSave = undefined;
            window.fetch = (...args) => {
                window.fetch = send;
                const response = send(...args);
                return new Promise(resolve => { window.finishSave = () => resolve(response); });
            };
        });
        await page.locator('.sp-subject').click();
        await page.locator('.sp-title-field').fill(name);
        await page.locator('.sp-title-field').press('Enter');
        await page.waitForFunction(() => window.finishSave !== undefined);
    };
    await startDelayedSave('Third');
    await page.locator('#itil-object-container').evaluate((card, html) => card.outerHTML = html, html);
    await page.waitForSelector('.sp-work', {state:'attached'});
    await page.evaluate(() => window.finishSave());
    await page.waitForSelector('.sp-subject:text("Third")');
    assert.equal(await rename('Second'), 'Third');
    assert.deepEqual(await page.evaluate(() => window.writes), ['v0','v1','v2','v3']);
    // The response can also arrive in the gap between removal and insertion.
    await startDelayedSave('Fourth');
    await page.locator('#itil-object-container').evaluate(card => card.remove());
    await page.waitForSelector('.sp-title-field', {state:'detached'});
    await page.evaluate(async () => {
        window.finishSave();
        await new Promise(requestAnimationFrame);
    });
    await page.locator('#tab-Ticket_main-1').evaluate((tab, html) => tab.innerHTML = html, html);
    await page.waitForSelector('.sp-title-field', {state:'attached'});
    assert.equal(await page.locator('.sp-subject').textContent(), 'Fourth');
    assert.equal(await rename('Fifth'), 'Fourth');
    assert.deepEqual(await page.evaluate(() => window.writes), ['v0','v1','v2','v3','v4','v5']);
    assert.equal(await page.locator('.sp-title-field').count(), 1);
    assert.equal(await listeners('window', 'beforeunload'), 1);
    assert.equal(await listeners('document.querySelector("#navigationheader")', 'click'), 1);
});

test('timeline uses accessible icons, a separate sidebar agenda and native task controls', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(2000);
    const types = ['ITILContent','ITILTask','ITILFollowup','ITILSolution','Document_Item','ITILValidation','ITILReminder'];
    const entries = types.map(type => `<div class="timeline-item ${type}">
      <div class="timeline-content"><div class="timeline-header">
        ${type === 'ITILFollowup' ? '<i class="is-private"></i>' : ''}<span class="creator"><span class="badge">Erstellt: <span title="18.12.2026 16:58"><i class="ti-clock"></i><a href="#entry">gestern</a></span> von <span>Alex</span></span></span>
      </div><div class="read-only-content">
        ${type === 'ITILTask' ? '<div class="todo-list-state"><input type="checkbox" class="task-state-checkbox"></div><div class="timeline-badges"><span class="badge"><i class="ti-user"></i>Casey</span><span class="badge actiontime">30 Minuten</span><span class="badge planification">18.12.2026 23:45 ⇒ 19.12.2026 00:15</span></div>' : ''}
      </div></div></div>`).join('');
    await page.setContent(`<html lang="de"><meta name="sp-ticket-details" content='{"id":1,"user":1,"root":"","layout":{"fields":{},"groups":{}}}'>
        <div id="navigationheader"></div><div class="card-tabs"><nav id="tabspanel">
        <button class="active" data-bs-toggle="tab" data-bs-target="#tab-Ticket_main-1">Ticket</button>
        <button data-bs-toggle="tab" data-bs-target="#other">Other</button></nav>
        <div class="tab-content"><div id="other"></div><div id="tab-Ticket_main-1">
        <div id="itil-object-container" style="height:750px"><aside class="itil-right-side"><div id="itil-data"></div></aside>
        <div id="itil-timeline"><div class="itil-timeline">${entries}</div></div>
        <div id="new-itilobject-form"><div class="show"><textarea>Entwurf</textarea></div></div>
        <div id="itil-footer"><div class="timeline-buttons"><input type="checkbox" checked id="timeline-filter-logs"></div></div>
        </div></div></div></div></html>`);
    const nativeCard = await page.locator('#itil-object-container').evaluate(card => card.outerHTML);
    const alternate = await browser.newPage();
    await alternate.setContent(await page.content());
    await alternate.evaluate(() => {
        window.bootstrap = {Dropdown:class {},Tab:class {}};
        const meta = document.querySelector('meta[name=sp-ticket-details]');
        meta.content = JSON.stringify({...JSON.parse(meta.content),features:{agenda:false,worklist:false,
            short_plan:false,compact_dates:false,logs:true,active_outline:false}});
    });
    await loadWorkspace(alternate, 'details');
    await alternate.waitForSelector('.sp-kind',{timeout:2000});
    assert.equal(await alternate.locator('.sp-agenda,.sp-queue-toggle,.sp-highlight').count(),0);
    assert.equal(await alternate.isChecked('#timeline-filter-logs'),true);
    assert.equal(await alternate.locator('.creator a').first().innerText(),'gestern');
    assert.equal(await alternate.locator('.actiontime').count(),1);
    await alternate.close();
    await page.evaluate(() => { window.bootstrap = {Dropdown:class {},Tab:class {}}; });
    await page.addStyleTag({path:require.resolve('../public/css/details.css')});
    await loadWorkspace(page, 'details');
    await page.waitForSelector('#itil-data > .sp-agenda');
    assert.deepEqual(await page.locator('.sp-kind').evaluateAll(nodes => nodes.map(n => n.title)),
        ['Anfrage','Aufgabe','Interne Notiz','Lösung','Dokument','Genehmigung','Erinnerung']);
    assert.equal(await page.locator('.ITILFollowup .timeline-header').evaluate(e => getComputedStyle(e).backgroundColor),'rgb(255, 241, 183)');
    assert.equal(await page.isChecked('#timeline-filter-logs'),false);
    assert.equal(await page.locator('.sp-task-info > span').first().innerText(),'Casey');
    assert.equal(await page.locator('#itil-timeline .sp-agenda,.sp-fold').count(),0);
    assert.equal(await page.innerText('.sp-task-info > span:last-child'),'18.12.2026 23:45 +00:30');
    assert.equal(await page.innerText('.timeline-header .planification'),'18.12.2026 23:45 +00:30');
    assert.equal(await page.locator('.timeline-header .actiontime').count(),0);
    assert.equal(await page.locator('.sp-agenda .accordion-button .accordion-button-toggle').count(),1);
    assert.equal(await page.locator('.creator a').first().innerText(),'18.12.2026 16:58');
    await page.evaluate(() => {
        const task = document.querySelector('.ITILTask');
        task.insertAdjacentHTML('beforeend','<button class="edit-timeline-item"></button><div class="edit-content"><input value="Probe"></div>');
        task.dispatchEvent(new Event('change'));
        document.querySelector('#itil-timeline').insertAdjacentHTML('beforeend','<div class="superpowers-dock"><div class="superpowers-dock-header"><button class="btn-close"></button></div></div>');
        const dock = document.querySelector('.superpowers-dock');
        dock.querySelector('button').onclick = () => dock.removeAttribute('id');
    });
    await page.click('.sp-agenda-line button');
    await page.locator('.superpowers-dock').evaluate(dock => dock.id = 'superpowers-dock');
    await page.waitForSelector('.ITILTask.sp-parked');
    assert.equal(await page.isVisible('.edit-content input'),false);
    await page.click('.sp-agenda-line button');
    assert.equal(await page.locator('#superpowers-dock').count(),0);
    assert.equal(await page.inputValue('.edit-content input'),'Probe');
    await page.locator('.ITILTask').evaluate(task => {
        task.querySelector('.planification').remove();
        task.dispatchEvent(new Event('change'));
    });
    assert.equal(await page.locator('.sp-task-info > span').count(),1);
    assert.equal(await page.inputValue('textarea'),'Entwurf');
    await page.locator('.sp-kind-task input').evaluate(box => box.click());
    assert.equal(await page.isVisible('.sp-agenda'),false);

    // GLPI can replace the ticket card while keeping the header and tab handlers alive.
    await page.locator('#itil-object-container').evaluate((card, html) => card.outerHTML = html, nativeCard);
    await page.waitForSelector('#itil-data > .sp-agenda');
    assert.equal(await page.locator('.sp-kind').count(), types.length);
    for (const selector of ['.sp-queue-toggle', '.sp-focus', '.sp-options', '.sp-save-state', '.sp-agenda']) {
        assert.equal(await page.locator(selector).count(), 1, selector);
    }
    await page.locator('.sp-kind-task input').evaluate(box => box.click());
    assert.equal(await page.isVisible('.sp-agenda'), false);
});
