const { chromium, expect } = require('@playwright/test');
const [, , baseURL, id] = process.argv;
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(baseURL) || !/^\d+$/.test(id)) throw Error('Expected local stack');
(async () => {
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage({baseURL});
        const path = '/plugins/superpowers/front/download.php?log_id=77&attachment_id=' + 'a'.repeat(32);
        const denied = await page.request.get(path, {maxRedirects: 0});
        expect(denied.ok()).toBe(false);
        await page.goto('/');
        await page.fill('#login_name', 'glpi');
        await page.fill('#login_password', 'glpi');
        await page.click('[name=submit]');
        await page.goto('/front/ticket.form.php?id=' + id);
        const link = page.locator('a.ticketmailer-attachment-open').first();
        await expect(link).toBeAttached();
        await link.dispatchEvent('pointerdown');
        await expect(link).toHaveAttribute('href', baseURL + path);
        const response = await page.request.get(await link.getAttribute('href'));
        expect(response.status()).toBe(200);
        expect(await response.text()).toBe('original attachment');
        await page.click('.superpowers-action-reply');
        const form = page.locator('form.superpowers-compose:visible');
        await expect(form.locator('[name=reply_target][value=email]')).toBeChecked();
        await expect(form.locator('[data-public-reply]')).toBeHidden();
        await form.locator('[data-ticket-only]').check();
        await expect(form.locator('button[type=submit]')).toBeHidden();
        await expect(page.locator('[data-public-reply]:visible')).toHaveCount(1);
        console.log('Historical download ACL, content and migrated public action OK');
    } finally {
        await browser.close();
    }
})();
