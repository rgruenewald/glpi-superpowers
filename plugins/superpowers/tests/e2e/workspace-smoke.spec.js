const { test, expect } = require('@playwright/test');
const { sql, openDock, mailIDs, mailURL } = require('./status-helpers');

// The fault injection and module switches require a fresh, dedicated database.
const fixture = JSON.parse(process.env.SP_WORKSPACE_FIXTURE || 'null');
test.skip(!fixture || !/^workspace-[a-z0-9]+-sp2$/.test(process.env.COMPOSE_PROJECT_NAME || ''),
    'Run scripts/verify/workspace-smoke.sh on a disposable stack');
test.use({ viewport: { width: 1680, height: 1000 }, actionTimeout: 10000 });

const { login: fixtureLogin } = require('./fixture-login');
async function login(page, role = 'writer') {
    if (role === 'admin') return fixtureLogin(page);
    return fixtureLogin(page, fixture.users[role].login, 'E2E-local-only-123!');
}

const ticket = id => '/front/ticket.form.php?id=' + id;
const queue = id => '/plugins/superpowers/ajax/worklist.php?recent=1&id=' + id;
const rows = page => page.locator('.sp-open-ticket');

test('Performance measures mounted controls and reuses only the current workspace preload', async ({page}) => {
    await login(page);
    const where = name => "WHERE context='plugin:superpowers' AND name='" + name + "'";
    const original = ['modules', 'workspace'].map(name => [name, sql('SELECT HEX(value) FROM glpi_configs ' + where(name))]);
    const requests = [];
    page.on('request', request => {
        if (/(?:^|[/])workspace[/](search|fields)[.]js$/.test(new URL(request.url()).pathname)) requests.push(request.url());
    });
    try {
        sql("UPDATE glpi_configs SET value=JSON_SET(value,'$.performance',true) " + where('modules'));
        sql("UPDATE glpi_configs SET value=JSON_SET(value,'$.performance',JSON_OBJECT('measure',true,'idle','60')) " + where('workspace'));
        for (const [url, script] of [['/front/ticket.php?reset=reset','search'], [ticket(fixture.ownTicket),'fields']]) {
            requests.length = 0;
            await page.goto(url);
            await expect.poll(() => page.evaluate(() => performance.getEntriesByName('superpowers:workspace-ready').length)).toBe(1);
            const links = await page.locator('link[rel=preload][href*="/workspace/"]').evaluateAll(nodes => nodes.map(n => n.href));
            expect(links).toHaveLength(1);
            expect(links[0]).toContain('/workspace/' + script + '.js?v=');
            expect(requests).toEqual(links);
            expect(await page.locator('#sp-timing').count()).toBe(0);
        }
    } finally {
        for (const [name, hex] of original) sql("UPDATE glpi_configs SET value=UNHEX('" + hex + "') " + where(name));
    }
});

test('Ticket grouping reaches the native first response after a search reset', async ({page}) => {
    await login(page);
    await page.goto('/front/ticket.php?reset=reset&sort[0]=12&order[0]=ASC&sp_group=12');
    await expect(page.locator('.sp-group-label')).toHaveAttribute('data-field', '12');
    // Inspect the native document before any client script can repair the sort.
    const response = await page.request.get('/front/ticket.php?reset=reset', {maxRedirects:0});
    expect(response.status()).toBe(200);
    const result = await page.evaluate(html => {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const action = doc.querySelector('form.search-form-container[action]').getAttribute('action');
        const params = new URL(action, location.origin).searchParams;
        return [params.get('sort[0]'), params.get('order[0]')];
    }, await response.text());
    expect(result).toEqual(['12','ASC']);
});

