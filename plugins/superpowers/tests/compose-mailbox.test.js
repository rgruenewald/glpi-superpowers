const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');

test('committed recipients validate promptly and a superseded response only rotates CSRF', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 5000));
    await page.setContent('<form data-validate-url="/validate"><div data-recipient-control>' +
        '<div class="superpowers-recipient-chips"></div><input class="superpowers-recipient-input">' +
        '<input type="hidden" name="recipients_to"></div><input name="mailbox_evidence">' +
        '<button type="submit">Send</button></form>');
    await page.addScriptTag({path:'plugins/superpowers/public/js/compose-recipients.js'});
    await page.evaluate(() => {
        window.calls = [];
        let token = 'initial';
        window.XMLHttpRequest = class {
            open() {}
            setRequestHeader() {}
            send(data) {
                calls.push([data.get('_glpi_csrf_token'), data.get('recipients_to')]);
                window.respond = (csrf, matches) => {
                    this.status = 200;
                    this.responseText = JSON.stringify({csrf, mailbox_matches:matches, mailbox_evidence:csrf});
                    this.onload();
                };
            }
        };
        window.superpowersRecipients({
            getAjaxCsrf: () => token, setAjaxCsrf: (_, value) => { token = value; },
            appendRecipientContext: () => {},
            queueAjax: (form, send) => form.pending = (form.pending || Promise.resolve()).then(() => new Promise(send)),
        }).mount(document.querySelector('form'));
    });
    await page.clock.runFor(10);
    await page.evaluate(() => respond('one', []));
    const input = page.locator('.superpowers-recipient-input');
    await input.fill('box@example.test');
    await input.press('Enter');
    await page.clock.runFor(10);
    assert.equal(await page.evaluate(() => calls.length), 2);
    await page.evaluate(() => document.querySelector('.superpowers-recipient-remove').click());
    await page.clock.runFor(10);
    await page.evaluate(() => respond('two', ['box@example.test']));
    assert.equal(await page.locator('[name=mailbox_evidence]').inputValue(), 'one');
    assert.equal(await page.locator('[type=submit]').isEnabled(), true);
    assert.deepEqual(await page.evaluate(() => calls[2]), ['two', '']);
    await page.evaluate(() => respond('three', []));
    await input.blur();
    await page.clock.runFor(500);
    assert.equal(await page.evaluate(() => calls.length), 3);
    assert.equal(await page.locator('[name=mailbox_evidence]').inputValue(), 'three');

    // Cancelled submissions still need validation; native sends already validate server-side.
    await input.fill('next@example.test');
    await page.evaluate(() => {
        const form = document.querySelector('form');
        form.addEventListener('submit', event => event.preventDefault(), {once:true});
        form.dispatchEvent(new Event('submit', {cancelable:true}));
    });
    await page.clock.runFor(250);
    assert.deepEqual(await page.evaluate(() => calls[3]), ['three', 'next@example.test']);
    await input.fill('not-an-address');
    await input.blur();
    await page.evaluate(() => {
        respond('four', []);
        const form = document.querySelector('form');
        form.addEventListener('submit', () => { form.dataset.superpowersSending = 'true'; }, {once:true});
        form.dispatchEvent(new Event('submit', {cancelable:true}));
    });
    await page.clock.runFor(250);
    assert.equal(await page.evaluate(() => calls.length), 4);
    assert.equal(await page.locator('[name=recipients_to]').inputValue(), 'next@example.test, not-an-address');
});

test('Escape dismisses recipient suggestions before the dock handles Escape', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.setContent(
        '<form data-user-autocomplete-url="https://example.test/users"><div data-recipient-control>' +
        '<div class="superpowers-recipient-chips"></div><input class="superpowers-recipient-input">' +
        '<input type="hidden" name="recipients_to"></div></form>');
    await page.route('https://example.test/users', route => route.fulfill({
        headers: {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*'},
        json: {results: [{label: 'Alex', email: 'alex@example.test'}]},
    }));
    await page.addScriptTag({path: 'plugins/superpowers/public/js/compose-recipients.js'});
    await page.evaluate(() => {
        window.superpowersRecipients({
            getAjaxCsrf: () => '', appendRecipientContext: () => {},
            queueAjax: (form, send) => new Promise(send),
        }).mount(document.querySelector('form'));
        window.dockEscapes = 0;
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && !event.defaultPrevented) window.dockEscapes++;
        });
    });
    const input = page.locator('.superpowers-recipient-input');
    await input.fill('al');
    await page.getByRole('option').waitFor({timeout: 3000});
    await input.press('Escape');
    assert.equal(await input.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.evaluate(() => window.dockEscapes), 0);
    await input.press('Escape');
    assert.equal(await page.evaluate(() => window.dockEscapes), 1);
});

