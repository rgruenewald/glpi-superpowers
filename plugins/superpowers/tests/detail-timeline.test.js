const {loadWorkspace} = require('./workspace-assets.cjs');
const assert = require('node:assert/strict');
const {before, after, test} = require('node:test');
const {chromium} = require('playwright');

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => browser?.close());

async function freshPage(t, options) {
    const page = await browser.newPage(options);
    t.after(() => page.close());
    return page;
}

test('long plain requests keep rendered lines without thousands of break elements', async t => {
    const page = await freshPage(t);
    const lines = '  A &amp; B   123<br>\n'.repeat(3125) + '<br>\n&lt;em&gt;<br>\nEnd';
    await page.setContent('<main><div class="timeline-item ITILContent"><div class="timeline-content">' +
        '<div class="timeline-header"></div><div class="read-only-content"><div class="rich_text_container">' +
        '<div class="long_text"><p>' + lines + '</p><p class="read_more">More</p></div>' +
        '<p>Short<br>text</p><p><a href="#link">Link</a>' + lines + '</p>' +
        '<p><br class="special">' + lines + '</p></div></div></div></div></main>');
    await page.addScriptTag({path: require.resolve('../public/js/workspace/timeline.js')});
    const request = page.locator('.long_text p').first();
    const snapshot = () => request.evaluate(p => [p.innerText, p.offsetHeight]);
    const before = await snapshot();
    const others = page.locator('p:not(.long_text p:first-child)');
    const markup = () => others.evaluateAll(nodes => nodes.map(node => node.innerHTML));
    const unchanged = await markup();
    await page.evaluate(() => {
        const main = document.querySelector('main');
        const {renderTimeline} = window.SuperpowersDetails.timeline({
            element: tag => document.createElement(tag), icon: () => document.createElement('i'), t: s => s,
        });
        renderTimeline(main, main, {}, {agenda:false});
    });
    assert.deepEqual(await snapshot(), before);
    assert.deepEqual(await markup(), unchanged);
    assert.equal(await request.locator('*').count(), 0);
});

test('timeline aligns mail, notes and logs; provenance stays separate from author text', async t => {
    const page = await freshPage(t);
    const rows = ['ITILContent','ITILFollowup','ITILFollowup','ITILFollowup','Log'];
    await page.setContent(`<style>.d-flex {display:flex} main {container-type:inline-size;width:860px}</style>
      <main class="sp-work">${rows.map((type,i) => `<div class="timeline-item ${type}">
      <span hidden class="sp-entry-author" data-direction="${i===2?'out':'in'}" data-source="Absender">${i===2?'team@example.org':''}</span>
      <div class="timeline-content"><div class="timeline-header d-flex">
      <div class="creator d-flex"><span class="badge"><span title="2026-12-21 22:04:59"><i class="ti-clock"></i><a href="#e">gestern</a></span>
      ${i>1?'<span id="user_'+i+'"><i class="ti-user"></i>'+(i===2?'team@example.org':'Alex')+'</span>':''}</span></div><div class="timeline-item-buttons">${i===3?'<i class="is-private"></i>':''}…</div>
      </div></div></div>`).join('')}</main>`);
    await page.addStyleTag({path:require.resolve('../public/css/details.css')});
    for (const asset of ['locales/de','workspace/timeline']) {
        await page.addScriptTag({path:require.resolve('../public/js/'+asset+'.js')});
    }
    await page.evaluate(() => {
        const main = document.querySelector('main');
        const {renderTimeline} = window.SuperpowersDetails.timeline({
            element: (tag,className,textContent='') => Object.assign(document.createElement(tag),{className,textContent}),
            icon: name => Object.assign(document.createElement('i'),{className:'ti-'+name}), t: window.SuperpowersTranslate,
        });
        renderTimeline(main,main,{requestAuthor:{value:'a'.repeat(60)+'@example.org',source:'Anforderer',direction:'in'}},{agenda:false});
    });
    assert.deepEqual(await page.locator('.sp-kind').allInnerTexts(),
        ['E-Mail eingehend','E-Mail eingehend','E-Mail ausgehend','Interne Notiz','Systemereignis']);
    assert.equal(await page.locator('.sp-person .ti-user').count(),rows.length);
    const same = page.locator('.sp-person').nth(2);
    assert.equal(await same.innerText(),'team@example.org');
    assert.equal(await same.getAttribute('title'),'Absender');
    assert.equal(await same.locator('#user_2').count(),1);
    assert.equal(await page.locator('.sp-sender').first().getAttribute('title'),'Anforderer');
    assert.equal(await page.locator('.sp-person').nth(1).innerText(),'Unbekannt');
    assert.equal(await page.locator('.sp-created').first().innerText(),'21.12.2026 22:04');
    for (const selector of ['.sp-created','.sp-person','.timeline-item-buttons']) {
        const x = await page.locator(selector).evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().x));
        assert.equal(new Set(x).size,1,selector);
    }
    await page.locator('main').evaluate(el => el.style.width='330px');
    assert.equal(await page.locator('.timeline-header').evaluateAll(nodes => nodes.every(h =>
        h.scrollWidth <= h.clientWidth && h.querySelector('.sp-person').getBoundingClientRect().top >=
        h.querySelector('.sp-created').getBoundingClientRect().bottom)),true);
});

