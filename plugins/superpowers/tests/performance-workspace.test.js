const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {runInNewContext} = require('node:vm');
const toolbar = readFileSync(require.resolve('../public/js/workspace/toolbar.js'), 'utf8');

function simulate(seconds, observe = false) {
  let notify, disconnected = false;
  const events = {}, calls = [];
  let tick, now = 0;
  const view = {push_history: true, refreshResults() {
    calls.push([now, this.push_history]);
    changed();
  }};
  const output = {isConnected: true, addEventListener(event, callback) {
    (events[event] ??= []).push(callback);
  }, querySelector(selector) {
    return (this.keyboardFocus && selector.includes(':focus-visible')) || selector === 'table.search-results' || (this.selected && selector.includes('.massive_action_checkbox'));
  }};
  const document = {addEventListener(key, fn) { this[key] = fn; }, removeEventListener(key) { delete this[key]; },
    querySelector(selector) { return this.modal && selector.includes('.modal.show'); }};
  const window = {jQuery: () => ({data: () => ({getView: () => view})})};
  if (observe) window.IntersectionObserver = class {
    constructor(fn) { notify = fn; }
    observe(node) { assert.equal(node, output); }
    disconnect() { disconnected = true; }
  };
  runInNewContext(toolbar, {window, document, navigator: {onLine: true}, Date: {now: () => now},
    setInterval(fn, ms) { assert.equal(ms, 15000); tick = fn; }, clearInterval() { tick = null; }});
  const changed = window.SuperpowersOverview.toolbar({}).autoRefresh(output, seconds);
  return {document, output, calls, view, changed, window,
    intersect(isIntersecting) { notify([{isIntersecting}]); }, disconnected: () => disconnected,
    advance(n) { while (n--) { now += 15000; tick?.(); } },
    dirty() { events.input.forEach(fn => fn({target: {closest: () => true}})); },
  };
}

for (const [seconds, count] of [[undefined,20],[15,20],[16,20],[30,11],[60,7],[120,5]]) {
  test('Workspace five idle minutes, interval ' + seconds, () => {
    const s = simulate(seconds);
    s.advance(20);
    assert.equal(s.calls.length, count);
    assert.ok(s.calls.every(([,history]) => !history));
    assert.equal(s.view.push_history, true);
  });
}

test('Async result replacement keeps adaptive request deadlines, not response deadlines', async () => {
  const browser = await require('playwright').chromium.launch();
  try {
    const page = await browser.newPage();
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 2000));
    await page.setContent('<main><table class="search-results"></table></main>');
    await page.addScriptTag({content: toolbar});
    await page.evaluate(() => {
      const output = document.querySelector('main');
      const start = Date.now();
      window.calls = {};
      window.jQuery = node => ({data: () => ({getView: () => node.view})});
      for (const seconds of [15, 30, 60, 120]) {
        const node = output.cloneNode(true);
        output.after(node);
        window.calls[seconds] = [];
        node.view = {push_history: true, refreshResults() {
          window.calls[seconds].push(Date.now() - start);
          setTimeout(() => node.replaceChildren(output.firstChild.cloneNode(true)), 100);
        }};
        const changed = window.SuperpowersOverview.toolbar({}).autoRefresh(node, seconds);
        new MutationObserver(changed).observe(node, {childList: true});
      }
    });
    await page.clock.runFor(300100);
    const calls = await page.evaluate(() => window.calls);
    assert.deepEqual(calls, {
      15: Array.from({length: 10}, (_, i) => 15000 + i * 30000),
      30: [15000, 30000, 45000, 75000, 105000, 135000, 165000, 195000, 225000, 255000, 285000],
      60: [15000, 30000, 45000, 105000, 165000, 225000, 285000],
      120: [15000, 30000, 45000, 165000, 285000],
    });
  } finally {
    await browser.close();
  }
});

test('Only passive vertical navigation is exempt from the adaptive dropdown guard', async () => {
  const browser = await require('playwright').chromium.launch();
  try {
    const page = await browser.newPage();
    await page.clock.install();
    await page.setContent(
      '<nav class="navbar-vertical"><div class="nav-item dropdown active">'
      + '<button>Menu</button><div class="dropdown-menu show">Tickets</div></div></nav>'
      + '<main><table class="search-results"><tr><td><a href="#">Result</a></td></tr></table></main>'
    );
    await page.addScriptTag({content: toolbar});
    await page.evaluate(() => {
      window.calls = 0;
      const view = {push_history: true, refreshResults() { window.calls++; }};
      window.jQuery = () => ({data: () => ({getView: () => view})});
      window.SuperpowersOverview.toolbar({}).autoRefresh(document.querySelector('main'), 30);
    });
    const tick = async expected => {
      await page.clock.fastForward(31000);
      assert.equal(await page.evaluate(() => window.calls), expected);
    };
    await tick(1);
    await page.hover('button');
    await tick(1);
    await page.focus('button');
    await page.mouse.move(600, 400);
    await tick(1);
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('a:focus-visible').count(), 1);
    await tick(1);
    await page.locator('a').blur();
    await page.evaluate(() => document.querySelector('nav').classList.remove('navbar-vertical'));
    await tick(1);
    await page.evaluate(() => document.querySelector('.dropdown-menu').classList.remove('show'));
    await tick(2);
  } finally {
    await browser.close();
  }
});

