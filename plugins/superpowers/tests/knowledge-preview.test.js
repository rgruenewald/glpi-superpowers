const assert = require('node:assert/strict');
const test = require('node:test');
const { chromium } = require('playwright');

test('knowledge preview separates all heading levels when switching between identically titled articles', async (t) => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.setContent(`
        <div class="sp-work"><div id="superpowers-dock"></div></div>
        <div id="modal_search_knowbaseitem"><div class="search-card"><div class="list-group">
            <button class="list-group-item" data-knowbaseitem-id="1"><span class="fs-2">Guide</span></button>
            <button class="list-group-item" data-knowbaseitem-id="2"><span class="fs-2">Guide</span></button>
        </div></div></div>
    `);
    await page.addStyleTag({ path: 'plugins/superpowers/public/css/details.css' });
    await page.addScriptTag({ path: 'plugins/superpowers/public/js/workspace/compose.js' });
    await page.evaluate(() => {
        window.fetch = async url => new Response({
            '/Knowbase/KnowbaseItem/1/Content': '<h1>Guide</h1><h2>Setup</h2><h3>Steps</h3><p>First</p>',
            '/Knowbase/KnowbaseItem/2/Content': '<h4>Setup</h4><h5>Steps</h5><h6>Note</h6><p>Second</p>',
        }[url]);
        window.SuperpowersDetails.compose({
            context: () => ({ root: '' }),
            element: (tag, className, textContent) => Object.assign(document.createElement(tag), { className, textContent }),
            t: en => en,
        }).knowledgePreview();
    });
    const preview = page.locator('.sp-kb-preview > div');
    await page.locator('[data-knowbaseitem-id="1"]').focus();
    await preview.filter({ hasText: 'First' }).waitFor({ timeout: 5000 });
    assert.equal(await preview.innerText(), 'Guide\nSetup\nSteps\nFirst');
    await page.locator('[data-knowbaseitem-id="2"]').focus();
    await preview.filter({ hasText: 'Second' }).waitFor({ timeout: 5000 });
    assert.equal(await preview.innerText(), 'Setup\nSteps\nNote\nSecond');
});