test('sidebar layout also applies to the GLPI read-only status without a named control', async t => {
    const page = await freshPage(t);
    await page.setContent(`<main class="sp-work"><aside class="itil-right-side"><section id="item-main">
        <div class="accordion-body"><div class="form-field" data-testid="form-field-status">
            <label>Status</label><div class="field-container">Closed</div>
        </div></div></section></aside></main>`);
    await page.addStyleTag({path: require.resolve('../public/css/details.css')});
    await page.addScriptTag({path: require.resolve('../public/js/workspace/fields.js')});
    await page.evaluate(() => {
        const {arrange} = window.SuperpowersDetails.fields({button: () => document.createElement('button'), t: label => label});
        arrange(document.querySelector('main'), {layout:{fields:{status:'hide'}, groups:{}}});
    });
    const status = page.getByTestId('form-field-status');
    assert.equal(await status.isVisible(), false);
    await status.locator('label').evaluate(label => label.classList.add('required'));
    assert.equal(await status.isVisible(), true);
});

test('inline title keeps existing whitespace on cancel and waits for IME composition', async t => {
    const page = await freshPage(t);
    page.setDefaultTimeout(2500);
    await page.setContent('<header><span class="sp-subject"></span><span role="status"></span></header>' +
        '<main><aside class="itil-right-side"><form><div id="right-actions"><button name="update"></button></div></form></aside></main>');
    await page.addScriptTag({path: require.resolve('../public/js/workspace/fields.js')});
    const original = '  A & B <C>  ';
    await page.evaluate(async name => {
        window.jQuery = () => ({on() {}});
        window.writes = [];
        const {saveDetails} = window.SuperpowersDetails.fields({
            element: (tag, className) => Object.assign(document.createElement(tag), {className}),
            t: label => label,
            post: async (_, action, body) => {
                window.writes.push(JSON.parse(body.fields));
                return {revision:'next'};
            },
        });
        await saveDetails(document.querySelector('main'), {name, revision:'first', layout:{fields:{}}},
            document.querySelector('[role=status]'), new AbortController().signal);
    }, original);
    const subject = page.locator('.sp-subject');
    const field = page.getByLabel('Edit title');
    await subject.click();
    await field.fill('Discard');
    await field.press('Escape');
    assert.deepEqual(await page.evaluate(() => window.writes), []);
    assert.equal(await subject.textContent(), original);
    await subject.click();
    await field.fill('東京');
    await field.dispatchEvent('keydown', {key:'Enter', isComposing:true});
    assert.equal(await field.isVisible(), true);
    assert.deepEqual(await page.evaluate(() => window.writes), []);
    await field.fill('東京 & <A>');
    await field.press('Enter');
    assert.deepEqual(await page.evaluate(() => window.writes), [{name:'東京 & <A>'}]);
});

