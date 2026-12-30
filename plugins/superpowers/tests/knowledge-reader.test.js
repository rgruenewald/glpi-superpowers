const assert = require('node:assert/strict');
const test = require('node:test');
const newPage = require('./browser-page.cjs')();

const labels = { error: 'Search failed', more: 'More results', search: 'Search', activity: 'Activity', publishing: 'Access', management: 'Management', favorite: 'Favorite article',
    allArticles: 'All articles', actionGroup: 'Actions', visibility: 'Visibility', filter: 'Filters', filterError: 'Filter error', kind: 'Article type', internal: 'Internal', faq: 'FAQ', all: 'All',
    onlyFavorites: 'Favorites only', children: 'Include children', reset: 'Reset filters', manage: 'Manage articles',
    findEntity: 'Find entity', noResults: 'No results', entity: 'Entity filter', anyEntity: 'Any', remove: 'Remove', actions: 'Options', help: 'Help', preview: 'Preview', open: 'Open', close: 'Close', back: 'Back', empty: 'Nothing',
    zoom: 'Zoom', favorites: 'Favorites', recent: 'Recent', browse: 'Browse', tree: 'Tree', results: 'Results' };
const row = (id, name, extra = '') => '<li data-glpi-kb-article-id="' + id + '" ' + extra + '>'
    + '<a href="/article?id=' + id + '"><span data-glpi-kb-article-title>' + name + '</span>'
    + '<span data-glpi-kb-search-result-excerpt>Excerpt ' + id + '</span></a></li>';

async function reader(t, fixture, onFilter) {
    const page = await newPage(t);
    page.setDefaultTimeout(3000);

    await page.route('https://kb.test/**', async route => {
        const { options, toolbar } = fixture;
        const url = new URL(route.request().url());
        if (url.pathname === '/plugins/superpowers/ajax/knowledge_filters.php') {
            if (await onFilter?.(url.search) === false) return route.fulfill({ status: 503 });
            const articles = { 2: { type: 'internal', entity: '0' }, 3: { type: 'faq', entity: '1' } };
            if (url.search === '?index=1') return route.fulfill({ json: { articles } });
            return route.fulfill({ json: { types: true, entities: fixture.entities ?? [
                { id: '0', name: 'Root', parent: null }, { id: '1', name: 'Branch', parent: '0' },
            ], articles: url.searchParams.has('choices') ? undefined : articles } });
        }
        if (url.pathname === '/Knowbase/Aside/Search') {
            return route.fulfill({ body: url.searchParams.get('contains') === 'print'
                ? row(2, 'Printer') + row(3, 'Queue') : '' });
        }
        return route.fulfill({ contentType: 'text/html', body:
            '<meta name="superpowers-knowledge" content=\'' + JSON.stringify({ labels, scope: 'a', options }) + '\'>'
            + (toolbar ? '<div id="navigationheader"><div class="pagination-left"><a href="/front/knowbaseitem.php">List</a><a href="?id=1">First</a><a href="?id=2">Previous</a></div>'
                + '<div class="main-header"><div class="sp-article-links"><a href="/front/knowbaseitem.php?list=1"><span>All articles</span></a></div><span class="entity-name">Entity</span>'
                + '<div class="btn-group"><button id="single-action">Actions</button><div id="single-ma-action-menu">'
                + '<a data-action="transfer">Transfer</a><a data-action="clone">Clone</a></div></div></div></div>'
                + '<div data-glpi-kb-aside-header><button data-glpi-kb-aside-collapse></button><button data-glpi-kb-aside-expand></button><div class="input-icon"><input data-glpi-kb-aside-search-input></div></div>' : '')
            + '<div data-glpi-knowbase-article data-glpi-kb-item-id="' + url.searchParams.get('id') + '">'
            + '<article data-glpi-knowbase-article-content>'
            + '<div><h1 data-glpi-kb-subject>Title</h1><div><div><button data-glpi-kb-dots>More</button><ul class="dropdown-menu">'
            + '<li><button data-glpi-kb-action="DELETE_ARTICLE">Delete</button></li>'
            + '<li><button data-glpi-kb-action="LOAD_SIDE_PANEL">History</button></li>'
            + '<li><button data-glpi-kb-action="OPEN_MODAL">Permissions</button></li>'
            + '<li><button data-glpi-kb-action="TOGGLE_FAVORITE"><i></i><span><input type="checkbox"></span></button></li>'
            + '<li><button data-glpi-kb-action="LOAD_SIDE_PANEL">Comments</button></li></ul></div></div></div>'
            + '<div data-glpi-kb-content>Custom home<img alt="Sample"></div></article></div>'
            + '<div data-glpi-kb-aside-favorites>' + row(1, 'Home', 'data-glpi-kb-favorite-current="pending"') + '</div>'
            + '<div data-glpi-kb-aside-tree data-glpi-kb-root-id="1"><ul class="kb-tree">' + row(3, 'Queue') + '</ul></div>' });
    });
    async function init() {
        await page.evaluate(() => { window.CFG_GLPI = { root_doc: '' }; });
        await page.addStyleTag({ path: 'plugins/superpowers/public/css/knowledge.css' });
        await page.addScriptTag({ path: 'plugins/superpowers/public/js/knowledge.js' });
    }
    await page.goto('https://kb.test/article?id=1');
    return { page, init };
}

