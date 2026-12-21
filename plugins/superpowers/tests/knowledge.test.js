const assert = require('node:assert/strict');
const test = require('node:test');
const { chromium } = require('playwright');

test('Knowledge Base hides the native title only for a leading H1 in read mode', async (t) => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.setContent(`
        <article data-glpi-knowbase-article-content>
            <div><h1 data-glpi-kb-subject>Article title</h1></div>
            <div data-glpi-kb-content></div>
        </article>
    `);
    await page.addStyleTag({ path: 'plugins/superpowers/public/css/knowledge.css' });
    const title = page.locator('[data-glpi-kb-subject]');
    const content = page.locator('[data-glpi-kb-content]');
    for (const [html, visible] of [
        ['<p>Introduction</p>', true],
        ['<h1>Article title</h1><p>Introduction</p>', false],
        ['<p>Introduction</p><h1>Later section</h1>', true],
        ['<blockquote><h1>Quoted heading</h1></blockquote>', true],
    ]) {
        await content.evaluate((element, value) => { element.innerHTML = value; }, html);
        assert.equal(await title.isVisible(), visible, html);
    }
    await content.evaluate((element) => {
        element.innerHTML = '<h1>Article title</h1>';
        element.contentEditable = 'true';
    });
    assert.equal(await title.isVisible(), true, 'editing');
});
