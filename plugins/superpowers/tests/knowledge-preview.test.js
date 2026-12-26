const assert = require('node:assert/strict');
const test = require('node:test');
const { chromium } = require('playwright');

test('knowledge picker never copies a login page after a redirect or an article during dismissal', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    const server = require('node:http').createServer((req, res) => {
        if (req.url === '/Knowbase/KnowbaseItem/2/Content') {
            res.writeHead(302, { Location: '/login' });
            return res.end();
        }
        res.setHeader('Content-Type', 'text/html');
        res.end(req.url === '/login' ? 'Login' : 'Article');
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.addScriptTag({ path: 'plugins/superpowers/public/js/ticketmailer/knowledge.js' });
    const result = await page.evaluate(async () => {
        window.CFG_GLPI = { root_doc: '' };
        const copies = [];
        let hidden = 0;
        window.bootstrap = { Modal: { getOrCreateInstance: () => ({ hide() { hidden++; } }) } };
        navigator.clipboard.write = async ([item]) => copies.push(await (await item.getType('text/plain')).text());
        const picker = window.superpowersKnowledge();
        const modal = document.createElement('div');
        await picker.selectKnowledgeArticle(modal, '1');
        const redirected = await picker.selectKnowledgeArticle(modal, '2').catch(() => false);
        picker.bindKnowledgeModal(modal);
        const selectWhileClosing = async cancel => {
            let respond, signal;
            window.fetch = (_, options) => new Promise(resolve => {
                signal = options.signal;
                respond = resolve;
            });
            const selection = picker.selectKnowledgeArticle(modal, '3');
            if (cancel) modal.addEventListener('hide.bs.modal', event => event.preventDefault(), { once: true });
            modal.dispatchEvent(new Event('hide.bs.modal', { cancelable: true }));
            respond(new Response(cancel ? 'Still open' : 'Dismissed'));
            return [await selection, signal?.aborted];
        };
        const retained = await selectWhileClosing(true);
        const dismissed = await selectWhileClosing(false);
        return { copies, hidden, redirected, retained, dismissed };
    });
    assert.deepEqual(result, { copies: ['Article', 'Still open'], hidden: 2, redirected: false, retained: [true, false], dismissed: [false, true] });
});

test('knowledge picker aborts an in-progress response body on dismissal', { timeout: 10000 }, async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    const server = require('node:http').createServer((req, res) => {
        if (req.url !== '/Knowbase/KnowbaseItem/1/Content') return res.end('Ready');
        res.setHeader('Content-Type', 'text/html');
        res.write('Partial article'); // Keep the body open until the browser cancels it.
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.addScriptTag({ path: 'plugins/superpowers/public/js/ticketmailer/knowledge.js' });
    const result = await page.evaluate(async () => {
        window.CFG_GLPI = { root_doc: '' };
        const picker = window.superpowersKnowledge();
        const modal = document.createElement('div');
        picker.bindKnowledgeModal(modal);
        const read = Response.prototype.text;
        let errorName;
        Response.prototype.text = function () {
            const body = read.call(this);
            modal.dispatchEvent(new Event('hide.bs.modal', { cancelable: true }));
            return body.catch(error => {
                errorName = error.name;
                throw error;
            });
        };
        const selected = await Promise.race([
            picker.selectKnowledgeArticle(modal, '1'),
            new Promise(resolve => setTimeout(() => resolve('still reading'), 3000)),
        ]);
        return { selected, errorName };
    });
    assert.deepEqual(result, { selected: false, errorName: 'AbortError' });
});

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