test('Reader sorts entities in the supplied locale without a browser dictionary', async t => {
    const { page, init } = await reader(t, { entities: [
        { id: '0', name: 'Ñandú', parent: null }, { id: '1', name: 'Nube', parent: '0' },
    ] });
    await page.evaluate(() => {
        document.querySelector('meta[name="superpowers-knowledge"]').dataset.locale = 'es-ES';
        sessionStorage.setItem('sp-kb:/article:a:filters', JSON.stringify({ entity: '0' }));
    });
    await init();
    await page.getByRole('button', { name: 'Entity filter: Ñandú' }).click();
    assert.deepEqual(await page.locator('.sp-kb-choices button').allTextContents(), ['Any', 'Nube', 'Ñandú']);
});

test('Stored entity applies before the picker builds its choices once on first open', async t => {
    const requests = [];
    const { page, init } = await reader(t, {}, query => requests.push(query));
    await page.evaluate(() => sessionStorage.setItem('sp-kb:/article:a:filters', JSON.stringify({ entity: '0', children: false })));
    await init();
    const trigger = page.getByRole('button', { name: 'Entity filter: Root' });
    const rows = page.locator('.sp-kb-choices button');
    const find = page.getByLabel('Find entity');
    const queue = page.locator('[data-glpi-kb-aside-tree] a');
    await trigger.waitFor();
    await page.getByRole('button', { name: 'Remove: Root' }).waitFor();
    assert.equal(await queue.isVisible(), false);
    assert.equal(await rows.count(), 0);
    await trigger.press('Enter');
    assert.equal(await find.evaluate(el => el === document.activeElement), true);
    assert.deepEqual(await rows.evaluateAll(items => items.map(el => [el.title, el.getAttribute('aria-pressed'), el.style.paddingInlineStart])), [
        ['Any', 'false', '0.5rem'], ['Branch', 'false', '1.6rem'], ['Root', 'true', '0.5rem'],
    ]);
    const first = await rows.first().elementHandle();
    await find.fill('branch');
    assert.deepEqual(await rows.filter({ visible: true }).allTextContents(), ['Branch']);
    await page.keyboard.press('Escape');
    await find.waitFor({ state: 'hidden' });
    await trigger.press('Enter');
    assert.equal(await find.inputValue(), '');
    assert.equal(await rows.filter({ visible: true }).count(), 3);
    assert.equal(await rows.first().evaluate((el, previous) => el === previous, first), true);
    await find.fill('branch');
    await find.press('Enter');
    await page.getByRole('button', { name: 'Entity filter: Branch' }).waitFor();
    assert.equal(await queue.isVisible(), true);
    assert.equal(await rows.nth(1).getAttribute('aria-pressed'), 'true');
    assert.deepEqual(requests, ['']);
});

