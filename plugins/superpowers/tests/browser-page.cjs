const {after} = require('node:test');
const {chromium} = require('playwright');

// One owner per test file. Start lazily so filtered and DOM-free tests need no browser.
module.exports = function browserPages() {
    let launch;
    after(async () => (await launch)?.close());

    return async function newPage(t, options) {
        // A crash must fail the current test, not poison subsequent tests.
        launch ??= chromium.launch().then(browser => {
            browser.once('disconnected', () => { launch = undefined; });
            return browser;
        }, error => {
            launch = undefined;
            throw error;
        });
        const browser = await launch;
        const context = await browser.newContext(options);
        t.after(() => context.close());
        return context.newPage();
    };
};