for (const failure of ['network', 'invalid response']) {
  test('Manual search resumes polling after a failed automatic request: ' + failure, () => {
    const s = simulate(30);
    const $ = s.window.jQuery;
    const handlers = new Map();
    const events = {
      on(name, fn) { handlers.set(name, fn); },
      off(name, fn) { if (handlers.get(name) === fn) handlers.delete(name); },
    };
    s.window.jQuery = node => node === s.document ? events : $(node);
    let reject, resolve;
    const xhr = {fail(fn) { reject = fn; return this; }, done(fn) { resolve = fn; return this; }};
    s.view.refreshResults = () => {
      s.calls.push('request');
      handlers.get('ajaxSend')?.({}, xhr, {url: '/ajax/search.php?action=display_results'});
    };
    s.advance(1);
    assert.equal(handlers.size, 0);
    // A draft's beforeunload prompt can cancel GLPI's fallback reload.
    if (failure === 'network') reject?.();
    else resolve?.('not a search result');
    s.dirty();
    s.advance(1);
    assert.equal(s.calls.length, 1);
    s.changed(); // manual search applied the filters
    s.advance(1);
    assert.equal(s.calls.length, 2);
  });
}

test('Late automatic results do not clear filters edited during the request', () => {
  const s = simulate(30);
  s.view.refreshResults = () => s.calls.push('request');
  s.advance(1);
  s.dirty();
  s.changed();
  s.advance(6);
  assert.equal(s.calls.length, 1);
  s.changed(); // manual search applied the filters
  s.advance(2);
  assert.equal(s.calls.length, 2);
});

test('Adaptive polling keeps keyboard focus on result links until focus leaves', () => {
  const s = simulate(120);
  s.advance(5);
  s.output.keyboardFocus = true;
  s.document.pointermove({buttons: 0});
  s.advance(1);
  assert.equal(s.calls.length, 3);
  s.output.keyboardFocus = false;
  s.advance(1);
  assert.equal(s.calls.length, 4);
});

test('Adaptive polling pauses outside the viewport and catches up only once', () => {
  const s = simulate(60, true);
  s.intersect(false);
  s.advance(8);
  assert.equal(s.calls.length, 0);
  s.intersect(true);
  s.intersect(true);
  assert.deepEqual(s.calls, [[120000,false]]);
  s.intersect(false);
  s.advance(4);
  s.dirty();
  s.intersect(true);
  assert.equal(s.calls.length, 1);
  s.output.isConnected = false;
  s.advance(1);
  assert.equal(s.disconnected(), true);
});

test('Returning to a visible idle list catches up once, not while dragging', () => {
  const s = simulate(120);
  s.advance(5);
  s.document.pointermove({buttons: 1});
  assert.equal(s.calls.length, 3);
  s.document.pointermove({buttons: 0});
  s.document.pointermove({buttons: 0});
  assert.equal(s.calls.length, 4);
  s.advance(1);
  assert.equal(s.calls.length, 5);
});

test('Tab return checks guards, does not clear unsaved filters or duplicate requests', () => {
  const s = simulate(60);
  s.document.hidden = true;
  s.advance(6);
  s.document.hidden = false;
  for (const [owner,key] of [[s.document,'modal'],[s.output,'selected'],[s.window.jQuery,'active']]) {
    owner[key] = true;
    s.document.visibilitychange();
    owner[key] = false;
    assert.equal(s.calls.length, 0);
  }
  s.document.visibilitychange();
  s.document.visibilitychange();
  assert.deepEqual(s.calls, [[90000,false]]);
  s.dirty();
  s.advance(10);
  s.document.visibilitychange();
  assert.equal(s.calls.length, 1);
  s.changed();
  s.advance(1);
  assert.equal(s.calls.length, 2);
  s.output.isConnected = false;
  s.advance(1);
  assert.equal(s.document.visibilitychange, undefined);
  assert.equal(s.document.pointermove, undefined);
});