async function restoredReader(t) {
    const filters = Promise.withResolvers();
    const { page, init } = await reader(t, {}, () => filters.promise);
    await page.evaluate(() => {
        const key = 'sp-kb:/article:a';
        history.replaceState({ spKnowledge: { key, query: 'print' } }, '');
        sessionStorage.setItem(key + ':filters', JSON.stringify({ type: 'faq' }));
        // Record even requests aborted before they reach the network.
        const fetch = window.fetch;
        window.searches = [];
        window.fetch = (url, options) => {
            const { pathname, searchParams } = new URL(url, location.href);
            if (pathname !== '/Knowbase/Aside/Search') return fetch(url, options);
            return new Promise(resolve => window.searches.push({
                query: searchParams.get('contains'), offset: searchParams.get('offset'), signal: options.signal, resolve,
            }));
        };
    });
    await init();
    const queries = () => page.evaluate(() => window.searches.map(request => request.query));
    assert.deepEqual(await queries(), ['print']);
    const hits = page.locator('.sp-kb-hit');
    async function reply(index, status = 200, next = false, rows = row(2, 'Printer') + row(3, 'Queue')) {
        const body = rows
            + (next ? '<div data-glpi-kb-aside-search-next-offset="2"></div>' : '');
        await page.evaluate(({ index, body, status }) => {
            window.searches[index].resolve(new Response(body, { status }));
        }, { index, body, status });
    }
    async function applyFilters(ok = true) {
        filters.resolve(ok);
        await page.getByRole('button', { name: ok ? 'Reset filters' : 'Filter error', exact: true }).waitFor();
    }
    return { page, queries, reply, applyFilters, hits, input: page.locator('.sp-kb-search') };
}

test('Stored filters arriving first narrow the original history search without restarting it', async t => {
    const { queries, reply, applyFilters, hits } = await restoredReader(t);
    await applyFilters();
    assert.deepEqual(await queries(), ['print']);
    await reply(0);
    await hits.first().waitFor();
    assert.deepEqual(await hits.allTextContents(), ['Queue']);
});

for (const status of [200, 503]) {
    test('Stored filters restart an already finished history search: ' + status, async t => {
        const { page, queries, reply, applyFilters, hits } = await restoredReader(t);
        await reply(0, status);
        if (status === 200) await hits.nth(1).waitFor();
        else await page.getByText('Search failed').waitFor();
        await applyFilters();
        assert.deepEqual(await queries(), ['print', 'print']);
        await reply(1);
        await hits.first().waitFor();
        assert.deepEqual(await hits.allTextContents(), ['Queue']);
    });
}

test('Enter keeps the same trimmed history search and focuses its first hit', async t => {
    const { page, input, queries, reply, hits, applyFilters } = await restoredReader(t);
    await input.evaluate(field => { field.value = ' print '; });
    await input.press('Enter');
    await applyFilters();
    assert.deepEqual(await queries(), ['print']);
    assert.equal(await page.evaluate(() => window.searches[0].signal.aborted), false);
    await reply(0);
    await hits.first().waitFor();
    await input.press('Enter');
    assert.equal(await hits.first().evaluate(hit => hit === document.activeElement), true);
    assert.deepEqual(await queries(), ['print']);
});

