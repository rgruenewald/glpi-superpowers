const assert = require('node:assert/strict');
const test = require('node:test');
const { chromium } = require('playwright');

const labels = { search: 'Search', activity: 'Activity', publishing: 'Access', management: 'Management', favorite: 'Favorite article',
    allArticles: 'All articles', actionGroup: 'Actions', visibility: 'Visibility', filter: 'Filters', kind: 'Article type', internal: 'Internal', faq: 'FAQ', all: 'All',
    onlyFavorites: 'Favorites only', children: 'Include children', reset: 'Reset filters', manage: 'Manage articles',
    findEntity: 'Find entity', noResults: 'No results', entity: 'Entity filter', anyEntity: 'Any', remove: 'Remove', actions: 'Options', help: 'Help', preview: 'Preview', open: 'Open', close: 'Close', back: 'Back', empty: 'Nothing',
    zoom: 'Zoom', favorites: 'Favorites', recent: 'Recent', browse: 'Browse', tree: 'Tree', results: 'Results' };
const row = (id, name, extra = '') => '<li data-glpi-kb-article-id="' + id + '" ' + extra + '>'
    + '<a href="/article?id=' + id + '"><span data-glpi-kb-article-title>' + name + '</span>'
    + '<span data-glpi-kb-search-result-excerpt>Excerpt ' + id + '</span></a></li>';

test('Reader uses permitted GLPI rows, restores a search and leaves rich text untouched', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(3000);
    let options, toolbar = false;
    await page.route('https://kb.test/**', route => {
        const url = new URL(route.request().url());
        if (url.pathname === '/plugins/superpowers/ajax/knowledge_filters.php') {
            return route.fulfill({ json: { types: true, entities: [
                { id: '0', name: 'Root', parent: null }, { id: '1', name: 'Branch', parent: '0' },
            ], articles: url.searchParams.has('choices') ? undefined : { 2: { type: 'internal', entity: '0' }, 3: { type: 'faq', entity: '1' } } } });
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

    toolbar = true;
    options = { search: false, favorites: false, recent: false, browse: false, tree: false, files: false, zoom: false };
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

    options = { recent: false, remember: false, browse: true };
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
