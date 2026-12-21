const {loadWorkspace} = require('./workspace-assets.cjs');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

test('badges request only exposed presets, once; native counts and hidden groups stay untouched', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({viewport: {width: 1100, height: 720}});
    page.setDefaultTimeout(2500);
    const calls = [];
    await page.route('**/ajax/standard_counts.php*', route => {
        calls.push(new URL(route.request().url()).searchParams.get('keys'));
        return route.fulfill({json: {open: 0, all: 45, waiting: 2}});
    });
    const context = {user: 7, showCounts: true, standardGroups: [
        {label: 'Team', presets: ['open', 'all', 'saved'], ids: []},
        {label: 'Mine', presets: ['waiting'], ids: []},
    ], standards: {
        open: {label: 'Open', group: 'Team', query: ''},
        all: {label: 'All', group: 'Team', query: ''},
        saved: {label: 'Native', group: 'Team', query: '', saved: 1},
        // GLPI omitted the matching native row: the generated fallback needs its own count.
        waiting: {label: 'Waiting', group: 'Mine', query: '', saved: 2},
    }};
    await page.route('https://glpi.invalid/front/ticket.php', route => route.fulfill({contentType: 'text/html', body:
        `<meta name="ticketworkspace-overview" content='${JSON.stringify(context)}'>
        <style>.d-none{display:none!important}</style>
        <div class="search_page"><div class="saved-searches-panel ticket">
            <div id="itemtype-filtered"><div class="sortable-savedsearches">
                <div class="savedsearches-item" data-id="1"><a class="text-truncate">Native</a><span class="badge">8</span></div>
            </div></div></div>
            <div data-glpi-search-container><div class="search-display-data"><div class="search-card">
                <button class="show-saved-searches" data-itemtype="Ticket"></button>
            </div></div></div></div>`}));
    await page.goto('https://glpi.invalid/front/ticket.php');
    await page.evaluate(() => localStorage.setItem('ticketworkspace..7.group.preset.Mine', 'closed'));
    await page.addScriptTag({path: require.resolve('../public/js/overview-sidebar.js')});
    await loadWorkspace(page, 'overview');
    const panel = page.locator('.saved-searches-panel');
    await panel.locator('[data-standard=open]').waitFor({state: 'attached'});
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.deepEqual(calls, []);
    await panel.evaluate(el => el.classList.remove('d-none'));
    await panel.locator('[data-standard=open] .sp-zero').waitFor();
    assert.deepEqual(calls, ['open,all']);
    assert.equal(await panel.locator('[data-standard=saved] .badge').textContent(), '8');
    await panel.getByText('Mine', {exact: true}).click();
    await panel.locator('[data-standard=waiting] .badge').waitFor();
    assert.equal(await panel.locator('[data-standard=waiting] .badge').textContent(), '2');
    assert.deepEqual(calls, ['open,all', 'waiting']);
});