test('Enter starts before debounce despite an aborted identical search, then only the button retries', async t => {
    const { page, input, queries, applyFilters } = await restoredReader(t);
    await applyFilters();
    await input.evaluate(field => {
        field.dispatchEvent(new Event('input'));
        field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    assert.deepEqual(await queries(), ['print', 'print']);
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    assert.deepEqual(await page.evaluate(() => window.searches.map(r => r.signal.aborted)), [true, true, false]);
});

test('Enter retries after failure, empty results and a changed field without input event', async t => {
    const { page, input, queries, applyFilters, reply } = await restoredReader(t);
    await applyFilters();
    await reply(0, 503);
    await page.getByText('Search failed').waitFor();
    await input.press('Enter');
    await reply(1, 200, false, '');
    await page.getByText('Nothing', { exact: true }).waitFor();
    await input.press('Enter');
    await input.evaluate(field => { field.value = 'other'; });
    await input.press('Enter');
    assert.deepEqual(await queries(), ['print', 'print', 'print', 'other']);
});

test('Enter restarts page one during automatic pagination without visible hits', async t => {
    const { page, input, applyFilters, reply, hits } = await restoredReader(t);
    await applyFilters();
    await reply(0, 200, true, row(2, 'Printer'));
    await page.waitForFunction(() => window.searches.length === 2);
    assert.equal(await hits.count(), 0);
    await input.press('Enter');
    assert.deepEqual(await page.evaluate(() => window.searches.map(r => r.offset)), [null, '2', null]);
    assert.equal(await page.evaluate(() => window.searches[1].signal.aborted), true);
    await reply(2);
    await hits.first().waitFor();
    assert.deepEqual(await hits.allTextContents(), ['Queue']);
});

test('Changing the query replaces the history request and Escape cancels the replacement', async t => {
    const { page, input, queries, applyFilters, reply, hits } = await restoredReader(t);
    await input.evaluate(field => {
        field.value = 'other';
        field.dispatchEvent(new Event('input'));
        field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    await applyFilters();
    assert.deepEqual(await queries(), ['print', 'other', 'other']);
    await input.press('Escape');
    assert.equal(await page.evaluate(() => window.searches.every(request => request.signal.aborted)), true);
    await reply(2);
    assert.equal(await hits.count(), 0);
});

test('Escape before filter restoration prevents another request', async t => {
    const { input, queries, applyFilters, reply, hits } = await restoredReader(t);
    await input.press('Escape');
    await applyFilters();
    await reply(0);
    assert.deepEqual(await queries(), ['print']);
    assert.equal(await hits.count(), 0);
});

test('Normal filter and tree changes restart even an unfinished history search', async t => {
    const { page, queries, applyFilters } = await restoredReader(t);
    await applyFilters();
    await page.locator('.sp-kb-filters').getByText('Internal', { exact: true }).click();
    await page.locator('.kb-tree').evaluate(tree => tree.append(document.createElement('li')));
    assert.deepEqual(await queries(), ['print', 'print', 'print']);
});

for (const choose of [false, true]) {
    test('Late restored result respects explicit selection: ' + choose, async t => {
        const { page, init } = await reader(t, {});
        await page.evaluate(([first, second]) => {
            sessionStorage.setItem('sp-kb:/article:a:return', JSON.stringify({ id: '3', query: 'print' }));
            const fetch = window.fetch;
            window.fetch = async (url, options) => {
                if (!url.includes('/Knowbase/Aside/Search')) return fetch(url, options);
                if (url.includes('offset=')) return new Promise(resolve => {
                    window.release = () => resolve(new Response(second));
                });
                return new Response(first + '<div data-glpi-kb-aside-search-next-offset="1"></div>');
            };
        }, [row(2, 'Printer'), row(3, 'Queue')]);
        await init();
        const input = page.locator('.sp-kb-search');
        await input.fill('print');
        await input.press('Enter');
        await page.getByText('More results').click();
        if (choose) await input.press('ArrowDown');
        await page.evaluate(() => window.release());
        await page.locator('.sp-kb-hit').nth(1).waitFor();
        const selected = page.locator('.sp-kb-hit[aria-pressed=true]');
        assert.equal(await selected.textContent(), choose ? 'Printer' : 'Queue');
        assert.equal(await selected.evaluate(el => getComputedStyle(el).fontWeight), '600');
        assert.equal(await page.locator('.sp-kb-preview a').getAttribute('href'), 'https://kb.test/article?id=' + (choose ? 2 : 3));
        if (choose) {
            assert.equal(await page.locator('.sp-kb-hit:focus').textContent(), 'Printer');
            await Promise.all([page.waitForURL('**/article?id=2'), page.keyboard.press('Enter')]);
        }
    });
}

test('Loaded branches and unrelated favorites retain the result, focus and pagination', async t => {
    const { page, queries, applyFilters, reply, hits } = await restoredReader(t);
    await applyFilters();
    await reply(0, 200, true);
    await page.getByText('More results').click();
    await hits.first().focus();
    await page.locator('.kb-tree').evaluate((tree, html) => tree.insertAdjacentHTML('beforeend', html),
        '<li><ul>' + row(2, 'Printer') + row(3, 'FAQ') + '</ul></li>');
    assert.equal(await page.locator('.kb-tree ul .sp-kb-excluded').count(), 1);
    await page.locator('[data-glpi-kb-aside-favorites]').evaluate((root, html) => root.insertAdjacentHTML('beforeend', html), row(2, 'Printer'));
    assert.deepEqual(await queries(), ['print', 'print']);
    await reply(1, 200, false, row(3, 'Next'));
    await hits.nth(1).waitFor();
    assert.equal(await page.locator('.sp-kb-hit:focus').textContent(), 'Queue');
    await page.locator('.kb-tree').evaluate((tree, html) => tree.insertAdjacentHTML('beforeend', html), row(2, 'Printer'));
    assert.deepEqual(await queries(), ['print', 'print']);
    assert.deepEqual(await hits.allTextContents(), ['Queue', 'Next']);
    await page.keyboard.press('Escape');
    await page.locator('.sp-kb-shortcuts').getByText('FAQ', { exact: true }).waitFor();
});

test('Favorites filter restarts only for a changed membership', async t => {
    const { page, queries, applyFilters, reply, hits } = await restoredReader(t);
    await applyFilters();
    await page.getByRole('button', { name: 'Favorites only', exact: true }).click();
    await reply(1);
    await page.getByText('Nothing', { exact: true }).waitFor();
    const favorites = page.locator('[data-glpi-kb-aside-favorites]');
    await favorites.evaluate((root, html) => root.insertAdjacentHTML('beforeend', html), row(3, 'Queue'));
    await reply(2);
    await hits.first().focus();
    await favorites.evaluate(root => root.append(root.lastChild));
    assert.deepEqual(await queries(), ['print', 'print', 'print']);
    assert.equal(await page.locator('.sp-kb-hit:focus').textContent(), 'Queue');
    await favorites.evaluate(root => root.lastChild.remove());
    assert.deepEqual(await queries(), ['print', 'print', 'print', 'print']);
    await reply(3);
    await page.getByText('Nothing', { exact: true }).waitFor();
});

test('A filter failure leaves the history search usable', async t => {
    const { queries, applyFilters, reply, hits } = await restoredReader(t);
    await applyFilters(false);
    assert.deepEqual(await queries(), ['print']);
    await reply(0);
    await hits.nth(1).waitFor();
    assert.deepEqual(await hits.allTextContents(), ['Printer', 'Queue']);
});

test('Stored filters replace an in-flight next page with a fresh first page', async t => {
    const { page, applyFilters, reply, hits } = await restoredReader(t);
    await reply(0, 200, true);
    await page.getByText('More results').click();
    await applyFilters();
    assert.deepEqual(await page.evaluate(() => window.searches.map(request => request.offset)), [null, '2', null]);
    assert.equal(await page.evaluate(() => window.searches[1].signal.aborted), true);
    await reply(2);
    await hits.first().waitFor();
    assert.deepEqual(await hits.allTextContents(), ['Queue']);
});

test('Reader uses permitted GLPI rows, restores a search and leaves rich text untouched', async t => {
    const fixture = {};
    const { page, init } = await reader(t, fixture);
    await init();
    assert.equal(await page.getByText('Custom home').isVisible(), true);
    assert.deepEqual(await page.locator('.sp-kb-commands li').allTextContents(),
        ['Activity', 'Comments', 'History', 'Access', 'Permissions', 'Management', 'Delete']);
    const pin = page.getByRole('button', { name: 'Favorite article' });
    assert.equal(await pin.getAttribute('aria-pressed'), 'false');
    await pin.locator('input').evaluate(box => { box.checked = true; });
    assert.equal(await page.getByRole('heading', { name: 'Favorites' }).count(), 0);
    await page.locator('[data-glpi-kb-favorite-current]').evaluate(el => el.dataset.glpiKbFavoriteCurrent = 'active');
    await page.getByRole('heading', { name: 'Favorites' }).waitFor();
    assert.equal(await pin.getAttribute('aria-pressed'), 'true');
    const input = page.locator('.sp-kb-search');
    await input.fill('print');
    await page.locator('.sp-kb-hit').first().waitFor();
    await input.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    assert.match(await page.locator('.sp-kb-preview').innerText(), /Excerpt 3/);
    await Promise.all([page.waitForURL('**/article?id=3'), page.keyboard.press('Enter')]);
    await init();
    await page.getByText('Back').click();
    assert.equal(await input.inputValue(), 'print');
    await page.locator('.sp-kb-preview').getByText('Queue').waitFor();
    await input.fill('no match');
    await page.getByText('Nothing').waitFor();
    assert.equal(await page.locator('.sp-kb-preview a').count(), 0);
    await input.press('Escape');
    const body = page.locator('[data-glpi-kb-content]');
    const before = await body.innerHTML();
    await page.locator('.sp-kb-zoom').click();
    assert.equal(await page.getByRole('dialog').isVisible(), true);
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    assert.equal(await body.innerHTML(), before);
    await body.evaluate(el => el.contentEditable = 'true');
    await page.locator('.sp-kb').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('.sp-kb-zoom').isVisible(), false);

    fixture.toolbar = true;
    fixture.options = { search: false, favorites: false, recent: false, browse: false, tree: false, files: false, zoom: false };
    await page.goto('https://kb.test/article?id=1');
    await init();
    assert.equal(await page.locator('.sp-kb').isVisible(), false);
    assert.equal(await page.locator('.sp-kb-search, .sp-kb-zoom').count(), 0);
    assert.equal(await page.locator('.sp-kb-all').isVisible(), true);
    assert.equal(await page.locator('.pagination-left').isVisible(), false);
    await page.reload();
    await page.evaluate(() => {
        document.querySelector('.sp-article-links').remove();
        document.body.insertAdjacentHTML('afterbegin', '<div class="page"><div class="secondary-bar"><div class="container-fluid">'
            + '<ul class="navbar-nav"><li><a href="/front/knowbaseitem.php?list=1">List</a></li></ul></div></div></div>');
    });
    await init();
    await page.locator('.sp-kb-actions').click();
    assert.equal(await page.getByRole('link', { name: 'Manage articles' }).getAttribute('href'), '/front/knowbaseitem.php?list=1');
    await page.keyboard.press('Escape');
    const sidebar = page.locator('[data-glpi-kb-aside-search-input]');
    assert.equal(await sidebar.isVisible(), true);
    await page.locator('[data-glpi-kb-content] img').evaluate(img => img.click());
    assert.equal(await page.getByRole('dialog').count(), 0);
    assert.equal(await page.evaluate(() => Object.keys(sessionStorage).some(k => k.startsWith('sp-kb:'))), false);
    assert.equal(await page.getByText('Custom home').isVisible(), true);

    fixture.options = { recent: false, remember: false, browse: true };
    await page.reload();
    await init();
    await page.locator('.sp-kb-shortcuts').getByText('Queue').waitFor();
    assert.equal(await sidebar.isVisible(), false);
    assert.equal(await page.locator('#navigationheader input[type=search]').isVisible(), true);
    assert.equal(await page.getByText('Entity').isVisible(), false);
    await page.locator('.sp-kb-actions').click();
    assert.equal(await page.getByText('Entity').isVisible(), true);
    assert.equal(await page.locator('#single-action').isVisible(), false);
    assert.deepEqual(await page.locator('#single-ma-action-menu a').allTextContents(), ['Clone', 'Manage articles', 'Transfer']);
    assert.deepEqual(await page.locator('#sp-kb-options .sp-kb-section').allTextContents(), ['Actions', 'Visibility']);
    assert.equal(await page.getByRole('link', { name: 'Manage articles' }).getAttribute('href'), '/front/knowbaseitem.php?list=1');
    await page.keyboard.press('Escape');
    await page.getByText('Entity').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('.sp-kb-actions').getAttribute('aria-expanded'), 'false');
    await input.fill('print');
    await page.locator('.sp-kb-preview a').waitFor();
    const filters = page.getByRole('group', { name: 'Filters', exact: true });
    assert.equal(await filters.isVisible(), true);
    assert.equal(await filters.locator('.sp-kb-entity ~ fieldset').isVisible(), true);
    assert.equal(await page.locator('.sp-kb-filters + .sp-kb-query + button[aria-pressed]').isVisible(), true);
    const request = page.waitForRequest(req => req.url().includes('/Knowbase/Aside/Search?contains=print'));
    await page.locator('.sp-kb-query').getByRole('button', { name: 'Search' }).click();
    await request;
    assert.equal(await page.locator('.sp-kb-bar > :first-child').textContent(), 'Tree');
    assert.equal(await page.locator('.sp-kb-tree + a').textContent(), 'All articles');
    assert.equal(await page.locator('.pagination-left a:visible').count(), 0);
    assert.equal(await page.locator('.sp-kb-all').isVisible(), true);
    await filters.getByText('FAQ', { exact: true }).click();
    await page.locator('.sp-kb-preview').getByText('Queue').waitFor();
    assert.equal(await page.locator('.sp-kb-hit').count(), 1);
    assert.equal(await page.locator('.sp-kb-chips button').count(), 0);
    assert.equal(await filters.getByRole('button', { name: 'Reset filters' }).isVisible(), true);
    const queue = page.locator('[data-glpi-kb-aside-tree] a');
    const picker = filters.locator('.sp-kb-entity');
    await picker.click();
    await filters.getByLabel('Find entity').fill('roo');
    assert.equal(await filters.getByRole('button', { name: 'Branch' }).isVisible(), false);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await filters.getByRole('button', { name: 'Entity filter: Root' }).waitFor();
    await picker.click();
    assert.equal(await queue.isVisible(), true);
    await filters.getByLabel('Include children').uncheck();
    assert.equal(await queue.isVisible(), false);
    await filters.getByLabel('Include children').check();
    await page.keyboard.press('Escape');
    const star = page.getByRole('button', { name: 'Favorites only', exact: true });
    await star.click();
    assert.equal(await star.getAttribute('aria-pressed'), 'true');
    assert.equal(await queue.isVisible(), false);
    await page.reload();
    await init();
    await page.locator('.sp-kb-chips button').nth(1).waitFor();
    assert.equal(await page.locator('.sp-kb-chips button').count(), 2);
    assert.equal(await filters.locator('#sp-kb-kind-faq').isChecked(), true);
    await page.getByRole('button', { name: 'Remove: Favorites only' }).click();
    assert.equal(await queue.isVisible(), true);
    await filters.getByRole('button', { name: 'Reset filters' }).click();
    assert.equal(await page.locator('.sp-kb-chips button').count(), 0);
    assert.equal(await star.getAttribute('aria-pressed'), 'false');
    await page.keyboard.press('Escape');
    await input.fill('print');
    await Promise.all([page.waitForURL('**/article?id=2'), page.locator('.sp-kb-preview a').click()]);
    await init();
    assert.equal(await page.getByText('Back').isVisible(), false);
    assert.equal(await page.evaluate(() => Object.keys(sessionStorage).some(k => k.startsWith('sp-kb:'))), false);
});

async function delayedIndex(t) {
    const index = Promise.withResolvers();
    const requests = [];
    const { page, init } = await reader(t, { toolbar: true }, search => {
        requests.push(search);
        if (search === '?index=1' && requests.length === 2) return index.promise;
    });
    await page.evaluate(() => {
        const fetch = window.fetch;
        window.starts = [];
        window.fetch = (url, options) => {
            // Count starts even if the request is aborted before routing.
            const { pathname, searchParams } = new URL(url, location.href);
            if (pathname === '/Knowbase/Aside/Search') window.starts.push(searchParams.get('contains'));
            return fetch(url, options);
        };
    });
    await init();
    const filters = page.locator('.sp-kb-filters');
    const faq = filters.getByText('FAQ', { exact: true });
    const star = page.getByRole('button', { name: 'Favorites only', exact: true });
    const input = page.locator('.sp-kb-search');
    const hits = page.locator('.sp-kb-hit');
    const starts = () => page.evaluate(() => window.starts);
    const saved = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('sp-kb:/article:a:filters')));
    await star.waitFor();
    await input.fill('print');
    await hits.nth(1).waitFor();
    assert.deepEqual(await starts(), ['print']);
    async function selectBoth() {
        await faq.click();
        await filters.locator('.sp-kb-entity').click();
        await filters.getByRole('button', { name: 'Root', exact: true }).click();
        assert.deepEqual(requests, ['?choices=1', '?index=1']);
    }
    return { page, input, hits, star, faq, starts, saved, requests, selectBoth, release: index.resolve };
}

