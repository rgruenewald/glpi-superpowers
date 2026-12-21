const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

test('changing sender refreshes a restored mailbox warning without losing recipients', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.setContent(`
        <form data-validate-url="/validate">
            <select name="sender_entity"><option>1</option><option>2</option></select>
            <div data-recipient-control>
                <div class="superpowers-recipient-chips"></div>
                <input class="superpowers-recipient-input">
                <input type="hidden" name="recipients_to" value="collector@example.test, invalid">
            </div>
            <input type="hidden" name="mailbox_evidence">
            <div class="superpowers-mailbox"><input type="checkbox" name="mailbox_override" checked></div>
            <button type="submit">Send</button>
        </form>`);
    await page.addScriptTag({path: 'plugins/superpowers/public/js/compose-recipients.js'});
    await page.evaluate(() => {
        const form = document.querySelector('form');
        form.superpowersMailboxMatches = ['collector@example.test'];
        window.XMLHttpRequest = class {
            open() {}
            setRequestHeader() {}
            send(data) {
                this.status = 200;
                this.responseText = JSON.stringify({
                    mailbox_matches: [data.get('recipients_to')],
                    mailbox_evidence: 'entity-' + data.get('sender_entity'),
                });
                this.onload();
            }
        };
        window.superpowersRecipients({
            getAjaxCsrf: () => '', setAjaxCsrf: () => {},
            queueAjax: (form, send) => new Promise(send),
            appendRecipientContext: (form, data) => data.append('sender_entity', form.elements.sender_entity.value),
        }).mount(form);
    });
    const proof = entity => page.waitForFunction(id =>
        document.querySelector('[name=mailbox_evidence]').value === 'entity-' + id, entity, {timeout: 2000});
    await proof(1);
    const override = page.locator('[name=mailbox_override]');
    assert.equal(await override.isChecked(), true);
    await page.selectOption('select', '2');
    assert.equal(await override.isChecked(), false);
    assert.equal(await page.locator('[type=submit]').isDisabled(), true);
    await proof(2);
    assert.equal(await page.locator('.superpowers-recipient-input').inputValue(), 'invalid');
    await override.check();
    assert.equal(await page.locator('[type=submit]').isEnabled(), true);
});
