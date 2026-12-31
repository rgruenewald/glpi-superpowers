const {loadWorkspace} = require('./workspace-assets.cjs');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const newPage = require('./browser-page.cjs')();

test('badges request only exposed presets, once; native counts and hidden groups stay untouched', async t => {
    const page = await newPage(t, {viewport: {width: 1100, height: 720}});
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

test('quick filters count only remaining activity choices once per menu', async t => {
    const page = await newPage(t);
    page.setDefaultTimeout(2500);
    const activity = {unread:87101, reply:87102};
    for (const [active, expected, available = activity] of [
        [[87101,87102], []], [[87101], ['reply']], [[87102], ['unread']], [[], ['reply','unread']],
        [[], ['reply'], {reply:87102}], // Details disabled.
    ]) {
        let query = 'criteria[0][field]=12&criteria[1][link]=OR&criteria[1][field]=5';
        for (const field of active) {
            query = query.replaceAll('criteria[', 'criteria[0][criteria][')
                + '&criteria[0][link]=AND&criteria[1][link]=AND&criteria[1][field]=' + field
                + '&criteria[1][searchtype]=equals&criteria[1][value]=1';
        }
        await openFilters(page, query, available);
        await page.evaluate(() => {
            window.bootstrap = {Dropdown:{}};
            window.calls = [];
            window.fetch = async url => {
                window.calls.push(url);
                return Response.json({unread:0});
            };
        });
        await loadWorkspace(page, 'overview');
        const menu = page.locator('.sp-quick-filters');
        const calls = await menu.locator('.sp-list-button').evaluate(button => {
            button.dispatchEvent(new Event('shown.bs.dropdown'));
            button.dispatchEvent(new Event('shown.bs.dropdown'));
            return window.calls;
        });
        assert.equal(calls.length, expected.length ? 1 : 0);
        if (!expected.length) continue;
        const input = new URL(calls[0], page.url()).searchParams;
        assert.equal(input.get('activity'), '1');
        assert.equal(input.get('is_deleted'), '1');
        assert.equal(input.get('criteria' + '[0][criteria]'.repeat(active.length + 1) + '[1][link]'), 'OR');
        assert.deepEqual(input.get('keys')?.split(',').sort(), expected);
        assert.deepEqual(await menu.locator('span.ms-auto').allTextContents(), expected.includes('unread') ? ['0'] : []);
    }
});

async function openFilters(page, query, available) {
    const context = {user:7, showCounts:true, sidebar:{counts:true}, activity:available,
        activityLabels:{unread:'Unread', reply:'Reply'}};
    await page.route('https://glpi.invalid/front/ticket.php', route => route.fulfill({contentType:'text/html', body:
        `<meta name="ticketworkspace-overview" content='${JSON.stringify(context)}'>
        <div class="search_page"><div data-glpi-search-container><div class="search-display-data">
        <div class="search-card"><div class="search-controls">
        <form class="search-form-container" action="?${query}"><input type="hidden" name="is_deleted" value="1"></form>
        <button class="show-search-filters"></button><div class="dropdown-menu"></div>
        </div></div></div></div></div>`}), {times:1});
    await page.goto('https://glpi.invalid/front/ticket.php');
}

async function historyPage(t) {
    const page = await newPage(t);
    page.setDefaultTimeout(3000);
    await openFilters(page, 'criteria[0][field]=12&criteria[0][value]=notold', {unread:87101});
    await page.evaluate(() => {
        window.bootstrap = {Dropdown:{getInstance() {}}};
        window.output = document.querySelector('.search-display-data');
        const meta = document.querySelector('meta[name="ticketworkspace-overview"]');
        meta.content = JSON.stringify({...JSON.parse(meta.content),scope:'1:0',activeEntity:1});
        output.querySelector('.search-controls').insertAdjacentHTML('beforeend','<div class="middle-controls"></div>');
        window.template = output.innerHTML;
        window.changes = [];
        const view = {push_history:true, getItemtype:() => 'Ticket', refreshResults() {
            changes.push(this.push_history);
            if (this.push_history) history.pushState({}, '', '?start=0');
            output.replaceChildren();
        }};
        window.jQuery = () => ({data:() => ({getView:() => view})});
    });
    await loadWorkspace(page, 'overview');
    await page.locator('.sp-quick-filters').getByText('Unread', {exact:true}).click();
    assert.deepEqual(await page.evaluate(() => changes), [true]);
    return page;
}

test('quick filter waits for the replacement card without stealing focus', async t => {
    const page = await historyPage(t);
    await page.evaluate(() => { output.innerHTML = template; });
    assert.equal(await page.locator('.sp-quick-filters .sp-list-button').evaluate(node => node === document.activeElement), true);
    await page.goBack();
    await page.evaluate(() => {
        const other = document.body.appendChild(document.createElement('button'));
        other.id = 'other';
        other.focus();
        output.innerHTML = template;
    });
    assert.equal(await page.locator('#other:focus').count(), 1);
});

test('saving a private filter after Back restores the session search and reloads the sidebar', async t => {
    const page = await historyPage(t);
    await page.route('https://glpi.invalid/front/ticket.php*', route => route.fulfill({contentType:'text/html',body:'Restored'}));
    await page.route('**/ajax/savedsearch.php', route => route.fulfill({json:{success:true}}));
    await page.evaluate(() => { output.innerHTML = template.replace('notold','new'); });
    await page.locator('.sp-save-view').click();
    await page.getByLabel('Filter name').fill('Current view');
    await page.goBack();
    assert.equal(new URL(page.url()).search, '');
    assert.deepEqual(await page.evaluate(() => changes), [true]);
    const [post, navigation] = await Promise.all([
        page.waitForRequest('**/ajax/savedsearch.php'),
        page.waitForRequest(request => request.isNavigationRequest()),
        page.getByRole('button', {name:'Save',exact:true}).click(),
    ]);
    const saved = new URLSearchParams(post.postData()).get('url');
    assert.equal(new URL(saved, page.url()).searchParams.get('criteria[0][value]'), 'new');
    const restored = new URL(navigation.url()).searchParams;
    assert.equal(restored.get('criteria[0][field]'), '12');
    assert.equal(restored.get('criteria[0][value]'), 'notold');
    assert.equal(restored.get('reset'), 'reset');
});

test('Back defers card replacement until the single-ticket note dialog closes', async t => {
    const page = await historyPage(t);
    await page.evaluate(() => { output.innerHTML = template; });
    await page.addScriptTag({path:require.resolve('../public/js/workspace/quick-write.js')});
    await page.evaluate(async () => {
        window.fetch = async (_, {body}) => Response.json(body.has('revision') ? {noted:11} : {revision:'v1'});
        const element = (tag, className, text='') => Object.assign(document.createElement(tag), {className,textContent:text});
        const write = SuperpowersOverview.quickWrite({root:'', t:s=>s, element, button:(label,c)=>element('button',c,label)});
        await write({card:output.querySelector('.search-card'), action:'note', ids:[11],
            anchor:output.querySelector('.sp-list-button'), label:'Note'});
    });
    const dialog = page.locator('.sp-quick-dialog');
    await dialog.locator('textarea').fill('Draft');
    await page.goBack();
    assert.deepEqual(await page.evaluate(() => changes), [true]);
    assert.equal(await page.locator('.search-card').count(), 1);
    assert.equal(await dialog.locator('textarea').inputValue(), 'Draft');
    await dialog.getByText('Note', {exact:true}).and(dialog.locator('button')).click();
    await dialog.getByText('Close', {exact:true}).click();
    await page.waitForFunction(() => changes.length > 1);
    assert.deepEqual(await page.evaluate(() => changes), [true,false]);
});

test('closed quick filters discard delayed counts and retry only unfinished requests', async t => {
    const page = await newPage(t);
    page.setDefaultTimeout(2500);
    await openFilters(page, 'criteria[0][field]=12', {unread:87101});
    await page.evaluate(() => {
        window.bootstrap = {Dropdown:{}};
        window.requests = [];
        window.fetch = (url, options) => new Promise(resolve => requests.push({resolve, signal:options?.signal}));
    });
    await loadWorkspace(page, 'overview');
    const menu = page.locator('.sp-quick-filters');
    const result = await menu.locator('.sp-list-button').evaluate(async button => {
        const show = () => button.dispatchEvent(new Event('shown.bs.dropdown'));
        const hide = () => button.dispatchEvent(new Event('hidden.bs.dropdown'));
        const respond = async (index, count) => {
            requests[index]?.resolve({ok:true, json:async () => ({unread:count})});
            await new Promise(resolve => setTimeout(resolve, 0));
        };
        show(); hide(); show();
        await respond(0, 77);
        show();
        await respond(1, 0);
        hide(); show();
        return [requests.length, requests[0].signal?.aborted];
    });
    assert.deepEqual(result, [2, true]);
    assert.deepEqual(await menu.locator('span.ms-auto').allTextContents(), ['0']);
});
