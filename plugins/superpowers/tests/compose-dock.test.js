const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const {chromium} = require('playwright');

test('late compose mount only focuses the empty To field if focus stayed on the dock opener control', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.addScriptTag({path: 'plugins/superpowers/public/js/compose-workspace.js'});
    for (const moveFocus of [false, true]) {
        await page.evaluate(() => {
            document.body.innerHTML = '<section class="superpowers-dock"><button class="btn-close">Close</button>' +
                '<div id="mount"></div></section><input id="ticket">';
            document.querySelector('.btn-close').focus();
        });
        if (moveFocus) await page.keyboard.press('Tab');
        await page.evaluate(() => {
            const mount = document.querySelector('#mount');
            mount.innerHTML = '<div data-superpowers-delivery><div data-superpowers-panel="email">' +
                '<form class="superpowers-compose"><input id="to" class="superpowers-recipient-input">' +
                '<input type="hidden" name="recipients_to"><input type="hidden" name="recipients_cc">' +
                '<input type="hidden" name="recipients_bcc"></form></div></div>';
            mount.dispatchEvent(new Event('superpowers:compose-mounted', {bubbles: true}));
        });
        assert.equal(await page.evaluate(() => document.activeElement.id), moveFocus ? 'ticket' : 'to');
    }
});

test('dock requests only history text and displays it literally', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.route('https://dock.test/**', route => route.fulfill({contentType: 'text/html', body:
        '<section class="superpowers-dock"><div data-superpowers-delivery>' +
        '<form class="superpowers-compose" data-upload-url="/ajax/upload.php">' +
        '<input name="tickets_id" value="42"><input name="recipients_to" value="a@example.test">' +
        '<details data-history-preview><summary>History</summary><pre role="status"></pre></details>' +
        '</form></div></section>'}));
    await page.goto('https://dock.test/');
    await page.addScriptTag({path: 'plugins/superpowers/public/js/compose-workspace.js'});
    await page.evaluate(() => document.dispatchEvent(new Event('superpowers:compose-mounted')));
    const body_text = '<b>Public</b>';
    await page.route('**/ajax/forward_preview.php?*', route => route.fulfill({json: {body_text}}));
    const request = page.waitForRequest('**/ajax/forward_preview.php?*', {timeout: 3000});
    await page.locator('summary').click();
    assert.equal((await request).method(), 'GET');
    const params = new URL((await request).url()).searchParams;
    assert.equal(params.get('tickets_id'), '42');
    assert.equal(params.get('format'), 'text');
    await page.waitForFunction(text => document.querySelector('pre').textContent === text, body_text, {timeout: 3000});
});

