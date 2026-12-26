const assert = require('node:assert/strict');
const {before, after, test} = require('node:test');
const {chromium} = require('playwright');

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => browser?.close());

async function fixture(t, timing = 'idle') {
    const page = await browser.newPage();
    t.after(() => page.close());
    await page.setContent(
        '<div id="itil-object-container"><button data-superpowers-compose-target="entry" data-compose-mode="email">Open</button>' +
        '<div id="entry" data-superpowers-entry data-compose-url="/compose"></div>' +
        '<div class="itil-object"><div class="itil-left-side"><div class="itil-timeline">' +
        '<form id="new-itilobject-form"></form></div></div></div></div>'
    );
    await page.addScriptTag({path: require.resolve('jquery')});
    await page.evaluate(timing => {
        window.jobs = [];
        window.reads = [];
        window.fallbacks = 0;
        window.openDock = () => document.querySelector('[data-superpowers-compose-target]').click();
        window.form = '<div data-superpowers-delivery><form class="superpowers-compose"><input></form></div>';
        $.ajax = () => {
            const read = $.Deferred();
            reads.push(read);
            return read;
        };
        document.addEventListener('superpowers:compose-open', event => {
            event.detail.fallback = () => fallbacks++;
        });
        if (timing === 'before load') Object.defineProperty(document, 'readyState', {configurable: true, value: 'interactive'});
        if (timing === 'timer') {
            window.requestIdleCallback = undefined;
            const timeout = window.setTimeout;
            window.setTimeout = (fn, delay, ...args) => delay === 250 ? jobs.push(fn) : timeout(fn, delay, ...args);
        } else {
            window.requestIdleCallback = fn => jobs.push(fn);
        }
    }, timing);
    for (const script of ['compose-dock', 'compose-entry']) {
        await page.addScriptTag({path: __dirname + '/../public/js/' + script + '.js'});
    }
    return page;
}

for (const timing of ['idle', 'timer']) {
    test('late ' + timing + ' skips a mounted entry even after closing the dock', async t => {
        const page = await fixture(t, timing);
        await page.evaluate(() => { openDock(); reads[0].resolve(form); });
        const result = await page.evaluate(() => {
            document.querySelector('.superpowers-compose input').value = 'draft';
            document.querySelector('.superpowers-dock .btn-close').click();
            jobs.shift()();
            openDock();
            return [reads.length, document.querySelector('.superpowers-compose input').value];
        });
        assert.deepEqual(result, [1, 'draft']);
    });
}

test('mount before load prevents scheduling, but not for an AJAX replacement', async t => {
    const page = await fixture(t, 'before load');
    await page.evaluate(() => { openDock(); reads[0].resolve(form); });
    assert.deepEqual(await page.evaluate(() => {
        delete document.readyState;
        window.dispatchEvent(new Event('load'));
        const scheduled = jobs.length;
        jobs.splice(0).forEach(run => run());
        const initialReads = reads.length;
        const old = document.getElementById('entry');
        old.replaceWith(old.cloneNode(true));
        $(document).trigger('ajaxComplete', [{}, {dataType: 'html'}]);
        const replacementJobs = jobs.length;
        jobs.forEach(run => run());
        return [scheduled, initialReads, replacementJobs, reads.length];
    }), [0, 1, 1, 2]);
});

test('mount shares a pending preload; explicit remount after discard reads fresh HTML', async t => {
    const page = await fixture(t);
    await page.evaluate(() => { jobs.shift()(); openDock(); reads[0].resolve(form); });
    assert.equal(await page.locator('.superpowers-compose').count(), 1);
    await page.evaluate(() => {
        document.querySelector('.superpowers-dock').dispatchEvent(new Event('superpowers:discard'));
        openDock();
        reads[1].resolve(form.replace('<input>', '<input value="fresh">'));
    });
    assert.equal(await page.evaluate(() => reads.length), 2);
    assert.equal(await page.locator('.superpowers-compose input').inputValue(), 'fresh');
});

test('failed mount retries once, falls back and never schedules a third read via idle', async t => {
    const page = await fixture(t);
    await page.evaluate(() => { openDock(); reads[0].reject(); });
    await page.evaluate(() => { reads[1].reject(); });
    assert.deepEqual(await page.evaluate(() => {
        jobs.shift()();
        return [reads.length, fallbacks];
    }), [2, 1]);
});
