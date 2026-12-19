const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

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
    const alternate = await browser.newPage();
    await alternate.setContent(await page.content());
    await alternate.evaluate(() => {
        window.bootstrap = {Dropdown:class {},Tab:class {}};
        const meta = document.querySelector('meta[name=sp-ticket-details]');
        meta.content = JSON.stringify({...JSON.parse(meta.content),features:{agenda:false,worklist:false,
            short_plan:false,compact_dates:false,logs:true,active_outline:false}});
    });
    await alternate.addScriptTag({path:require.resolve('../public/js/details.js')});
    await alternate.waitForSelector('.sp-kind',{timeout:2000});
    assert.equal(await alternate.locator('.sp-agenda,.sp-queue-toggle,.sp-highlight').count(),0);
    assert.equal(await alternate.isChecked('#timeline-filter-logs'),true);
    assert.equal(await alternate.locator('.creator a').first().innerText(),'gestern');
    assert.equal(await alternate.locator('.actiontime').count(),1);
    await alternate.close();
    await page.evaluate(() => { window.bootstrap = {Dropdown:class {},Tab:class {}}; });
    await page.addStyleTag({path:require.resolve('../public/css/details.css')});
    await page.addScriptTag({path:require.resolve('../public/js/details.js')});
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
});