test('Delayed index applies FAQ and Root together with one new search', async t => {
    const { selectBoth, release, page, hits, starts, saved } = await delayedIndex(t);
    await selectBoth();
    release(true);
    await page.getByText('Results: 1', { exact: true }).waitFor();
    assert.deepEqual(await starts(), ['print', 'print']);
    assert.deepEqual(await hits.allTextContents(), ['Queue']);
    assert.deepEqual(await saved(), { type: 'faq', entity: '0', children: true, favorite: false });
});

test('Delayed index failure retains the latest favorite selection and allows retry', async t => {
    const { selectBoth, release, page, star, starts, saved, requests, faq, hits } = await delayedIndex(t);
    await selectBoth();
    await star.click();
    release(false);
    await page.getByText('Filter error').waitFor();
    await page.getByText('Nothing', { exact: true }).waitFor();
    assert.deepEqual(await starts(), ['print', 'print']);
    assert.deepEqual(await saved(), { type: 'all', entity: '', children: true, favorite: true });
    await star.click();
    await hits.nth(1).waitFor();
    await faq.click();
    await page.getByText('Results: 1', { exact: true }).waitFor();
    assert.deepEqual(requests, ['?choices=1', '?index=1', '?index=1']);
    assert.deepEqual(await hits.allTextContents(), ['Queue']);
});

