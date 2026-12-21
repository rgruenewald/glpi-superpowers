const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

test('discard asks before losing an attachment still uploading in the hidden email panel', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.setContent(
        '<div class="superpowers-dock"><div data-superpowers-delivery data-discard-confirm="Discard?">' +
        '<div data-superpowers-panel="email" hidden><form class="superpowers-compose" data-upload-url="/upload">' +
        '<input name="tickets_id" value="1"><input class="superpowers-file" type="file"><ul data-uploads></ul>' +
        '</form></div><div data-superpowers-panel="internal_note"><form></form>' +
        '<button data-discard>Discard</button></div></div></div>'
    );
    for (const script of ['compose-attachments', 'compose-workspace']) {
        await page.addScriptTag({path: 'plugins/superpowers/public/js/' + script + '.js'});
    }
    await page.evaluate(() => {
        window.XMLHttpRequest = class {
            open() {}
            setRequestHeader() {}
            send() { window.upload = this; }
        };
        window.events = [];
        window.confirm = message => { events.push(message); return false; };
        document.addEventListener('superpowers:discard', () => events.push('discarded'));
        window.superpowersAttachments(document.querySelector('form'), () => '', () => {}, () => {});
        document.dispatchEvent(new CustomEvent('superpowers:compose-mounted'));
    });
    await page.locator('.superpowers-file').setInputFiles({name: 'sample.txt', mimeType: 'text/plain', buffer: Buffer.from('sample')});
    const discard = page.locator('[data-discard]');
    await discard.click();
    assert.deepEqual(await page.evaluate(() => window.events), ['Discard?']);
    await page.evaluate(() => {
        upload.status = 200;
        upload.responseText = JSON.stringify({stored: 'sample', filename: 'sample.txt', size: 6});
        upload.onload();
    });
    await discard.click();
    assert.deepEqual(await page.evaluate(() => window.events), ['Discard?', 'Discard?']);
    await page.locator('[data-uploads] button').evaluate(button => button.click());
    await discard.click();
    assert.deepEqual(await page.evaluate(() => window.events), ['Discard?', 'Discard?', 'discarded']);
});