test('card replacement retains the saved title and revision and detaches old handlers', async t => {
    const page = await freshPage(t);
    page.setDefaultTimeout(2500);
    const html = '<div id="itil-object-container"><aside class="itil-right-side"><form><div id="itil-data"></div>' +
        '<div id="right-actions"><button name="update"></button></div></form></aside>' +
        '<div id="itil-timeline"><div class="itil-timeline"></div></div><div id="itil-footer"></div></div>';
    await page.setContent(`<meta name="sp-ticket-details" content='{"id":1,"name":"Original","revision":"v0","guide":"https://example.org/help","root":"","user":1,"layout":{"fields":{},"groups":{}}}'>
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
    const scans = await page.evaluate(async () => {
        const tabs = document.querySelector('#tabspanel');
        const timeline = document.querySelector('#itil-timeline');
        let count = 0;
        tabs.querySelectorAll = function (...args) {
            count++;
            return Element.prototype.querySelectorAll.apply(this, args);
        };
        const note = timeline.appendChild(document.createElement('span'));
        for (let i = 0; i < 10; i++) {
            note.textContent = String(i);
            await Promise.resolve();
        }
        note.remove();
        await Promise.resolve();
        delete tabs.querySelectorAll;
        return count;
    });
    assert.equal(scans, 0, 'timeline edits must not rescan the tab bar');
    const titleHidden = await page.evaluate(async () => {
        const block = document.createElement('div');
        block.className = 'ITILContent';
        block.innerHTML = '<div class="read-only-content"><div class="card-title card-header">Original</div></div>';
        document.querySelector('#itil-timeline').append(block);
        await Promise.resolve();
        const title = block.querySelector('.card-title');
        const duplicate = title.hidden;
        title.textContent = 'New title';
        await Promise.resolve();
        block.remove();
        return [duplicate, title.hidden];
    });
    assert.deepEqual(titleHidden, [true, false]);
    const start = async () => {
        await page.locator('.sp-options > button').dispatchEvent('show.bs.dropdown');
        await page.getByRole('button', {name:'Getting started'}).click();
        await page.waitForSelector('dialog[open]');
    };
    assert.equal(await page.locator('dialog').count(), 0);
    await start();
    assert.equal(await page.locator('dialog a').getAttribute('href'), 'https://example.org/help');
    await page.getByRole('button', {name:'Next'}).click();
    assert.match(await page.locator('dialog p').innerText(), /internal note/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog', {state:'detached'});
    await start();
    assert.equal(await page.locator('dialog select').inputValue(), '0');
    await page.locator('dialog select').selectOption('5');
    await page.getByRole('button', {name:'Done'}).click();
    const size = page.getByLabel('Ticket display');
    for (const value of ['large','compact','standard']) {
        await size.selectOption(value);
        assert.equal(await page.locator('.sp-work').getAttribute('data-reading-size'), value);
    }
    assert.deepEqual(await page.evaluate(() => window.writes), []);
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

test('only an opened, visible ticket acknowledges the rendered event once; task changes refresh only the hint', async t => {
    const page = await freshPage(t);
    page.setDefaultTimeout(3000);
    const html = '<div id="itil-object-container"><aside class="itil-right-side"><form><div id="itil-data"></div>' +
        '<div id="right-actions"></div></form></aside><div id="itil-timeline"><div class="itil-timeline">' +
        '<div class="timeline-item ITILFollowup" data-items-id="7"><header>Customer</header>' +
        '<div class="read-only-content"><div class="rich_text_container">Question</div></div></div>' +
        '<div class="timeline-item ITILTask"><div class="read-only-content">Task</div></div></div></div><div id="itil-footer"></div></div>';
    await page.route('https://fixture.invalid/**', route => route.fulfill({contentType:'text/html', body:
        '<meta name="sp-ticket-details" content="{}"><div id="navigationheader"></div>' +
        '<div class="card-tabs"><nav id="tabspanel"><button class="active" data-bs-toggle="tab" data-bs-target="#tab-Ticket_main-1">Ticket</button></nav>' +
        '<div class="tab-content"><div id="tab-Ticket_main-1">' + html + '</div></div></div>'}));
    await page.goto('https://fixture.invalid/front/ticket.form.php?id=1');
    const setup = async () => page.evaluate(() => {
        document.querySelector('meta').content = JSON.stringify({id:1,user:4,root:'',layout:{fields:{},groups:{}},activity:{event:7,unread:true,answered:true,cursor:6}});
        window.bootstrap = {Dropdown:class {},Tab:class {}};
        window.jQuery = Object.assign(() => ({on() {}}), {fn:{}});
        window.writes = [];
        window.fetch = async (_, {body}) => {
            window.writes.push([body.get('read'),body.get('event'),body.get('user'),body.get('cursor')]);
            return Response.json({event:7,cursor:body.get('read') === '0' ? 5000000000 : 7,
                unread:body.get('read') === '0',answered:body.get('read') !== 'status'});
        };
    });
    await setup();
    await page.evaluate(() => {
        document.querySelector('.ITILFollowup .rich_text_container').hidden = true;
        document.hasFocus = () => false;
    });
    await loadWorkspace(page, 'details');
    await page.waitForSelector('.sp-readmark');
    const writes = () => page.evaluate(() => window.writes);
    assert.deepEqual(await writes(), []);
    const content = page.locator('.ITILFollowup .rich_text_container');
    const rendered = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await content.evaluate(item => item.hidden = false);
    await rendered();
    assert.deepEqual(await writes(), [], 'visible content without focus');
    await page.evaluate(() => {
        document.querySelector('.ITILFollowup .rich_text_container').hidden = true;
        document.hasFocus = () => true;
        window.dispatchEvent(new Event('focus'));
    });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.deepEqual(await writes(), [], 'the header alone is not a displayed message');
    await content.evaluate(item => {
        item.style.visibility = 'hidden';
        item.hidden = false;
    });
    await rendered();
    assert.deepEqual(await writes(), [], 'visibility:hidden still occupies space');
    await content.evaluate(item => {
        item.parentElement.style.opacity = '0';
        item.style.visibility = '';
        window.dispatchEvent(new Event('focus'));
    });
    await rendered();
    assert.deepEqual(await writes(), [], 'transparent ancestor');
    await content.evaluate(item => item.parentElement.style.opacity = '');
    await page.waitForSelector('.sp-readmark[title="Mark as unread"]');
    assert.equal(await page.locator('.sp-readmark.btn-ghost-secondary').count(), 1);
    await page.locator('.sp-readmark').click();
    await page.waitForSelector('.sp-readmark[title="Mark as read"]');
    assert.equal(await page.locator('.sp-readmark.btn-secondary:not(.text-primary)').count(), 1);
    await page.evaluate(() => {
        window.dispatchEvent(new Event('focus'));
        document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForSelector('.sp-task-reply');
    await page.locator('.ITILTask .read-only-content').evaluate(item => item.classList.add('done'));
    await page.waitForSelector('.sp-task-reply',{state:'detached'});
    assert.deepEqual(await writes(), [['auto','7','4','6'],['0','7','4','7'],['status','7','4','5000000000']]);
    await page.locator('#itil-object-container').evaluate((card, html) => card.outerHTML = html, html);
    await page.waitForFunction(() => window.writes.length === 4);
    await page.waitForSelector('.sp-readmark[title="Mark as read"]');
    assert.deepEqual((await writes()).slice(3), [['status','7','4','5000000000']]);
    // Claim and other technical reloads must not undo the manual unread action.
    await page.reload();
    await setup();
    await loadWorkspace(page, 'details');
    await page.waitForSelector('.sp-readmark[title="Mark as read"]');
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.deepEqual(await writes(), []);

    // GLPI can replace the ticket card before the first read request returns.
    await page.goto('https://fixture.invalid/front/ticket.form.php?id=1&fresh=1');
    await setup();
    await page.evaluate(() => {
        const send = window.fetch;
        window.fetch = async (...args) => {
            const result = await send(...args);
            if (args[1].body.get('read') === 'auto') await new Promise(resolve => { window.confirmRead = resolve; });
            return result;
        };
    });
    await loadWorkspace(page, 'details');
    await page.waitForFunction(() => !!window.confirmRead);
    await page.locator('#itil-object-container').evaluate((card, html) => card.outerHTML = html, html);
    await page.waitForFunction(() => window.writes.length === 2);
    const locked = await page.locator('.sp-readmark').isDisabled();
    await page.evaluate(() => window.confirmRead());
    await page.waitForSelector('.sp-readmark:enabled[title="Mark as unread"]');
    assert.equal(locked, true);
    await page.locator('.sp-readmark').click();
    await page.waitForSelector('.sp-readmark:enabled[title="Mark as read"]');
    assert.deepEqual((await writes()).map(row => row[0]), ['auto','status','0']);

    // Touching the viewport edge is not visible yet. Scrolling in must still trigger a read.
    await page.goto('https://fixture.invalid/front/ticket.form.php?id=1&edge=1');
    await setup();
    await content.evaluate(item => item.style.cssText = 'position:absolute;top:100vh;left:0');
    await loadWorkspace(page, 'details');
    await page.waitForSelector('.sp-readmark');
    await rendered();
    assert.equal((await content.boundingBox()).y, page.viewportSize().height);
    assert.deepEqual(await writes(), []);
    await page.evaluate(() => window.scrollBy(0, 50));
    await rendered();
    assert.ok((await content.boundingBox()).y < page.viewportSize().height);
    assert.deepEqual(await writes(), [['auto','7','4','6']]);

    // A background tab can receive a new card before the message first gets focus.
    await page.goto('https://fixture.invalid/front/ticket.form.php?id=1&background=1');
    await setup();
    await page.evaluate(() => { document.hasFocus = () => false; });
    await loadWorkspace(page, 'details');
    await page.waitForSelector('.sp-readmark');
    await page.locator('#itil-object-container').evaluate((card, html) => card.outerHTML = html, html);
    await page.waitForFunction(() => window.writes.length === 1);
    assert.deepEqual(await writes(), [['status','7','4','6']]);
    await page.evaluate(() => {
        document.hasFocus = () => true;
        window.dispatchEvent(new Event('focus'));
    });
    await rendered();
    assert.deepEqual(await writes(), [['status','7','4','6'],['auto','7','4','6']]);
});

test('saving ticket status refreshes the task reminder without changing the read mark', async t => {
    const page = await freshPage(t);
    page.setDefaultTimeout(3000);
    await page.setContent(`<meta name="sp-ticket-details" content='{"id":1,"revision":"v0","root":"","user":4,"layout":{"fields":{"status":"show"},"groups":{}},"activity":{"event":7,"cursor":7,"unread":false,"answered":true}}'>
        <div id="navigationheader"></div><div class="card-tabs"><nav id="tabspanel">
        <button class="active" data-bs-toggle="tab" data-bs-target="#tab-Ticket_main-1">Ticket</button></nav>
        <div class="tab-content"><div id="tab-Ticket_main-1"><div id="itil-object-container">
        <aside class="itil-right-side"><form><div id="itil-data"><div id="item-main">
        <select name="status"><option value="2">Assigned</option><option value="5">Solved</option></select>
        </div></div><div id="right-actions"><button name="update"></button></div></form></aside>
        <div id="itil-timeline"><div class="itil-timeline"></div></div><div id="itil-footer"></div></div></div></div></div>`);
    await page.addScriptTag({path:require.resolve('jquery')});
    await page.evaluate(() => {
        window.bootstrap = {Dropdown:class {},Tab:class {}};
        window.reads = [];
        let status = '2';
        window.fetch = async (url, {body}) => {
            if (url.endsWith('/detail_update.php')) {
                status = JSON.parse(body.get('fields')).status;
                return Response.json({revision:'v' + status, status});
            }
            window.reads.push(body.get('read'));
            return Response.json({answered:status === '2'});
        };
    });
    await loadWorkspace(page, 'details');
    await page.waitForSelector('.sp-task-reply');
    await page.selectOption('[name=status]', '5');
    await page.waitForSelector('.sp-save-state:text("Saved")');
    assert.equal(await page.locator('.sp-task-reply').count(), 0);
    await page.selectOption('[name=status]', '2');
    await page.waitForSelector('.sp-task-reply');
    assert.deepEqual(await page.evaluate(() => window.reads), ['status','status']);
});

test('ticket tabs stay native until GLPI selects a tab', async t => {
    const page = await freshPage(t);
    await page.setContent(`<meta name="sp-ticket-details" content='{"id":1,"features":{"knowledge":false}}'>` +
        '<div id="navigationheader"></div><div class="card-tabs"><nav id="tabspanel">' +
        '<button data-bs-toggle="tab" data-bs-target="#tab-Ticket_main-1">Ticket</button>' +
        '<button data-bs-toggle="tab" data-bs-target="#other">Other</button></nav>' +
        '<div class="tab-content"><div id="tab-Ticket_main-1"></div><div id="other"></div></div></div>');
    await page.evaluate(() => { window.bootstrap = {Dropdown:class {},Tab:class {}}; });
    await loadWorkspace(page, 'details');
    const tabs = page.locator('#tabspanel');
    assert.equal(await tabs.evaluate(node => node.classList.contains('sp-ticket-tabs')), false);
    await tabs.locator('button').last().evaluate(node => node.classList.add('active'));
    assert.equal(await tabs.evaluate(node => node.classList.contains('sp-ticket-tabs')), true);
});

async function logTimeline(t, visible = false) {
    const page = await freshPage(t);
    page.setDefaultTimeout(2500);
    await page.route('https://fixture.invalid/ticket', route => route.fulfill({contentType:'text/html', body:'<main id="ticket"></main>'}));
    await page.goto('https://fixture.invalid/ticket');
    await page.setContent(`<meta name="sp-ticket-details" content='{"id":1,"user":1,"root":"","layout":{"fields":{},"groups":{}},"features":{"logs":${visible},"agenda":false}}'>
        <div id="navigationheader"></div><div class="card-tabs"><nav id="tabspanel">
        <button class="active" data-bs-toggle="tab" data-bs-target="#tab-Ticket_main-1">Ticket</button></nav>
        <div class="tab-content"><div id="tab-Ticket_main-1"><div id="itil-object-container">
        <aside class="itil-right-side"><div id="itil-data"></div></aside>
        <div id="itil-timeline"><div class="itil-timeline"><div class="timeline-item Log" data-itemtype="Log" id="Log_1"></div></div></div>
        <div id="new-itilobject-form"></div><div id="itil-footer"><div class="timeline-buttons">
        <input type="checkbox" id="timeline-filter-logs"><label for="timeline-filter-logs">Logs</label></div></div></div></div></div></div>`);
    await page.evaluate(() => {
        window.bootstrap = {Dropdown:class {},Tab:class {}};
        window.card = document.querySelector('#itil-object-container');
        window.calls = [];
        document.addEventListener('click', event => {
            if (event.target.id === 'timeline-filter-logs') {
                card.querySelectorAll('.Log').forEach(log => log.classList.toggle('d-none', !event.target.checked));
            }
        });
        // Deliberately allow responses after abort to exercise stale response handling.
        window.fetch = (url, options) => new Promise(resolve => {
            if (url.startsWith('/plugins/superpowers/ajax/ticket_logs.php?')) calls.push({resolve,signal:options.signal,url});
        });
    });
    await loadWorkspace(page, 'details');
    await page.waitForSelector('.sp-work',{state:'attached'});
    return {
        page, filter:page.locator('#timeline-filter-logs'), status:page.locator('.sp-log-status'),
        save:() => page.evaluate(() => card.dispatchEvent(new Event('sp-ticket-saved'))),
        count:() => page.evaluate(() => calls.length),
        ids:() => page.evaluate(() => [...card.querySelectorAll('.Log')].map(log => log.id)),
        reply:(index, ids) => page.evaluate(([i, logs]) => {
            const entries = logs?.[0] && typeof logs[0] === 'object' ? logs
                : logs?.filter(id => id > 1).map(id => ({id, before:id === 2 ? 'Log_1' : logs.includes(2) ? 'Log_2' : 'Log_1', text:'Change ' + id,
                by:'<b>Author</b><script>unexpected()</script>', time:'12:00'})).reverse();
            calls[i].resolve({ok:!!logs,json:async () => ({entries})});
        }, [index,ids]),
    };
}

test('timeline logs coalesce hidden saves and refresh once on label or keyboard activation', async t => {
    const {page,filter,status,save,count,ids,reply} = await logTimeline(t);
    await save();
    await save();
    assert.equal(await count(),0);
    await page.getByText('Logs',{exact:true}).click();
    assert.equal(await count(),1);
    assert.equal(await status.innerText(),'Loading …');
    await filter.press('Space');
    await filter.press('Space');
    assert.equal(await count(),1);
    await reply(0,[3,2,1]);
    assert.deepEqual(await ids(),['Log_3','Log_2','Log_1']);
    assert.equal(await page.locator('#Log_3 .sp-log-update > span').textContent(),'Change 3');
    assert.equal(await page.locator('.Log :is(b,script),.Log.d-none').count(),0);
    assert.equal(await page.evaluate(() => calls[0].url), '/plugins/superpowers/ajax/ticket_logs.php?id=1&after=1');
    await filter.press('Space');
    await filter.press('Space');
    assert.equal(await count(),1);
    await filter.press('Space');
    await save();
    assert.equal(await count(),1);
    await filter.press('Space');
    assert.equal(await count(),2);
});

test('timeline logs invalidate superseded responses and ignore a removed card', async t => {
    const {page,filter,save,count,ids,reply} = await logTimeline(t,true);
    await save();
    assert.equal(await count(),1);
    await save();
    assert.equal(await count(),2);
    assert.equal(await page.evaluate(() => calls[0].signal.aborted),true);
    await reply(1,[3,1]);
    await reply(0,[2,1]);
    assert.deepEqual(await ids(),['Log_3','Log_1']);
    await save();
    await filter.click();
    await save();
    assert.equal(await count(),3);
    assert.equal(await page.evaluate(() => calls[2].signal.aborted),true);
    await reply(2,[4,3,1]);
    await filter.click();
    assert.equal(await count(),4);
    await page.evaluate(() => card.remove());
    await reply(3,[5,3,1]);
    assert.deepEqual(await ids(),['Log_3','Log_1']);
});

test('timeline logs use the actual non-log successor anchor', async t => {
    const {page,save,reply,ids} = await logTimeline(t,true);
    await page.evaluate(() => {
        const node = document.createElement('div');
        node.id = 'ITILFollowup_9';
        node.className = 'timeline-item ITILFollowup';
        document.querySelector('.itil-timeline').append(node);
    });
    await save();
    await reply(0, [{id:3,before:'ITILFollowup_9',text:'Change 3'}]);
    await page.waitForSelector('#Log_3');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.itil-timeline > .timeline-item')].map(node => node.id)),
        ['Log_1','Log_3','ITILFollowup_9']);
});

test('timeline logs retry when the current anchor disappears during loading', async t => {
    const {page,filter,status,save,count,reply} = await logTimeline(t,true);
    await save();
    await page.evaluate(() => document.querySelector('#Log_1')?.remove());
    await reply(0, [{id:3,before:'Log_1',text:'Change 3'}]);
    await page.waitForFunction(() => document.querySelector('.sp-log-status')?.textContent === 'Saved. Reload for history.');
    assert.equal(await page.locator('#Log_3').count(), 0);
    assert.equal(await status.isVisible(), true);
    await page.evaluate(() => {
        const node = document.createElement('div');
        node.id = 'Log_1';
        node.className = 'timeline-item Log';
        document.querySelector('.itil-timeline').append(node);
    });
    await filter.click();
    await filter.click();
    assert.equal(await count(), 2);
    await reply(1, [{id:3,before:'Log_1',text:'Change 3'}]);
    await page.waitForSelector('#Log_3');
    assert.equal(await status.isVisible(), false);
});

test('timeline logs retry on reopening without replacing a newer conflict message', async t => {
    const {page,filter,status,save,count,ids,reply} = await logTimeline(t,true);
    await save();
    const global = page.locator('#navigationheader .sp-save-state');
    await global.evaluate(node => node.textContent = 'Conflict');
    await reply(0,null);
    assert.equal(await global.textContent(),'Conflict');
    assert.equal(await status.innerText(),'Saved. Reload for history.');
    await filter.click();
    await filter.click();
    assert.equal(await count(),2);
    await reply(1,[2,1]);
    assert.deepEqual(await ids(),['Log_2','Log_1']);
    assert.equal(await status.isVisible(),false);
    assert.equal(await global.textContent(),'Conflict');
});

test('timeline uses accessible icons, a separate sidebar agenda and native task controls', async t => {
    const page = await freshPage(t, {timezoneId:'America/Los_Angeles'});
    page.setDefaultTimeout(2000);
    const types = ['ITILContent','ITILTask','ITILFollowup','ITILSolution','Document_Item','ITILValidation','ITILReminder'];
    const entries = types.map(type => `<div class="timeline-item ${type}">
      <div class="timeline-content"><div class="timeline-header">
        ${type === 'ITILFollowup' ? '<i class="is-private"></i>' : ''}<span class="creator"><span class="badge">Erstellt: <span title="18.12.2026 16:58"><i class="ti-clock"></i><a href="#entry">gestern</a></span> von <span>Alex</span></span></span>
      </div><div class="read-only-content">
        ${type === 'ITILTask' ? '<div class="todo-list-state"><input type="checkbox" class="task-state-checkbox"></div><div class="timeline-badges"><span class="badge"><i class="ti-user"></i>Casey</span><span class="badge actiontime">30 Minuten</span><span class="badge planification">18.12.2026 23:45 ⇒ 19.12.2026 00:15</span></div>' : ''}
      </div></div></div>`).join('');
    await page.setContent(`<html lang="de"><meta name="sp-ticket-details" content='{"id":1,"user":1,"root":"","timeZone":"Asia/Tokyo","layout":{"fields":{},"groups":{}}}'>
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
    const alternate = await freshPage(t);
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
    await page.evaluate(() => { window.bootstrap = {Dropdown:class {},Tab:class {}}; });
    await page.addStyleTag({path:require.resolve('../public/css/details.css')});
    await loadWorkspace(page, 'details');
    await page.waitForSelector('#itil-data > .sp-agenda');
    assert.deepEqual(await page.locator('.sp-kind').evaluateAll(nodes => nodes.map(n => n.title)),
        ['Anfrage','Aufgabe','Interne Notiz','Lösung','Dokument','Genehmigung','Erinnerung']);
    assert.deepEqual(await page.locator('.sp-kind').allInnerTexts(),
        ['Anfrage','Aufgabe','Interne Notiz','Lösung','Dokument','Genehmigung','Erinnerung']);
    assert.equal(await page.locator('.ITILFollowup .timeline-header').evaluate(e => getComputedStyle(e).backgroundColor),'rgb(255, 241, 183)');
    assert.equal(await page.locator('.creator .ti-calendar-plus').count(),0);
    assert.equal(await page.locator('.sp-person .ti-user').count(), types.length);
    assert.equal(await page.locator('.sp-person').first().innerText(),'Alex');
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
    const leave = () => page.evaluate(() => {
        window.glpiUnsavedFormChanges = false; // GLPI hides the last open answer form.
        return window.dispatchEvent(new Event('beforeunload', {cancelable:true}));
    });
    assert.equal(await leave(),true);
    const edit = value => page.locator('.edit-content input').evaluate((input,value) => {
        input.value = value;
        input.dispatchEvent(new Event('input',{bubbles:true}));
    },value);
    await edit('Draft');
    assert.equal(await leave(),false);
    await edit('Probe');
    assert.equal(await leave(),true);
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

    // Jan 31, 11:00 in GLPI, but still Jan 30, 18:00 in the browser.
    await page.clock.setFixedTime(new Date('2028-01-31T02:00:00Z'));
    await page.locator('#new-itilobject-form').evaluate(forms => {
        forms.insertAdjacentHTML('beforeend', '<form class="sp-task-form"><div class="sp-plan"><div class="flatpickr">' +
            '<input name="plan[begin]"></div></div></form>');
        forms.querySelector('.flatpickr')._flatpickr = {setDate(date, notify) {
            if (notify) forms.querySelector('.flatpickr input').value = [date.getMonth()+1,date.getDate(),date.getHours()].join('/');
        }};
    });
    const preset = page.getByLabel('Aufgabe planen');
    const startDate = page.locator('[name="plan[begin]"]');
    assert.equal(await startDate.inputValue(), '');
    assert.equal(await preset.locator('option[value="0"]').isDisabled(),false);
    for (const [value, expected] of [['0','1/31/15'],['1','2/1/9'],['3','2/3/9'],['7','2/7/9'],['14','2/14/9'],['month','2/29/9']]) {
        await preset.selectOption(value);
        assert.equal(await startDate.inputValue(),expected);
    }
    await page.clock.setFixedTime(new Date('2028-01-31T06:00:00Z'));
    await preset.dispatchEvent('focus');
    assert.equal(await preset.locator('option[value="0"]').isDisabled(),true);
});

test('shared picker searches all allowed sources, preserves the query and inserts only on confirmation', async t => {
    const page = await freshPage(t);
    page.setDefaultTimeout(3500);
    await page.setContent('<section data-superpowers-panel="internal_note" hidden><footer></footer>' +
        '<div><select name="itilfollowuptemplates_id"></select></div><div><select name="solutiontemplates_id"></select></div>' +
        '<div class="form-field"><button>KB</button></div></section><section data-superpowers-panel="email"><footer></footer></section>');
    await loadWorkspace(page, 'details');
    await page.evaluate(() => {
        const element = (tag, cls, text = '') => Object.assign(document.createElement(tag), {className:cls, textContent:text});
        const button = (text, cls) => element('button',cls,text);
        const ui = {element,button,small:button,t:en=>en,icon:()=>element('i',''),context:()=>({root:'',id:39})};
        window.writes = [];
        window.jQuery = select => ({data:()=>({dataAdapter:{query:({term},done)=>done({results:[{id:1,text:term+' '+select.name}]})}})});
        window.fetch = async url => new Response(url.includes('/Search/Ticket/39?')
            ? '<div class="search-card"><div class="list-group-item" data-knowbaseitem-id="8"><div class="fs-2">VPN</div><button class="use-knowbaseitem"></button></div></div>'
            : '<p>Article body</p>');
        const mail = {superpowersInsertionTarget:panel=>html=>{window.writes.push([panel.dataset.superpowersPanel,html]);return true;},
            superpowersPreviewTemplate:async (id,type)=>type+' body'};
        const {sharedTools} = window.SuperpowersDetails.compose(ui);
        const [note,email] = document.querySelectorAll('section');
        const fields = [...note.querySelectorAll('select')].map(n=>n.parentElement);
        sharedTools(note.querySelector('footer'),fields,note.querySelector('button'),mail);
        sharedTools(email.querySelector('footer'),[fields[0].cloneNode(true)],null,mail);
        note.hidden = false;
    });
    const open = page.locator('.sp-content-picker');
    await open.first().click();
    const search = page.locator('dialog input');
    await search.fill('VPN');
    await page.waitForSelector('.sp-sources button[aria-pressed=true]:has-text("All (3)")');
    await page.waitForSelector('.sp-excerpt:has-text("Article body")');
    await search.press('ArrowDown');
    await page.waitForSelector('.sp-excerpt:has-text("answer body")');
    await page.locator('.sp-sources button', {hasText:'Solution templates'}).click();
    await page.waitForSelector('.sp-excerpt:has-text("solution body")');
    assert.equal(await search.inputValue(), 'VPN');
    assert.deepEqual(await page.evaluate(()=>window.writes), []);
    await page.getByText('Insert',{exact:true}).click();
    await page.waitForSelector('dialog',{state:'detached'});
    await open.last().click();
    await page.waitForSelector('.sp-excerpt:has-text("answer body")');
    assert.equal(await page.locator('.sp-sources button').count(),0);
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog',{state:'detached'});
    assert.deepEqual(await page.evaluate(()=>window.writes), [['internal_note','solution body']]);
});

test('shared picker accepts early hits, keeps keyboard intent across ranking changes and ignores superseded searches', async t => {
    const page = await freshPage(t);
    page.setDefaultTimeout(3500);
    await page.setContent('<section data-superpowers-panel="email"><footer></footer>' +
        '<div><select name="itilfollowuptemplates_id"></select></div><div><select name="solutiontemplates_id"></select></div></section>');
    await loadWorkspace(page, 'details');
    await page.evaluate(() => {
        const element = (tag, cls, text = '') => Object.assign(document.createElement(tag), {className:cls, textContent:text});
        const button = (text, cls) => element('button',cls,text);
        const {sharedTools} = window.SuperpowersDetails.compose({element,button,small:button,t:en=>en,icon:()=>element('i',''),context:()=>({})});
        window.late = {};
        window.writes = [];
        window.jQuery = select => ({data:()=>({dataAdapter:{query({term},done) {
            if (select.name === 'solutiontemplates_id') window.late[term] = () => done({results:term ? [{id:2,text:term}] : []});
            else done({results:[1,2].map(id=>({id,text:term+' guide'}))});
        }}})});
        sharedTools(document.querySelector('footer'),[...document.querySelectorAll('div')],null,{
            superpowersInsertionTarget:()=>html=>{window.writes.push(html);return true;},
            superpowersPreviewTemplate:async (id,type)=>type+id,
        });
    });
    await page.locator('.sp-content-picker').click();
    const search = page.locator('dialog input');
    const insert = page.getByText('Insert',{exact:true});
    await page.waitForSelector('.sp-excerpt:has-text("answer1")');
    const tabs = page.locator('.sp-sources button');
    const count = await tabs.first().innerText();
    await tabs.filter({hasText:'Solution templates'}).click();
    await page.evaluate(()=>window.late['']());
    await page.waitForFunction(()=>!document.querySelector('dialog [role=status]').innerText);
    assert.deepEqual([count,await page.locator('.sp-sources [aria-pressed=true]').allTextContents(),
        await page.locator('.sp-hit').count(),await insert.isDisabled()],['All (2)',['Solution templates (0)'],0,true]);
    await tabs.first().click();
    await search.fill('old');
    await page.waitForFunction(()=>!!window.late.old);
    await search.fill('VPN');
    await page.waitForSelector('.sp-excerpt:has-text("answer1")');
    assert.equal(await insert.isEnabled(),true);
    await search.press('ArrowDown');
    await page.evaluate(()=>window.late.VPN());
    await page.waitForSelector('.sp-sources button:has-text("All (3)")');
    await page.evaluate(()=>window.late.old());
    assert.deepEqual(await page.locator('.sp-hit').allTextContents(),['VPN','VPN guide','VPN guide']);
    assert.equal(await page.locator('.sp-hit').nth(2).evaluate(hit=>hit.matches(':focus[aria-pressed=true]')),true);
    assert.equal(await page.locator('.sp-excerpt').innerText(),'answer2');
    assert.equal(await page.locator('dialog [role=status]').innerText(),'');
    await page.keyboard.press('Enter');
    await insert.click();
    assert.deepEqual(await page.evaluate(()=>window.writes),['answer2']);
});

test('shared picker keeps previews at arrow boundaries but reloads on retry, activation and selection changes', async t => {
    const page = await freshPage(t);
    page.setDefaultTimeout(3500);
    await page.setContent('<section data-superpowers-panel="email"><footer></footer>' +
        '<div><select name="itilfollowuptemplates_id"></select></div></section>');
    await loadWorkspace(page, 'details');
    await page.evaluate(() => {
        const element = (tag, cls, text = '') => Object.assign(document.createElement(tag), {className:cls, textContent:text});
        const button = (text, cls) => element('button',cls,text);
        const {sharedTools} = window.SuperpowersDetails.compose({element,button,small:button,t:en=>en,icon:()=>element('i',''),context:()=>({})});
        window.failMore = true;
        window.jQuery = () => ({data:()=>({dataAdapter:{query({page},done) {
            if (page === 2 && failMore) {
                failMore = false;
                throw Error('source unavailable');
            }
            const results = page === 1 ? [{id:1,text:'A'}] : [{id:'1',text:'A'},{id:2,text:'B'}];
            done({results,pagination:{more:page === 1}});
        }}})});
        window.requests = [];
        window.writes = [];
        sharedTools(document.querySelector('footer'),[document.querySelector('div')],null,{
            superpowersInsertionTarget:()=>html=>{window.writes.push(html);return !window.failInsert;},
            superpowersPreviewTemplate:(id,type,signal)=>new Promise((resolve,reject)=>{
                window.requests.push({id,signal,resolve,reject});
            }),
        });
        document.addEventListener('keydown',event=>{ window.prevented = event.defaultPrevented; });
    });
    const calls = () => page.evaluate(()=>window.requests.map(r=>r.id));
    const insert = page.getByText('Insert',{exact:true});
    await page.locator('.sp-content-picker').click();
    await page.waitForSelector('.sp-hit');
    assert.equal(await page.locator('dialog input:focus').count(),1);
    await page.keyboard.press('ArrowUp');
    assert.equal(await page.evaluate(()=>window.prevented),true);
    assert.equal(await page.locator('.sp-hit:focus').innerText(),'A');
    await page.keyboard.press('ArrowDown');
    assert.deepEqual(await calls(),[1]);
    assert.equal(await page.evaluate(()=>window.requests[0].signal.aborted),false);
    await page.evaluate(()=>window.requests[0].resolve('first'));
    await page.keyboard.press('ArrowDown');
    assert.deepEqual(await calls(),[1]);
    assert.equal(await insert.isEnabled(),true);

    await page.locator('.sp-hit').click();
    await page.keyboard.press('Enter');
    assert.deepEqual(await calls(),[1,1,1]);
    assert.equal(await page.evaluate(()=>window.requests[1].signal.aborted),true);
    await page.keyboard.down('ArrowDown');
    await page.evaluate(()=>window.requests[2].reject(Error('preview unavailable')));
    await page.waitForSelector('.sp-excerpt:has-text("Preview unavailable")');
    await page.keyboard.down('ArrowDown');
    await page.keyboard.up('ArrowDown');
    assert.deepEqual(await calls(),[1,1,1]);
    assert.equal(await insert.isDisabled(),true);
    await page.keyboard.press('ArrowDown');
    assert.deepEqual(await calls(),[1,1,1,1]);
    await page.evaluate(()=>window.requests[3].resolve('retried'));
    assert.equal(await page.locator('.sp-excerpt').innerText(),'retried');

    await page.getByText('Show more · Answer templates').click();
    assert.equal(await insert.isEnabled(),true);
    await page.getByText('Retry · Answer templates').click();
    assert.deepEqual(await page.locator('.sp-hit').allTextContents(),['A','B']);
    assert.equal(await page.locator('.sp-excerpt').innerText(),'retried');
    assert.equal(await insert.isEnabled(),true);
    assert.deepEqual(await calls(),[1,1,1,1]);
    await page.locator('.sp-hit[aria-pressed=true]').click();
    await page.keyboard.press('Enter');
    await page.locator('dialog input').focus();
    assert.deepEqual(await calls(),[1,1,1,1,1,1]);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.locator('.sp-hit:focus').innerText(),'B');
    assert.deepEqual(await calls(),[1,1,1,1,1,1,2]);
    await page.keyboard.press('ArrowUp');
    assert.deepEqual(await calls(),[1,1,1,1,1,1,2,1]);
    assert.deepEqual(await page.evaluate(()=>window.requests.slice(4).map(r=>r.signal.aborted)),[true,true,true,false]);
    await page.evaluate(()=>window.requests[7].resolve('<p>fresh A</p>'));
    await page.evaluate(()=>{
        window.requests[5].resolve('old A');
        window.requests[6].reject(Error('late B'));
    });
    await page.keyboard.press('ArrowUp');
    assert.equal(await page.locator('.sp-excerpt').innerText(),'fresh A');
    assert.equal((await calls()).length,8);
    await insert.click();
    assert.deepEqual(await page.evaluate(()=>window.writes),['<p>fresh A</p>']);

    await page.waitForSelector('dialog',{state:'detached'});
    await page.evaluate(()=>{ window.failInsert = window.failMore = true; });
    await page.locator('.sp-content-picker').click();
    await page.waitForFunction(()=>window.requests.length === 9);
    await page.evaluate(()=>window.requests[8].resolve('another'));
    await insert.click();
    await page.getByText('Show more · Answer templates').click();
    const status = page.locator('dialog [role=status]').first();
    assert.match(await status.innerText(),/Could not insert/);
    assert.match(await status.innerText(),/Unavailable: Answer templates/);
    await page.getByText('Retry · Answer templates').click();
    assert.equal(await status.innerText(),'Could not insert. Reopen the picker.');
    assert.deepEqual(await page.evaluate(()=>window.writes),['<p>fresh A</p>','another']);
});