test('Delayed index honors a filter reset during loading', async t => {
    const { selectBoth, release, page, star, starts, saved, hits } = await delayedIndex(t);
    await star.click();
    await page.getByText('Nothing', { exact: true }).waitFor();
    await selectBoth();
    await page.getByRole('button', { name: 'Reset filters' }).click();
    await hits.nth(1).waitFor();
    assert.equal(await saved(), null);
    const before = (await starts()).length;
    release(true);
    await page.waitForFunction(count => window.starts.length > count, before);
    await hits.nth(1).waitFor();
    assert.equal((await starts()).length, before + 1);
    assert.equal(await saved(), null);
    assert.deepEqual(await hits.allTextContents(), ['Printer', 'Queue']);
});

for (const term of ['other', '']) {
    test('Delayed index respects a ' + (term ? 'changed' : 'cleared') + ' query', async t => {
        const { selectBoth, release, page, starts, input, hits } = await delayedIndex(t);
        await selectBoth();
        await input.fill(term);
        if (term) await page.getByText('Nothing', { exact: true }).waitFor();
        release(true);
        await page.getByRole('button', { name: 'Reset filters' }).waitFor();
        assert.deepEqual(await starts(), term ? ['print', term, term] : ['print']);
        assert.equal(await hits.count(), 0);
    });
}