test('Compact worklist requires disabled queue tools and preserves ticket access', async ({page}) => {
    await login(page);
    await page.goto(ticket(fixture.ownTicket));
    const where = "WHERE context='plugin:superpowers' AND name='workspace'";
    const original = sql('SELECT HEX(value) FROM glpi_configs ' + where);
    expect(original).toMatch(/^[A-F0-9]+$/);
    const request = id => page.request.get(queue(id) + '&compact=1');
    const logs = (id, after = 0) => page.request.get('/plugins/superpowers/ajax/ticket_logs.php?id=' + id + '&after=' + after);
    sql("INSERT INTO glpi_logs (itemtype,items_id,id_search_option,user_name,date_mod,old_value,new_value) "
        + "VALUES ('Ticket'," + fixture.ownTicket + ",12,'Synthetic (2)',NOW(),1,2)");
    const latest = Number(sql("SELECT MAX(id) FROM glpi_logs WHERE itemtype='Ticket' AND items_id=" + fixture.ownTicket));
    expect((await logs(fixture.foreignTicket)).status()).toBe(403);
    const response = await logs(fixture.ownTicket);
    expect(response.status()).toBe(200);
    const {entries} = await response.json();
    expect(entries.find(row => row.id === latest)?.text).toBeTruthy();
    expect((await (await logs(fixture.ownTicket, latest)).json()).entries).toEqual([]);
    expect((await logs(fixture.ownTicket, -1)).status()).toBe(400);
    const full = await (await page.request.get(queue(fixture.ownTicket))).json();
    expect(full.page.find(row => row.id === fixture.ownTicket)).toHaveProperty('priority');
    expect(await (await request(fixture.ownTicket)).json()).toEqual(full);
    try {
        sql(`UPDATE glpi_configs SET value=JSON_SET(value, '$.detail_features', '{"queue_tools":false}') ${where}`);
        const compact = await (await request(fixture.ownTicket)).json();
        for (const part of ['page', 'recent']) {
            expect(compact[part]).toEqual(full[part].map(({id, title, status, state}) => ({id, title, status, state})));
        }
        expect(compact.viewKey).toBe(full.viewKey);
        expect((await request(fixture.foreignTicket)).status()).toBe(403);
        expect(await (await page.request.get(queue(fixture.ownTicket))).json()).toEqual(full);
    } finally {
        sql("UPDATE glpi_configs SET value=UNHEX('" + original + "') " + where);
    }
});

test('Group-only ticket is unassigned in both overview and worklist', async ({page}) => {
    await login(page);
    await page.goto('/front/ticket.php?reset=reset');
    await expect(rows(page).filter({hasText: 'Person assigned'})).toBeVisible();
    const navigations = [];
    page.on('request', request => {
        if (request.isNavigationRequest() && request.frame() === page.mainFrame()) navigations.push(request.url());
    });
    await page.locator('.sp-quick-filters .sp-list-button').click();
    await page.locator('.sp-quick-filters').getByText('Unassigned', {exact:true}).click();
    await expect(rows(page).filter({hasText:'Person assigned'})).toHaveCount(0);
    await expect(rows(page).filter({hasText:'Child case'})).toBeVisible();
    expect(navigations).toHaveLength(0);
    await expect(page.locator('.sp-quick-filters .sp-list-button')).toBeFocused();
    await page.goBack();
    await expect(rows(page).filter({hasText:'Person assigned'})).toBeVisible();
    await page.goForward();
    await expect(rows(page).filter({hasText:'Person assigned'})).toHaveCount(0);
    const beforeNativeHistory = navigations.length;
    await page.evaluate(() => history.pushState({}, '', location.pathname + '?sort[0]=1&order[0]=ASC'));
    await page.goBack();
    await expect(rows(page).filter({hasText:'Person assigned'})).toHaveCount(0);
    await page.goForward();
    await expect(rows(page).filter({hasText:'Person assigned'})).toHaveCount(0);
    expect(navigations.length).toBe(beforeNativeHistory + 1);
    await page.locator('.sp-quick-sort .sp-list-button').click();
    await page.locator('.sp-quick-sort').getByText('Subject', {exact:true}).first().click();
    await expect(page.locator('.sp-quick-sort .sp-list-button')).toBeFocused();
    await expect(rows(page).filter({hasText:'Person assigned'})).toHaveCount(0);
    expect(new URL(page.url()).searchParams.get('sort[0]')).toBe('1');
    expect(navigations).toHaveLength(beforeNativeHistory + 1);
    await rows(page).getByText('Group only', {exact:true}).click();
    await page.locator('.sp-queue-toggle').click();
    const list = page.locator('.sp-queue-rows');
    await expect(list).toContainText('Child case');
    await expect(list).not.toContainText('Person assigned');
    await page.locator('.sp-queue-choice').filter({hasText:'Filter'}).click();
    await page.locator('.sp-work-menu').getByText('Unassigned', {exact:true}).click();
    await expect(list).toContainText('Group only');
});

test('Private search switches to its saved entity and limits results', async ({page}) => {
    await login(page);
    await page.goto('/front/ticket.php?reset=reset');
    await expect(rows(page).filter({hasText:'Group only'})).toBeVisible();
    await page.locator('.sp-search-group').getByText('Child inbox', {exact:true}).click();
    await expect(page.locator('.sp-entities .sp-list-button')).toContainText('E2E child');
    await expect(rows(page).filter({hasText:'Child case'})).toBeVisible();
    await expect(rows(page).filter({hasText:'Group only'})).toHaveCount(0);
    const queueData = await (await page.request.get(queue(fixture.childTicket))).json();
    expect(queueData.page.map(row => row.id)).toEqual([fixture.childTicket]);
    await rows(page).getByText('Child case', {exact:true}).click();
    await page.locator('.sp-queue-toggle').click();
    await expect(page.locator('.sp-list-part').last().locator('summary').first()).toHaveText('My searches · 1');
    expect((await page.request.get(queue(fixture.ownTicket))).status()).toBe(403);
});