test('attachment previews wait for steady hover but follow focus immediately', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.route('https://dock.test/**', route => route.fulfill({contentType: 'text/html', body:
        '<section class="superpowers-dock"><div data-superpowers-delivery><form class="superpowers-compose">' +
        '<details data-history-attachments open><summary>Files <span data-file-count></span></summary>' +
        '<div class="superpowers-file-picker"><input type="search"><ul>' +
        ['a','b','pic'].map(id => '<li id="' + id + '"><label><input type="checkbox" data-mime="' +
            (id === 'pic' ? 'image/png' : 'text/plain') + '">' + id + '</label><a href="/' + id + '">Open</a></li>').join('') +
        '</ul></div></details></form></div></section>'}));
    await page.route('https://dock.test/pic', route => route.fulfill({
        contentType: 'image/png',
        body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'),
    }));
    await page.goto('https://dock.test/');
    await page.clock.install({time: new Date('2025-01-01T00:00:00Z')});
    await page.clock.pauseAt(new Date('2025-01-01T00:00:01Z'));
    await page.addScriptTag({path: 'plugins/superpowers/public/js/compose-workspace.js'});
    await page.evaluate(() => {
        window.starts = [];
        window.fetch = url => {
            starts.push(new URL(url).pathname);
            return Promise.resolve(new Response('sample', {headers: {'Content-Type': 'text/plain'}}));
        };
        document.dispatchEvent(new Event('superpowers:compose-mounted'));
        const img = document.querySelector('img');
        new MutationObserver(() => {
            if (img.src) starts.push(new URL(img.src).pathname);
        }).observe(img, {attributes: true, attributeFilter: ['src']});
    });
    const move = (from, to) => page.evaluate(([from, to]) => {
        const a = document.querySelector(from), b = document.querySelector(to);
        a.dispatchEvent(new MouseEvent('mouseout', {bubbles: true, relatedTarget: b}));
        b.dispatchEvent(new MouseEvent('mouseover', {bubbles: true, relatedTarget: a}));
    }, [from, to]);
    const starts = () => page.evaluate(() => window.starts.splice(0));
    const search = 'input[type=search]';
    await move(search, '#a');
    await page.clock.runFor(50);
    await move('#a', '#pic');
    await page.clock.runFor(50);
    await move('#pic', search);
    await page.clock.runFor(200);
    assert.deepEqual(await starts(), []);

    await move(search, '#a label');
    await page.clock.runFor(100);
    await move('#a label', '#a a');
    await page.clock.runFor(49);
    assert.deepEqual(await starts(), []);
    await page.clock.runFor(1);
    assert.deepEqual(await starts(), ['/a']);
    assert.equal(await page.locator('pre').textContent(), 'sample');
    await move('#a a', '#pic');
    await page.clock.runFor(149);
    assert.deepEqual(await starts(), []);
    await page.clock.runFor(1);
    assert.deepEqual(await starts(), ['/pic']);
    await page.locator('img').evaluate(img => img.decode());
    assert.equal(await page.locator('img').isVisible(), true);

    for (const [target, expected] of [['#b input', ['/b']], ['#b a', []], [search, []], ['#a input', ['/a']]]) {
        await move(search, '#a');
        await page.locator(target).focus();
        assert.deepEqual(await starts(), expected);
        await page.clock.runFor(200);
        assert.deepEqual(await starts(), []);
        await move('#a', search);
    }
    await move(search, '#b');
    await page.locator(search).dispatchEvent('input');
    await page.clock.runFor(200);
    assert.deepEqual(await starts(), []);
    await move('#b', '#pic');
    await page.keyboard.press('Escape');
    await page.clock.runFor(200);
    assert.deepEqual(await starts(), []);
    await page.locator('details:not([open])').waitFor({timeout: 2000});
    await page.evaluate(() => { document.querySelector('details').open = true; });
    await page.locator(':popover-open').waitFor({timeout: 2000});
    await move(search, '#b');
    await page.evaluate(() => { document.querySelector('#b').hidden = true; });
    await page.clock.runFor(200);
    assert.deepEqual(await starts(), []);
    await move('#b', '#a');
    await page.evaluate(() => {
        const picker = document.querySelector(':popover-open');
        picker.hidePopover();
        picker.showPopover();
    });
    await page.clock.runFor(200);
    assert.deepEqual(await starts(), []);
    await move('#a', '#pic');
    await page.evaluate(() => document.querySelector('form').replaceWith(document.createElement('form')));
    await page.clock.runFor(200);
    assert.deepEqual(await starts(), []);
});

test('releasing before the next frame saves only a visible split change', () => {
    const source = fs.readFileSync(__dirname + '/../public/js/compose-dock.js', 'utf8');
    const handlers = {};
    const attrs = new Map();
    const bar = {
        setAttribute: attrs.set.bind(attrs), getAttribute: attrs.get.bind(attrs),
        getClientRects: () => [{}], setPointerCapture() {},
        addEventListener(type, handler) { handlers[type] = handler; },
    };
    let stored = '65';
    let width = 1000;
    const pane = { getBoundingClientRect: () => ({ width: width / 2 }) };
    const splitter = vm.runInNewContext(
        source.slice(source.indexOf('const splitKey'), source.indexOf('function stickyEdge')) + 'createSplitter(state)',
        {
            state: { left: { style: { setProperty() {} } }, entry: { dataset: {} }, history: pane, panel: pane },
            document: { createElement: () => bar },
            getComputedStyle: () => ({ fontSize: '16px', direction: 'ltr' }),
            sessionStorage: { getItem: () => stored, setItem(key, value) { stored = value; } },
            requestAnimationFrame: () => 1, cancelAnimationFrame() {},
        },
    );
    function drag(clientX) {
        handlers.pointerdown({ pointerId: 1, button: 0, isPrimary: true, clientX: 0, preventDefault() {} });
        handlers.pointermove({ pointerId: 1, clientX });
        handlers.pointerup({ pointerId: 1 });
    }
    splitter.fit();
    assert.equal(attrs.get('aria-valuenow'), '52');
    drag(2);
    assert.equal(stored, '65');
    width = 1600;
    splitter.fit();
    assert.equal(attrs.get('aria-valuenow'), '65');
    drag(-80);
    assert.equal(stored, '60');
});
