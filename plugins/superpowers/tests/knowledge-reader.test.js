const assert = require('node:assert/strict');
const test = require('node:test');
const { chromium } = require('playwright');

const labels = { help: 'Help', preview: 'Preview', open: 'Open', close: 'Close', back: 'Back', empty: 'Nothing',
    zoom: 'Zoom', favorites: 'Favorites', recent: 'Recent', browse: 'Browse', tree: 'Tree', results: 'Results' };
const row = (id, name, extra = '') => '<li data-glpi-kb-article-id="' + id + '" ' + extra + '>'
    + '<a href="/article?id=' + id + '"><span data-glpi-kb-article-title>' + name + '</span>'
    + '<span data-glpi-kb-search-result-excerpt>Excerpt ' + id + '</span></a></li>';

test('Reader uses permitted GLPI rows, restores a search and leaves rich text untouched', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(3000);
    await page.route('https://kb.test/**', route => {
        const url = new URL(route.request().url());
        if (url.pathname === '/Knowbase/Aside/Search') {
            return route.fulfill({ body: url.searchParams.get('contains') === 'print'
                ? row(2, 'Printer') + row(3, 'Queue') : '' });
        }
        return route.fulfill({ contentType: 'text/html', body:
            '<meta name="superpowers-knowledge" content=\'' + JSON.stringify({ labels, scope: 'a' }) + '\'>'
            + '<div data-glpi-knowbase-article data-glpi-kb-item-id="' + url.searchParams.get('id') + '">'
            + '<article data-glpi-knowbase-article-content><div data-glpi-kb-content>Custom home<img alt="Sample"></div></article></div>'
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
    assert.equal(await page.getByText('Favorites').count(), 0);
    await page.locator('[data-glpi-kb-favorite-current]').evaluate(el => el.dataset.glpiKbFavoriteCurrent = 'active');
    await page.getByText('Favorites').waitFor();
    const input = page.locator('.sp-kb input');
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
});