for (const reason of ['other profile', 'workspace disabled']) {
    test('Readable ticket does not grant worklist access: ' + reason, async ({page}) => {
        const disabled = reason === 'workspace disabled';
        await login(page, disabled ? 'writer' : 'reader');
        const where = "WHERE context='plugin:superpowers' AND name='modules'";
        const original = sql('SELECT HEX(value) FROM glpi_configs ' + where);
        try {
            if (disabled) sql("UPDATE glpi_configs SET value=JSON_SET(value,'$.workspace',false) " + where);
            await page.goto(ticket(fixture.ownTicket));
            await expect(page.locator('body')).toContainText('Group only');
            await expect(page.locator('meta[name=sp-ticket-details], .sp-queue-toggle, .sp-transfer')).toHaveCount(0);
            expect((await page.request.get(queue(fixture.ownTicket))).status()).toBe(403);
        } finally {
            if (disabled) sql("UPDATE glpi_configs SET value=UNHEX('" + original + "') " + where);
        }
    });
}

test('Transfer warns about lost access and removes the ticket from recent items', async ({page}) => {
    await login(page);
    await page.goto(ticket(fixture.ownTicket));
    const prior = await (await page.request.get(queue(fixture.ownTicket))).json();
    expect(prior.recent.map(row => row.id)).toContain(fixture.ownTicket);
    const field = page.locator('.form-field').filter({has:page.locator('.sp-transfer')});
    await expect(field.locator('.field-container button, .field-container .glpi-badge, .field-container select')).toHaveCount(1);
    await expect(field.locator('button.glpi-badge')).toContainText(' > ');
    await page.locator('.sp-transfer').click();
    await page.locator('.sp-destination button').filter({hasText:fixture.foreignName}).click();
    const dialog = page.locator('.sp-transfer-dialog');
    await expect(dialog.locator('.alert-warning')).toBeVisible();
    await expect(dialog).toContainText('Groups kept: 0 of 1');
    await dialog.locator('.btn-primary').click();
    await expect(page).toHaveURL(url => url.pathname === '/front/ticket.php');
    expect(sql('SELECT entities_id FROM glpi_tickets WHERE id=' + fixture.ownTicket)).toBe(String(fixture.foreign));
    expect(sql('SELECT status FROM glpi_tickets WHERE id=' + fixture.ownTicket)).toBe('1');
    expect(sql('SELECT COUNT(*) FROM glpi_groups_tickets WHERE type=2 AND tickets_id=' + fixture.ownTicket)).toBe('0');
    expect((await page.request.get(queue(fixture.ownTicket))).status()).toBe(403);
    const remaining = await (await page.request.get(queue(fixture.assigned))).json();
    expect([...remaining.page, ...remaining.recent].map(row => row.id)).not.toContain(fixture.ownTicket);
});

test('Transfer preserves eligible actors and status, rechecking rights after preview', async ({page}) => {
    const id = fixture.assigned;
    const writer = sql('SELECT users_id FROM glpi_tickets_users WHERE type=2 AND tickets_id=' + id);
    const scope = " WHERE name='ticket' AND profiles_id=" + fixture.users.writer.profile;
    const rights = Number(sql('SELECT rights FROM glpi_profilerights' + scope));
    const grant = () => sql('UPDATE glpi_profilerights SET rights=' + (rights | 32768) + scope); // Ticket::OWN
    const revoke = () => sql('UPDATE glpi_profilerights SET rights=' + rights + scope);
    const reader = sql('SELECT users_id FROM glpi_profiles_users WHERE profiles_id=' + fixture.users.reader.profile);
    sql('INSERT INTO glpi_tickets_users(tickets_id,type,users_id) VALUES (' + id + ',2,' + reader + ')');
    sql('INSERT INTO glpi_groups(name,entities_id,is_recursive,is_assign) VALUES ("Shared team",' + fixture.entity + ',1,1);'
        + 'INSERT INTO glpi_groups_tickets(tickets_id,type,groups_id) VALUES (' + id + ',2,LAST_INSERT_ID())');
    sql('UPDATE glpi_tickets SET status=2 WHERE id=' + id);
    grant();
    try {
        await login(page);
        const dialog = page.locator('.sp-transfer-dialog');
        const choose = async () => {
            await page.goto(ticket(id));
            await page.locator('.sp-transfer').click();
            await page.locator('.sp-destination button').filter({hasText:'E2E child'}).click();
            await expect(dialog).toContainText('Assignees kept: 1 of 2');
            await expect(dialog).toContainText('Groups kept: 1 of 1');
        };
        await choose();
        revoke();
        await dialog.locator('.btn-primary').click();
        await expect(dialog.locator('[role=alert]')).toBeVisible();
        expect(sql('SELECT entities_id FROM glpi_tickets WHERE id=' + id)).toBe(String(fixture.entity));
        grant();
        await choose();
        await dialog.locator('.btn-primary').click();
        await expect(page).toHaveURL(url => url.pathname === '/front/ticket.php');
        expect(sql('SELECT entities_id,status FROM glpi_tickets WHERE id=' + id)).toBe(fixture.child + '\t2');
        expect(sql('SELECT users_id FROM glpi_tickets_users WHERE type=2 AND tickets_id=' + id)).toBe(writer);
        expect(sql('SELECT COUNT(*) FROM glpi_groups_tickets WHERE type=2 AND tickets_id=' + id)).toBe('1');

        // The same person has no technician rights outside this subtree.
        await page.goto(ticket(id));
        await page.locator('.sp-transfer').click();
        await page.locator('.sp-destination button').filter({hasText:fixture.foreignName}).click();
        await expect(dialog).toContainText('Assignees kept: 0 of 1');
        await expect(dialog).toContainText('Groups kept: 0 of 1');
        await expect(dialog).toContainText('Status after transfer: New');
        await dialog.locator('.btn-primary').click();
        await expect(page).toHaveURL(url => url.pathname === '/front/ticket.php');
        expect(sql('SELECT entities_id,status FROM glpi_tickets WHERE id=' + id)).toBe(fixture.foreign + '\t1');
        expect(sql('SELECT COUNT(*) FROM glpi_tickets_users WHERE type=2 AND tickets_id=' + id)).toBe('0');
    } finally {
        revoke();
    }
});

