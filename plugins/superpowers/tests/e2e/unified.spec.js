const { test, expect } = require('@playwright/test');
const { login: fixtureLogin } = require('./fixture-login');
const { compose, sql, mailURL } = require('./status-helpers');

// GLPI cron may send unrelated receiver alerts in the same disposable stack.
async function ticketMail(request, ticket) {
    const response = await request.get(mailURL + '/api/v1/search?query=' + encodeURIComponent('Unified' + ticket));
    expect(response.ok()).toBe(true);
    return (await response.json()).messages.map(mail => mail.ID).sort();
}

for (const mode of ['public', 'public-solution', 'public-address', 'public-image', 'public-denied', 'empty', 'stale-save', 'solve', 'send', 'invalid', 'waiting', 'image', 'denied']) {
    test('Unified ticket reply: ' + mode, async ({page, request}) => {
        const local = mode.startsWith('public');
        const saved = ['public', 'public-solution'].includes(mode);
        const denied = mode === 'denied' || mode === 'public-denied';
        const fixture = JSON.parse(compose('exec','-T','--user','www-data','glpi','php','/usr/local/bin/e2e-fixture.php', denied ? 'writer' : 'default'));
        const ticket = denied ? fixture.ownTicket : fixture.ticket;
        const duplicate = mode === 'send' ? JSON.parse(compose('exec','-T','--user','www-data','glpi','php','/usr/local/bin/e2e-fixture.php')).ticket : null;
        if (duplicate) {
            sql('INSERT INTO glpi_tickets_tickets (tickets_id_1,tickets_id_2,link) VALUES (' + ticket + ',' + duplicate + ',2)');
            sql("UPDATE glpi_tickets_users SET alternative_email='duplicate@example.test',use_notification=1 WHERE type=1 AND tickets_id=" + duplicate);
        }
        const before = await ticketMail(request, ticket);
        const flags = "WHERE context='core' AND name IN ('use_notifications','notifications_mailing')";
        const option = "WHERE context='plugin:superpowers' AND name='public_reply'";
        const settings = new Map(sql('SELECT name,value FROM glpi_configs ' + flags
            + ' UNION ALL SELECT name,value FROM glpi_configs ' + option)
            .split('\n').filter(Boolean).map(row => row.split('\t')));
        const prior = settings.get('public_reply') ?? '';
        settings.delete('public_reply');
        try {
            const enablePublic = local || mode === 'send';
            const setPublic = enablePublic
                ? "INSERT INTO glpi_configs(context,name,value) VALUES ('plugin:superpowers','public_reply','1') ON DUPLICATE KEY UPDATE value='1'"
                : 'UPDATE glpi_configs SET value=0 ' + option;
            sql(`UPDATE glpi_tickets_users SET alternative_email='watcher@example.test',use_notification=1 WHERE type=1 AND tickets_id=${ticket};
                UPDATE glpi_configs SET value=1 ${flags};
                ${setPublic}`);
            if (denied) await fixtureLogin(page, fixture.users.writer.login, 'E2E-local-only-123!');
            else await fixtureLogin(page);
            await page.goto('/front/ticket.form.php?id=' + ticket);
            await expect(page.locator('.superpowers-action-internal_note')).toBeVisible();
            await expect(page.locator('.superpowers-action-solution')).toHaveCount(0);
            await page.click('.superpowers-action-reply');
            const form = page.locator('form.superpowers-compose:visible');
            const to = form.getByRole('combobox', {name:'To', exact:true});
            await expect(to).toBeVisible();
            await expect(form.locator('[data-reply-target]')).toHaveCount(Number(enablePublic));
            await expect(form.locator('[data-public-reply]')).toBeHidden();
            if (!local) for (const clear of await form.locator('.superpowers-recipient-clear:visible').all()) await clear.click();
            const status = form.locator('.superpowers-status select');
            await expect(form.locator('[name=reply_action]')).toHaveCount(0);
            if (mode === 'waiting') await status.selectOption('waiting');
            if (['solve', 'send', 'invalid'].includes(mode)) await status.selectOption('solved');
            if (['invalid', 'send', 'stale-save'].includes(mode)) {
                await to.fill(mode === 'invalid' ? 'bad-address' : 'recipient@example.test');
                await to.press('Enter');
                if (mode !== 'stale-save') await expect(status).toHaveValue('solved');
            }
            const marker = 'Unified' + ticket;
            const editor = form.frameLocator('iframe[id^=superpowers-body-html]').locator('body');
            await editor.fill(marker);
            await editor.press('Space');
            if (mode === 'empty' || mode === 'public' || denied) {
                await form.locator('input.superpowers-file').setInputFiles({name:'saved.txt',mimeType:'text/plain',buffer:Buffer.from(marker)});
                await expect(form.locator('input[name$="[stored]"]')).toHaveCount(1);
            }
            if (mode === 'image') {
                await form.locator('.superpowers-options summary').click();
                await form.locator('[name=new_conversation]').check();
                await form.locator('.superpowers-options summary').click();
                await page.route('**/front/send.php', route => {
                    const body = route.request().postDataBuffer().toString().replace(marker, marker + '<img src="data:image/png;base64,AAAA">');
                    return route.continue({postData:body});
                });
            }
            const replyToken = await form.locator('[name=reply_token]').inputValue();
            const replayFields = {
                tickets_id: String(ticket), reply_token: replyToken, expected_status: '1',
                body_html: marker, subject: marker, recipients_to: '', recipients_cc: '', recipients_bcc: '',
            };
            if (local) {
                await status.selectOption(mode === 'public-solution' ? 'solved' : '');
                const ticketOnly = form.locator('[data-ticket-only]');
                if (mode === 'public') {
                    await to.fill('retained@example.test');
                    await to.press('Enter');
                    await form.locator('[name=include_history]').check();
                }
                const recipients = await form.locator('[name=recipients_to]').inputValue();
                if (mode === 'public') expect(recipients).toContain('retained@example.test');
                await ticketOnly.check();
                await expect(to).toBeHidden();
                await expect(form.locator('button[type=submit]')).toBeHidden();
                await expect(form.locator('[data-reply-target] small')).toBeVisible();
                await form.locator('[name=reply_target][value=email]').check();
                await expect(form.locator('[name=recipients_to]')).toHaveValue(recipients);
                if (mode === 'public') await expect(form.locator('[name=include_history]')).toBeChecked();
                await expect(editor).toContainText(marker);
                await ticketOnly.check();
                const button = form.getByRole('button', {name: /public.*without email/i});
                await expect(button).toBeVisible();
                if (mode === 'public') {
                    const dock = page.locator('#superpowers-dock');
                    const note = dock.locator('[data-superpowers-panel=internal_note]').frameLocator('iframe').first().locator('body');
                    await dock.locator('[value=internal_note]').check();
                    await note.fill('Private draft only');
                    await note.press('Space');
                    await dock.locator('[data-delivery-mode][value=email]').check();
                    await expect(button).toHaveAttribute('data-discard-note', /internal note/);
                    let cancelled = false;
                    page.once('dialog', async dialog => { cancelled = dialog.message().includes('internal note'); await dialog.dismiss(); });
                    await button.click();
                    expect(cancelled).toBe(true);
                    await dock.locator('[value=internal_note]').check();
                    await expect(note).toContainText('Private draft only');
                    await dock.locator('[data-delivery-mode][value=email]').check();
                    await expect(editor).toContainText(marker);
                    page.once('dialog', dialog => dialog.accept());
                }
                if (mode === 'public-address') {
                    // Even a forged public request containing an address must be rejected.
                    await page.route('**/front/public_reply.php', route => {
                        const body = route.request().postDataBuffer().toString().replace('name="recipients_to"\r\n\r\n', '$&recipient@example.test');
                        return route.continue({postData:body});
                    });
                    await button.click();
                    await expect(form.locator('[data-public-error]')).toBeVisible();
                } else {
                    if (mode === 'public-image') await page.route('**/front/public_reply.php', route => {
                        const body = route.request().postDataBuffer().toString().replace(marker, marker + '<img src="data:image/png;base64,AAAA">');
                        return route.continue({postData:body});
                    });
                    const [response] = await Promise.all([page.waitForResponse(r => r.url().endsWith('/front/public_reply.php')), button.click()]);
                    if (saved) {
                        await expect(form).toHaveCount(0);
                        await page.click('.superpowers-action-reply', {timeout: 7500});
                        const token = await form.getAttribute('data-ajax-csrf', {timeout: 5000});
                        const originalRequest = response.request();
                        const replay = await page.request.post(response.url(), {
                            headers: {'Content-Type': originalRequest.headers()['content-type'], 'X-Glpi-Csrf-Token': token, 'X-Requested-With':'XMLHttpRequest'},
                            data: originalRequest.postDataBuffer().toString().replaceAll(originalRequest.headers()['x-glpi-csrf-token'], token), maxRedirects: 0,
                        });
                        const duplicate = await replay.json();
                        expect(duplicate.saved).toBe(false);
                        expect(duplicate.error).toContain('already been submitted');
                        const send = await page.request.post('/plugins/superpowers/front/send.php', {
                            form: {...replayFields, delivery_mode: 'email', recipients_to: 'second@example.test',
                                _glpi_csrf_token: await form.locator('[name=_glpi_csrf_token]').inputValue()}, maxRedirects: 0,
                        });
                        expect(send.status()).toBe(302);
                        expect(send.headers().location).toContain('/front/ticket.form.php?id=' + ticket);
                    } else {
                        expect((await response.json()).saved).toBe(false);
                        await expect(form.locator('[data-public-error]')).toBeVisible();
                    }
                }
            } else if (mode === 'empty') {
                await form.locator('button[type=submit]').click();
                await expect(form.locator('[data-missing-recipient]')).toBeVisible();
                await expect(editor).toContainText(marker);
                await expect(form.locator('button[type=submit]')).toBeEnabled();
            } else if (['send', 'invalid'].includes(mode)) {
                await Promise.all([page.waitForNavigation(), form.locator('button[type=submit]').click()]);
                if (mode === 'send') {
                    await page.click('.superpowers-action-reply', {timeout: 7500});
                    const token = await form.getAttribute('data-ajax-csrf');
                    const replay = await page.request.post('/plugins/superpowers/front/public_reply.php', {
                        headers: {'X-Glpi-Csrf-Token': token, 'X-Requested-With':'XMLHttpRequest'},
                        form: {...replayFields, expected_status: '5', delivery_mode: 'public_reply', _glpi_csrf_token: token},
                    });
                    const result = await replay.json();
                    expect(result.saved).toBe(false);
                    expect(result.error).toContain('already been submitted');
                }
            } else {
                // Submit without the client-side recipient check to exercise server enforcement.
                const response = page.waitForResponse(r => r.url().endsWith('/front/send.php'));
                await form.evaluate((node, stale) => {
                    tinymce.triggerSave();
                    if (stale) node.insertAdjacentHTML('beforeend', '<input name="reply_action" value="save">');
                    HTMLFormElement.prototype.submit.call(node);
                }, mode === 'stale-save');
                if (mode === 'stale-save') expect((await response).status()).toBe(400);
                else await response;
            }
            // One database snapshot per observation point. Keep UI and Mailpit checks
            // between snapshots; scalar subqueries fail on unexpected duplicate rows.
            const sent = mode === 'send';
            const ticketState = id => `(SELECT COUNT(*) FROM glpi_queuednotifications WHERE itemtype='Ticket' AND items_id=${id}),
                (SELECT status FROM glpi_tickets WHERE id=${id})`;
            const states = [ticketState(ticket)];
            const expected = ['0', sent || mode === 'public-solution' ? '5' : '1'];
            if (duplicate) {
                states.push(ticketState(duplicate));
                expected.push('0', '5');
            }
            expect(sql('SELECT ' + states.join(',')).split('\t')).toEqual(expected);
            if (!local && !sent && !['empty', 'stale-save'].includes(mode)) {
                await expect(page.locator('.superpowers-errors')).toContainText(mode === 'invalid' ? 'bad-address' : 'At least one recipient');
                await expect(page.locator('textarea[name=body_html]')).toHaveValue(new RegExp(marker));
                if (mode === 'image') await expect(page.locator('[name=new_conversation]')).toBeChecked();
            }
            const item = " WHERE itemtype='Ticket' AND items_id=" + ticket;
            const content = item + " AND content LIKE '%" + marker + "%'";
            const timeline = [
                '(SELECT COUNT(*) FROM glpi_itilfollowups' + content + ')',
                '(SELECT COUNT(*) FROM glpi_itilsolutions' + content + ')',
            ];
            const counts = [sent || mode === 'public' ? '1' : '0', sent || mode === 'public-solution' ? '1' : '0'];
            if (mode === 'public') {
                timeline.push('(SELECT is_private FROM glpi_itilfollowups' + content + ')');
                counts.push('0');
            }
            if (!sent) {
                timeline.push('(SELECT COUNT(*) FROM glpi_documents_items' + item + ')');
                counts.push(mode === 'public' ? '1' : '0');
            }
            expect(sql('SELECT ' + timeline.join(',')).split('\t')).toEqual(counts);
            expect((await ticketMail(request, ticket)).length).toBe(before.length + Number(sent));
            expect(sql('SELECT COUNT(*) FROM glpi_plugin_superpowers_logs WHERE tickets_id=' + ticket)).toBe(sent ? '1' : '0');
        } finally {
            const restore = [prior === '' ? 'DELETE FROM glpi_configs ' + option : 'UPDATE glpi_configs SET value=' + Number(prior) + ' ' + option];
            for (const [key, value] of settings) {
                restore.push('UPDATE glpi_configs SET value=' + Number(value) + " WHERE context='core' AND name='" + key + "'");
            }
            sql(restore.join('; '));
        }
    });
}
