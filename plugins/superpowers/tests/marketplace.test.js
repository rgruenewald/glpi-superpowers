const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

test('installed Superpowers card fills only missing catalog links, including after a tab reload', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    const card = '<li class="plugin" data-key="superpowers"><div class="footer"><span class="links"></span></div></li>';
    await page.setContent('<main id="page"><div class="marketplace discover">' + card + '</div>' +
        '<div class="marketplace installed">' + card + card.replace('superpowers', 'other') + '</div></main>');
    await page.evaluate(() => { document.documentElement.lang = 'de-DE'; });
    await page.addScriptTag({path: require.resolve('../public/js/locales/de.js')});
    await page.addScriptTag({path: require.resolve('../public/js/marketplace.js')});
    const repo = 'https://github.com/rgruenewald/glpi-superpowers';
    const links = page.locator('.links a');
    assert.deepEqual(await links.evaluateAll(nodes => nodes.map(a => a.href)), [repo, repo + '/issues', repo + '/wiki']);
    assert.deepEqual(await links.evaluateAll(nodes => nodes.map(a => a.title)), ['Projektseite', 'Issue Tracker', 'Dokumentation']);
    await page.locator('.installed').evaluate((el, html) => {
        el.innerHTML = html.replace('</span>', '<a href="/native"><i class="ti ti-bug"></i></a></span>');
    }, card);
    assert.equal(await links.count(), 3);
    assert.equal(await page.locator('a[href="/native"] .ti-bug').count(), 1);
    assert.equal(await page.locator('a[target="_blank"][rel~=noopener][aria-label]').count(), 2);
});