test('Native private note creates no mail or audit; accepted email survives a timeline failure', async ({page, request}) => {
    await login(page, 'admin');
    const id = fixture.ticket;
    await page.goto(ticket(id));
    const before = await mailIDs(request);
    const dock = await openDock(page, 'internal_note');
    const panel = dock.locator('[data-superpowers-panel=internal_note]');
    const note = panel.frameLocator('iframe').locator('body');
    await note.fill('Native workspace note');
    await note.press('Space');
    await panel.locator('button[name=add]').click();
    const followups = " FROM glpi_itilfollowups WHERE itemtype='Ticket' AND items_id=" + id;
    const audit = ' FROM glpi_plugin_superpowers_logs WHERE tickets_id=' + id;
    await expect.poll(() => sql('SELECT is_private' + followups + " AND content LIKE '%Native workspace note%'")).toBe('1');
    expect(sql('SELECT COUNT(*)' + audit)).toBe('0');
    expect(await mailIDs(request)).toEqual(before);

    await page.goto(ticket(id));
    const form = (await openDock(page)).locator('form.superpowers-compose');
    const to = form.getByRole('combobox', {name:'To', exact:true});
    for (const clear of await form.locator('.superpowers-recipient-clear:visible').all()) await clear.click();
    await to.fill('workspace@example.test');
    await to.press('Enter');
    await form.locator('[name=subject]').fill('Workspace SMTP boundary');
    await form.frameLocator('iframe[id^=superpowers-body-html]').locator('body').fill('Workspace delivery');
    // Fail only the outbound followup. Keep SMTP, audit and native GLPI code real.
    sql("DELIMITER //\nCREATE TRIGGER sp_workspace_failure BEFORE INSERT ON glpi_itilfollowups FOR EACH ROW " +
        "BEGIN IF NEW.itemtype='Ticket' AND NEW.items_id=" + id + " AND NEW.is_private=0 THEN " +
        "SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Workspace synthetic failure'; END IF; END//");
    try {
        await form.getByRole('button', {name:'Send email', exact:true}).click();
        await expect(page).toHaveURL(url => url.pathname.endsWith('/front/log_entry.php'));
        await expect(page.locator('body')).toContainText('timeline entry is incomplete. Do not send again.');
        expect(sql("SELECT CONCAT(status,'/',timeline_status,'/',COALESCE(followups_id,0),'/',LENGTH(timeline_error)>0)" + audit)).toBe('sent/failed/0/1');
        expect(sql('SELECT COUNT(*)' + followups)).toBe('1');
        const messages = await mailIDs(request);
        expect(messages).toHaveLength(before.length + 1);
        const sent = await request.get(mailURL + '/api/v1/message/' + messages.find(id => !before.includes(id)));
        expect(await sent.json()).toMatchObject({ Subject: expect.stringContaining('Workspace SMTP boundary'), To: [{Address:'workspace@example.test'}] });
        await page.reload();
        expect(await mailIDs(request)).toEqual(messages);
    } finally {
        sql('DROP TRIGGER sp_workspace_failure');
    }
});