test('Restored favorites defer the article index, share concurrent changes and retry failures', async t => {
    const requests = [];
    let nextIndex;
    const { page, init } = await reader(t, { toolbar: true }, search => {
        requests.push(search);
        if (search === '?index=1') return nextIndex;
    });
    const key = 'sp-kb:/article:a:filters';
    const saved = () => page.evaluate(key => JSON.parse(sessionStorage.getItem(key)), key);
    const star = page.getByRole('button', { name: 'Favorites only', exact: true });
    const chip = page.getByRole('button', { name: 'Remove: Favorites only' });
    const queue = page.locator('[data-glpi-kb-aside-tree] a');
    const filters = page.locator('.sp-kb-filters');
    const faq = filters.getByText('FAQ', { exact: true });
    const favorites = { type: 'all', entity: '', children: true, favorite: true };
    async function restore(state) {
        await page.evaluate(([key, state]) => sessionStorage.setItem(key, JSON.stringify(state)), [key, state]);
        requests.length = 0;
        await page.reload();
        await init();
        await chip.waitFor();
    }
    for (const extra of [{ type: 'faq' }, { entity: '0' }, { entity: '1', type: 'internal' }]) {
        const state = { ...favorites, ...extra };
        await restore(state);
        assert.deepEqual(requests, ['']);
        assert.deepEqual(await saved(), state);
    }
    await restore(favorites);
    assert.deepEqual(requests, ['?choices=1']);
    assert.equal(await queue.isVisible(), false);
    await star.click();
    assert.equal(await queue.isVisible(), true);
    assert.equal(await saved(), null);
    await star.click();
    assert.deepEqual(requests, ['?choices=1']);

    nextIndex = false;
    await faq.click();
    await page.getByText('Filter error').waitFor();
    assert.equal(await filters.locator('#sp-kb-kind-all').isChecked(), true);
    assert.equal(await star.getAttribute('aria-pressed'), 'true');
    assert.equal(await chip.isVisible(), true);
    assert.equal(await queue.isVisible(), false);
    assert.deepEqual(await saved(), favorites);
    assert.deepEqual(requests, ['?choices=1', '?index=1']);

    let release;
    nextIndex = new Promise(resolve => { release = resolve; });
    await faq.click();
    await filters.locator('.sp-kb-entity').click();
    await filters.getByRole('button', { name: 'Root', exact: true }).click();
    release(true);
    await page.getByText('Filter error').waitFor({ state: 'hidden' });
    assert.deepEqual(await saved(), { ...favorites, type: 'faq', entity: '0' });
    await chip.click();
    assert.equal(await queue.isVisible(), true);
    await filters.getByText('Internal', { exact: true }).click();
    assert.equal(await queue.isVisible(), false);
    assert.deepEqual(requests, ['?choices=1', '?index=1', '?index=1']);
});