test('switching sender invalidates visible and pending directory results for each recipient field', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.clock.install();
    await page.clock.pauseAt(new Date(Date.now() + 5000));
    await page.setContent('<form data-user-autocomplete-url="/users">' +
        '<select name="sender_entity"><option>1</option><option>2</option></select>' +
        ['to', 'cc'].map(name => `<div data-recipient-control><div class="superpowers-recipient-chips"></div>
            <input class="superpowers-recipient-input" id="${name}"><input type="hidden" name="recipients_${name}"></div>`).join('') + '</form>');
    await page.addScriptTag({path: 'plugins/superpowers/public/js/compose-recipients.js'});
    await page.evaluate(() => {
        window.XMLHttpRequest = class {
            open() {}
            setRequestHeader() {}
            send(data) {
                this.status = 200;
                this.responseText = JSON.stringify({results: [{label: 'Alex', email: 'alex' + data.get('sender_entity') + '@example.test'}]});
                window.respond = () => this.onload();
            }
        };
        window.superpowersRecipients({
            getAjaxCsrf: () => '', queueAjax: (form, send) => new Promise(send),
            appendRecipientContext: (form, data) => data.append('sender_entity', form.elements.sender_entity.value),
        }).mount(document.querySelector('form'));
    });
    const to = page.locator('#to');
    await to.fill('al');
    await page.clock.runFor(160);
    await page.evaluate(() => window.respond());
    assert.match(await page.locator('.superpowers-recipient-suggestion').textContent(), /alex1@/);
    await to.press('Shift+Tab');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('select').inputValue(), '2');
    await page.clock.runFor(200);
    assert.equal(await to.getAttribute('aria-expanded'), 'false');
    const cc = page.locator('#cc');
    await cc.fill('al');
    await page.clock.runFor(160);
    await page.locator('select').selectOption('1');
    await cc.focus();
    await page.evaluate(() => window.respond());
    assert.equal(await cc.getAttribute('aria-expanded'), 'false');
});

test('returning to a recipient field cancels the previous delayed blur commit', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.clock.install();
    await page.setContent(
        '<form><div data-recipient-control><div class="superpowers-recipient-chips"></div>' +
        '<input class="superpowers-recipient-input"><input type="hidden" name="recipients_to">' +
        '</div><input name="subject"></form>');
    await page.addScriptTag({path: 'plugins/superpowers/public/js/compose-recipients.js'});
    await page.evaluate(() => {
        const form = document.querySelector('form');
        window.superpowersRecipients({}).mount(form);
        const input = form.querySelector('.superpowers-recipient-input');
        input.focus();
        form.elements.subject.focus();
        input.focus();
        input.value = 'alex@example.co';
        input.dispatchEvent(new Event('input', {bubbles: true}));
    });
    await page.clock.runFor(200);
    const input = page.locator('.superpowers-recipient-input');
    assert.equal(await input.inputValue(), 'alex@example.co');
    await input.press('m');
    await input.press('Tab');
    await page.clock.runFor(200);
    assert.equal(await page.locator('[name=recipients_to]').inputValue(), 'alex@example.com');
});

test('failed public post releases the email button after a delayed recipient blur', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.clock.install();
    await page.setContent(`<div data-superpowers-delivery><form class="superpowers-compose">
        <div data-recipient-control><div class="superpowers-recipient-chips"></div>
            <input class="superpowers-recipient-input"><input type="hidden" name="recipients_to">
        </div>
        <button type="submit">Send</button>
        <input type="hidden" name="delivery_mode" value="email">
        <fieldset data-reply-target><input type="radio" name="reply_target" checked>
            <input type="radio" name="reply_target" data-ticket-only><small hidden></small></fieldset>
        <button type="button" data-public-reply="/public"><span>Post</span><span>Solve</span></button>
        <p data-public-error hidden></p>
    </form></div>`);
    await page.evaluate(() => {
        window.$ = () => ({on() {}, ajaxComplete() {}});
        window.fetch = () => new Promise(resolve => {
            window.rejectPost = () => resolve({json: async () => ({saved: false, error: 'Body required'})});
        });
    });
    for (const script of ['compose-recipients', 'compose-attachments', 'ticketmailer/knowledge', 'composer']) {
        await page.addScriptTag({path: 'plugins/superpowers/public/js/' + script + '.js'});
    }
    await page.evaluate(() => document.dispatchEvent(new Event('superpowers:compose-mounted')));
    await page.locator('.superpowers-recipient-input').focus();
    await page.locator('[data-ticket-only]').check();
    await page.locator('[data-public-reply]').click();
    await page.clock.runFor(200);
    await page.evaluate(() => window.rejectPost());
    await page.locator('[data-public-error]').waitFor({timeout: 2000});
    assert.equal(await page.locator('[type=submit]').isEnabled(), true);
});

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
