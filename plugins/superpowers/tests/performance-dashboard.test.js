const assert = require('node:assert/strict');
const { test } = require('node:test');
const { chromium } = require('playwright');

test('dashboard updates coalesce only while hidden; native off cancels catch-up', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.clock.install();
    await page.setContent('<div class="dashboard"><div class="toolbar"><button class="auto-refresh">Toggle</button></div></div>');
    await page.evaluate(() => {
        window.CFG_GLPI = {refresh_views: 1};
        window.calls = 0;
        const dashboard = {elem_dom: document.querySelector('.dashboard'), refreshDashboard() { calls++; }};
        window.GLPI = {Dashboard: {dashboards: {1: dashboard}}};
        window.toggle = document.querySelector('button');
        toggle.onclick = () => {
            if (toggle.classList.toggle('active')) dashboard.interval = setInterval(() => dashboard.refreshDashboard(), 60000);
            else clearInterval(dashboard.interval);
        };
        window.hide = value => {
            Object.defineProperty(document, 'hidden', {configurable: true, value});
            document.dispatchEvent(new Event('visibilitychange'));
        };
        window.IntersectionObserver = class {
            constructor(callback) { window.intersect = (...states) => callback(states.map(isIntersecting => ({isIntersecting}))); }
            observe() {}
            disconnect() {}
        };
    });
    await page.addScriptTag({path: require.resolve('../public/js/performance-dashboard.js')});
    await page.evaluate(() => toggle.click());
    await page.clock.runFor(60000);
    assert.equal(await page.evaluate(() => calls), 1);
    await page.evaluate(() => hide(true));
    await page.clock.runFor(170000);
    assert.equal(await page.evaluate(() => calls), 1);
    await page.evaluate(() => { intersect(false); hide(false); });
    assert.equal(await page.evaluate(() => calls), 1);
    // Scrolling can queue several transitions for one observer delivery.
    await page.evaluate(() => intersect(true, false));
    assert.equal(await page.evaluate(() => calls), 1);
    await page.evaluate(() => intersect(false, true));
    assert.equal(await page.evaluate(() => calls), 2);
    await page.evaluate(() => intersect(true));
    await page.clock.runFor(15000);
    assert.equal(await page.evaluate(() => calls), 2);
    await page.evaluate(() => hide(true));
    await page.clock.runFor(60000);
    await page.evaluate(() => { toggle.click(); hide(false); });
    await page.clock.runFor(60000);
    assert.equal(await page.evaluate(() => calls), 2);
});

test('a suspended view catches up before its delayed tick; replaced instances stay idle', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.setContent([1, 2].map(id =>
        '<div class="dashboard"><div class="toolbar"><button class="auto-refresh">' + id + '</button></div></div>'
    ).join(''));
    await page.evaluate(() => {
        window.CFG_GLPI = {refresh_views: 1};
        window.GLPI = {Dashboard: {dashboards: {}}};
        window.calls = [0, 0];
        window.elapsed = 0;
        performance.now = () => elapsed;
        document.querySelectorAll('.dashboard').forEach((elem_dom, id) => {
            const view = {elem_dom, refreshDashboard() { calls[id]++; }};
            GLPI.Dashboard.dashboards[id] = view;
            elem_dom.querySelector('button').onclick = event => {
                event.currentTarget.classList.add('active');
                view.interval = setInterval(() => view.refreshDashboard(), 60000);
            };
        });
    });
    await page.addScriptTag({path: require.resolve('../public/js/performance-dashboard.js')});
    const updates = await page.evaluate(() => {
        document.querySelectorAll('button').forEach(button => button.click());
        // A frozen renderer cannot deliver any timer callbacks until thawed.
        GLPI.Dashboard.dashboards[1] = {...GLPI.Dashboard.dashboards[1]};
        elapsed = 130000;
        document.dispatchEvent(new Event('visibilitychange'));
        document.dispatchEvent(new Event('visibilitychange'));
        return calls;
    });
    assert.deepEqual(updates, [1, 0]);
    // On some platforms the monotonic clock stops during OS sleep.
    const afterSleep = await page.evaluate(() => {
        const before = Date.now();
        Date.now = () => before + 130000;
        document.dispatchEvent(new Event('visibilitychange'));
        document.dispatchEvent(new Event('visibilitychange'));
        return calls;
    });
    assert.deepEqual(afterSleep, [2, 0]);
});

test('admin page load disclosure is keyboard accessible and uses plain text only', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.route('https://example.test/**', route => route.fulfill({contentType:'text/html', body:
        '<meta name="superpowers-timing" content=\'["Page load","First byte:","Loaded:","Resources:","<b>Not usability</b>"]\'><main id="page"></main>'}));
    await page.goto('https://example.test/');
    const requests = [];
    page.on('request', request => requests.push(request.resourceType()));
    await page.addScriptTag({path: require.resolve('../public/js/performance-timing.js')});
    await page.waitForFunction(() => window.superpowersTiming);
    const panel = page.locator('main + details#sp-timing');
    assert.equal(await panel.count(), 1);
    assert.equal(await panel.locator('p').first().isVisible(), false);
    await panel.locator('summary').press('Enter');
    const values = await page.evaluate(() => window.superpowersTiming);
    assert.deepEqual(await panel.locator('p').allInnerTexts(), [
        'First byte: ' + values.responseMs + ' ms', 'Loaded: ' + values.loadMs + ' ms',
        'Resources: ' + values.resources, '<b>Not usability</b>',
    ]);
    assert.equal(await panel.locator('b').count(), 0);
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
    assert.deepEqual(requests, []);
});

test('workspace readiness includes only the first mounted and reachable control', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.setContent('<button hidden>Private title</button><input type=search>');
    await page.addScriptTag({path: require.resolve('../public/js/performance-timing.js')});
    const marks = () => page.evaluate(() => performance.getEntriesByName('superpowers:workspace-ready').map(e => e.startTime));
    await page.evaluate(() => window.superpowersMeasureControl(document.querySelector('button')));
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
    assert.deepEqual(await marks(), []);
    await page.evaluate(() => window.superpowersMeasureControl(document.querySelector('input')));
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
    const first = await marks();
    assert.equal(first.length, 1);
    await page.evaluate(() => window.superpowersMeasureControl(document.querySelector('input')));
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
    assert.deepEqual(await marks(), first);
});

test('local measurement exposes only three integers and never sends a request', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.route('https://example.test/**', route => route.fulfill({contentType:'text/html', body:'<main id=page>Synthetic</main>'}));
    await page.goto('https://example.test/private?ticket=1');
    const requests = [];
    page.on('request', request => requests.push(request.resourceType()));
    await page.addScriptTag({path: require.resolve('../public/js/performance-timing.js')});
    await page.waitForFunction(() => window.superpowersTiming);
    const values = await page.evaluate(() => window.superpowersTiming);
    assert.deepEqual(Object.keys(values).sort(), ['loadMs', 'resources', 'responseMs']);
    assert.ok(Object.values(values).every(Number.isInteger));
    assert.equal(await page.locator('#sp-timing').count(), 0);
    assert.deepEqual(requests, []);
    assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
});
