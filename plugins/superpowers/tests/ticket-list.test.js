const {loadWorkspace} = require('./workspace-assets.cjs');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const newPage = require('./browser-page.cjs')();

test('new searches request grouping on the first navigation', async t => {
    const page = await newPage(t);
    await page.route('https://glpi.test/**', route => route.fulfill({contentType:'text/html', body:
        `<meta name="ticketworkspace-overview" content='{"user":7}'>
        <div class="search_page"><div data-glpi-search-container><div class="search-display-data"></div></div></div>`}));
    await page.goto('https://glpi.test/front/ticket.php');
    await page.evaluate(() => localStorage.setItem('ticketworkspace..7.groupBy', '12'));
    await loadWorkspace(page, 'overview');
    await page.locator('.sp-query input').first().fill('example', {timeout:3000});
    const request = page.waitForRequest(r => r.isNavigationRequest(), {timeout:3000});
    await page.locator('.sp-query').evaluate(form => form.requestSubmit());
    const params = new URL((await request).url()).searchParams;
    assert.equal(params.get('sort[0]'), '12');
    assert.equal(params.get('sp_group'), '12');
    assert.equal(params.get('sort[1]'), '19');
    assert.equal(params.get('order[1]'), 'DESC');
});

test('identical group requests share only in-flight work', async t => {
    const page = await newPage(t);
    await page.addScriptTag({path: require.resolve('../public/js/workspace/menus.js')});
    const counts = await page.evaluate(async () => {
        let calls = 0;
        window.fetch = async () => { calls++; return Response.json({groups:[]}); };
        const {summary} = SuperpowersOverview.menus({root:'', t:s => s, listUrl:() => new URL('https://glpi.test/')});
        const form = document.createElement('form');
        await Promise.all([summary(form,'12',[1]), summary(form,'12',[1]), summary(form,'12',[2])]);
        const first = calls;
        await summary(form,'12',[1]);
        const refreshed = calls;
        await Promise.all([summary(form,'12',[1]), summary(document.createElement('form'),'12',[1])]);
        return [first, refreshed, calls];
    });
    assert.deepEqual(counts, [2,3,5]);
});

test('ticket form labels the creation link without initializing list sorting', async t => {
    const page = await newPage(t);
    await page.route('https://glpi.test/**', route => route.fulfill({contentType:'text/html', body:
        `<meta name="ticketworkspace-overview" content='{"user":7}'>` +
        '<a class="btn-primary" href="/front/ticket.form.php"><i class="ti-plus"></i><span class="visually-hidden">Add</span></a>'}));
    await page.goto('https://glpi.test/front/ticket.form.php?id=42');
    await page.evaluate(() => {
        window.sorters = 0;
        Intl.Collator = class extends Intl.Collator {
            constructor(...args) { super(...args); window.sorters++; }
        };
    });
    await page.addScriptTag({path: require.resolve('../public/js/workspace-view.js')});
    assert.equal(await page.locator('a').textContent(), 'New ticket');
    assert.equal(await page.evaluate(() => window.sorters), 0);
});

test('ticket groups preserve native actions and use totals beyond the current page', async t => {
    const page = await newPage(t);
    page.setDefaultTimeout(2500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const today = await page.evaluate(() => new Date().toLocaleDateString('de-DE', {day:'2-digit', month:'2-digit', year:'numeric'}));
    const card = (status, sorted) => {
        const ids = ['2', '1', '4', '5', '80', '7', '19', ...(status ? ['12'] : [])];
        const headings = ids.map(id => '<th data-searchopt-id="' + id + '" data-sort-order="'
            + (sorted && id === '4' ? 'ASC' : 'nosort') + '">Column</th>');
        const rows = ['Wartend', 'Neu', 'Wartend'].map((name, i) =>
            '<tr><td><input type="checkbox" class="massive_action_checkbox"></td>'
            + '<td data-searchopt-content-id="2">' + i + '</td>'
            + '<td data-searchopt-content-id="1"><a href="/front/ticket.form.php?id=' + i + '">[DEMO-00' + i + '] Ticket ' + i + '</a></td>'
            + '<td data-searchopt-content-id="4">Alex <a href="#profile">Info</a></td>'
            + '<td data-searchopt-content-id="5">Sam</td>'
            + '<td data-searchopt-content-id="80">Berlin</td>'
            + '<td data-searchopt-content-id="7"><a href="#category">Netzwerk</a></td>'
            + '<td data-searchopt-content-id="19"><span class="text-nowrap">' + today + ' 10:11</span></td>'
            + (status ? '<td data-searchopt-content-id="12"><span class="text-nowrap"><i class="itilstatus assigned"></i>' + name + '</span></td>' : '') + '</tr>');
        return '<div class="search-card"><div class="search-controls">'
            + '<form class="search-form-container" action="/front/ticket.php?sort[0]=12"></form>'
            + '<button class="show-search-filters"><span>Suchen</span></button><div class="dropdown-menu" hidden>Filter rules</div>'
            + '<button class="show-search-sorts"></button><div class="dropdown-menu" hidden>Sort rules</div>'
            + '<div class="secondary-controls">'
            + '<button class="refresh-search"></button></div></div><table class="search-results"><thead><tr><th></th>'
            + headings.join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
    };
    await page.route('https://glpi.invalid/front/ticket.php', route => route.fulfill({contentType: 'text/html', body:
        `<html lang="de"><meta name="ticketworkspace-overview" content='{"user":7,"shortcuts":{"mine":["5","7"],"new":["12","1"],"free":["5","0"]}}'><div class="search_page">`
        + '<div data-glpi-search-container><div class="search-display-data">' + card(true, false) + '</div></div></div></html>'}));
    const grouping = Promise.withResolvers();
    await page.route('**/ajax/ticket_groups.php?*', route => grouping.promise.then(() => route.fulfill({json: {
        total: 34, groups: [{key:'1', label:'Neu', count:1, start:0}, {key:'4', label:'Wartend', count:33, start:1}],
        membership: {0:'4', 1:'1', 2:'4'},
    }})));
    await page.goto('https://glpi.invalid/front/ticket.php');
    await page.evaluate(() => localStorage.setItem('ticketworkspace..7.groupBy', '12'));
    await page.evaluate(() => {
        window.bootstrap = {Dropdown: {
            getInstance() {},
            getOrCreateInstance(button) {
                return {show() { button.nextElementSibling.hidden = false; }};
            },
        }};
        document.addEventListener('click', () => {
            for (const panel of document.querySelectorAll('.sp-native-rules + .dropdown-menu')) panel.hidden = true;
        });
    });
    await page.addStyleTag({path: require.resolve('../public/css/overview.css')});
    await loadWorkspace(page, 'overview');
    const action = page.locator('.sp-group-label .sp-list-button');
    const groups = page.locator('.sp-status-group button');
    const titles = page.locator('.sp-open-ticket:visible td[data-searchopt-content-id="1"] > a');
    assert.equal(await page.locator('.sp-ticket-meta').count(), 3);
    assert.equal(await page.locator('.sp-category a[href="#category"]').count(), 3);
    assert.equal(await page.locator('.sp-today').first().textContent(), 'Heute, 10:11');
    assert.equal(await page.locator('.sp-today').first().getAttribute('aria-label'), today + ' 10:11');
    assert.equal(await page.locator('.sp-quick-filters select').count(), 0);
    assert.deepEqual(await page.locator('.sp-quick-filters .sp-preset-list > button').allTextContents(),
        ['Änderungsdatum', 'Anforderer', 'Bearbeiter', 'Erstellungsdatum', 'Mir zugeteilt',
            'Neue Tickets', 'Nicht zugeteilt', 'Priorität', 'Status']);
    for (const [action, panel] of [['Erweiterte Filter', 'Filter rules'], ['Erweiterte Sortierung', 'Sort rules']]) {
        await page.getByText(action, {exact: true}).first().click();
        await page.getByText(panel).waitFor();
    }
    await page.locator('.sp-ticket-meta a').first().click();
    assert.ok(page.url().endsWith('#profile'));
    await titles.nth(1).focus();
    grouping.resolve();
    await groups.first().waitFor();
    assert.deepEqual(await page.locator('a:focus').allTextContents(), ['Ticket 1']);
    assert.equal(await action.textContent(), 'Status');
    assert.equal(await page.getByRole('button', {name: 'Gruppierung zurücksetzen'}).count(), 1);
    assert.equal(await page.getByText('Letzten Filter entfernen').count(), 0);
    assert.equal(await page.locator('.sp-group-jump').count(), 0);
    assert.deepEqual(await page.locator('.sp-group-label .sp-preset-menu > .sp-preset-list button').allTextContents(),
        ['Änderungsdatum', 'Anforderer', 'Bearbeiter', 'Einheit', 'Erstellungsdatum', 'Kategorie', 'Priorität', 'Status']);
    const jump = page.locator('.sp-group-label .sp-group-values');
    assert.deepEqual(await jump.locator('.sp-preset-list button span').allTextContents(), ['Neu', 'Wartend']);
    assert.equal(await jump.locator('small').last().textContent(), '33');
    assert.equal(await jump.locator('input').getAttribute('placeholder'), 'Suchen …');
    await jump.locator('input').fill('WAR');
    assert.deepEqual(await jump.locator('.sp-preset-list button:visible span').allTextContents(), ['Wartend']);
    await jump.getByText('Gruppierung ändern').click();
    assert.equal(await jump.isVisible(), false);
    await page.locator('.sp-group-label .sp-preset-menu > .sp-preset-list').getByText('Status').click();
    assert.equal(await jump.locator('input').inputValue(), '');
    assert.deepEqual(await titles.allTextContents(), ['Ticket 0', 'Ticket 2', 'Ticket 1']);
    await groups.last().click();
    assert.equal(await titles.count(), 2);
    await page.locator('.search-display-data').evaluate((e, html) => { e.innerHTML = html; }, card(true, true));
    await groups.first().waitFor();
    assert.equal(await titles.count(), 2);
    assert.ok(await page.locator('th[data-searchopt-id="4"]').isVisible());
    await jump.getByRole('button', {name: 'Alle Gruppen anzeigen'}).click();
    assert.equal(await titles.count(), 3);
    assert.equal(await groups.last().getAttribute('aria-expanded'), 'true');
    await groups.last().press('Enter');
    assert.equal(await titles.count(), 2);
    await groups.last().press('Enter');
    await page.locator('.massive_action_checkbox').first().check();
    await groups.first().click();
    assert.equal(await titles.count(), 3);
    assert.equal(await page.locator('.sp-status:visible').count(), 0);
    await page.evaluate(() => localStorage.setItem('ticketworkspace..7.groupBy', ''));
    await page.locator('.search-display-data').evaluate((e, html) => { e.innerHTML = html; }, card(true, false));
    assert.equal(await page.locator('table').getAttribute('data-status-style'), 'both');
    assert.equal(await page.locator('td[data-searchopt-content-id="12"] .sp-status:visible').count(), 3);
    await page.locator('.sp-status-style select').selectOption('subject');
    assert.equal(await page.locator('td[data-searchopt-content-id="1"] > .sp-status:visible + a').count(), 3);
    assert.equal(await page.locator('.sp-ticket-meta .sp-status').count(), 0);
    assert.equal(await page.locator('.sp-status').first().getAttribute('title'), 'Wartend');
    assert.equal(await page.locator('th[data-searchopt-id="12"]').isVisible(), false);
    await page.locator('.sp-status-style select').selectOption('icon');
    assert.equal(await page.locator('td[data-searchopt-content-id="12"] .sp-status:visible').count(), 3);
    await page.locator('.search-display-data').evaluate((e, html) => { e.innerHTML = html; }, card(false, false));
    assert.equal(await action.textContent(), 'Gruppieren');
    assert.equal(await page.locator('.sp-group-label .sp-choice-clear').count(), 0);
    assert.equal(await groups.count(), 0);
    assert.equal(await page.locator('table').getAttribute('data-status-style'), 'icon');
    const filters = new URLSearchParams({
        'criteria[0][criteria][0][criteria][0][field]': '12',
        'criteria[0][criteria][0][criteria][0][value]': 'notold',
        'criteria[0][criteria][0][link]': 'AND',
        'criteria[0][criteria][1][field]': '12', 'criteria[0][criteria][1][link]': 'AND',
        'criteria[0][criteria][1][searchtype]': 'equals', 'criteria[0][criteria][1][value]': '1',
        'criteria[0][link]': 'AND', 'criteria[1][link]': 'AND', 'criteria[1][field]': '5',
        'criteria[1][searchtype]': 'equals', 'criteria[1][value]': '0',
    });
    await page.locator('.search-display-data').evaluate((e, html) => { e.innerHTML = html; },
        card(false, false).replace('sort[0]=12', 'sort[0]=19&' + filters));
    const active = page.locator('.sp-active-filters');
    assert.equal(await active.locator('button').count(), 2);
    assert.equal(await active.locator('.itilstatus.new').count(), 1);
    assert.equal(await page.locator('.sp-quick-filters .sp-count').textContent(), '2');
    const single = new URLSearchParams({
        'criteria[0][criteria][0][field]': '12', 'criteria[0][criteria][0][value]': 'notold',
        'criteria[0][link]': 'AND', 'criteria[1][link]': 'AND', 'criteria[1][field]': '12',
        'criteria[1][searchtype]': 'equals', 'criteria[1][value]': '1',
    });
    await page.locator('.search-display-data').evaluate((e, html) => { e.innerHTML = html; },
        card(false, false).replace('sort[0]=12', 'sort[0]=19&' + single).replace('>Sam<', '><'));
    assert.equal(await page.locator('.sp-quick-filters .sp-count').textContent(), '1');
    assert.equal(await page.locator('.sp-unassigned').count(), 1);
    assert.equal(await page.locator('.sp-unassigned.sp-ticket-peek-target').count(), 0);
    await page.locator('.search-display-data').evaluate((e, html) => { e.innerHTML = html; }, card(false, true));
    const people = page.locator('th[data-searchopt-id="4"]:visible, th[data-searchopt-id="5"]:visible');
    assert.deepEqual(await people.allInnerTexts(), ['Anforderer', 'Bearbeiter']);
    assert.deepEqual(errors, []);
});

async function cachedGroupPage(t, saved = '', regroup = false) {
    const page = await newPage(t);
    page.setDefaultTimeout(3000);
    const card = '<div class="search-card"><div class="search-controls">'
        + '<form class="search-form-container" action="/front/ticket.php?sort[0]=12"></form>'
        + '<button class="show-search-sorts"></button><div class="dropdown-menu"></div>'
        + '<div class="secondary-controls"><button class="refresh-search"></button></div></div>'
        + '<div class="massiveactions-control"><a class="btn">GLPI</a></div>'
        + '<table class="search-results"><thead><tr><th></th><th data-searchopt-id="1">Title</th></tr></thead><tbody>'
        + [11,12].map(id => '<tr><td><input type="checkbox" class="massive_action_checkbox" name="item[Ticket][' + id + ']"></td>'
            + '<td data-searchopt-content-id="1"><a href="/front/ticket.form.php?id=' + id + '">Ticket ' + id + '</a></td></tr>').join('')
        + '</tbody></table></div>';
    await page.route('https://glpi.invalid/front/ticket.php*', route => route.fulfill({contentType:'text/html', body:
        `<meta name="ticketworkspace-overview" content='{"user":7,"quick":{"bulk":true,"primary":["transfer"],"more":[]}}'>`
        + '<div class="search_page"><div data-glpi-search-container><div class="search-display-data">' + card + '</div></div></div>'}));
    await page.goto('https://glpi.invalid/front/ticket.php' + (saved ? '?savedsearches_id=7&sp_group=' + saved : ''));
    await page.evaluate(regroup => {
        const saved = new URLSearchParams(location.search).get('sp_group');
        localStorage.setItem('ticketworkspace..7.groupBy', saved === '12' ? '' : '12');
        if (saved) Storage.prototype.setItem = () => { throw new DOMException('Storage disabled'); };
        window.bootstrap = {Dropdown:{getInstance() {}, getOrCreateInstance() { return {}; }}};
        const summary = count => regroup ? {
            groups:[{key:'1',label:'New',count:1,start:0},{key:'4',label:'Pending',count:1,start:1}],
            membership:count === 2 ? {11:'1',12:'4'} : {11:'4',12:'1'},
        } : {groups:[{key:'1',label:'New',count,start:0}], membership:{11:'1',12:'1'}};
        let cached = false;
        window.fetch = async (url, {body}) => {
            if (url.includes('ticket_groups.php')) {
                if (cached) return new Promise(resolve => {
                    window.finish = success => resolve({ok:success, json:async () => summary(3)});
                });
                cached = true;
                return Response.json(summary(2));
            }
            const action = body.get('action');
            if (action === 'choices') return Response.json({revision:'v1', source:'A', targets:[{id:2,name:'B'}]});
            if (action === 'preview') return Response.json({confirmation:'ok',status:'New'});
            if (action === 'move') return Response.json({moved:Number(body.get('id'))});
            throw Error('Unexpected request');
        };
    }, regroup);
    for (const script of ['entity-picker','native-actions','quick-write','quick-actions']) {
        await page.addScriptTag({path:require.resolve('../public/js/workspace/' + script + '.js')});
    }
    await loadWorkspace(page, 'overview');
    assert.deepEqual((await page.pageErrors()).map(error => error.message), []);
    if (saved) return page;
    const group = page.locator('.sp-status-group').first();
    await group.waitFor();
    await page.locator('.search-display-data').evaluate((node, html) => { node.innerHTML = html; }, card);
    await group.waitFor(); // Cached render while the second summary is pending.
    return page;
}

for (const saved of ['12', 'none']) {
    test('saved grouping with read-only storage: ' + saved, async t => {
        const page = await cachedGroupPage(t, saved);
        assert.equal(await page.locator('.sp-group-label').getAttribute('data-field'), saved === '12' ? '12' : '');
    });
}

test('read-only view survives saved-search reordering, quick sorting and grouping changes', async t => {
    const page = await newPage(t);
    page.setDefaultTimeout(3000);
    const base = 'https://glpi.invalid/front/ticket.php';
    await page.route(base + '*', route => route.fulfill({contentType:'text/html', body:
        `<meta name="ticketworkspace-overview" content='{"user":7}'>
        <div class="search_page"><div data-glpi-search-container><div class="search-display-data">
        <div class="search-card"><div class="search-controls">
        <form class="search-form-container"></form><button class="show-search-sorts"></button><div class="dropdown-menu"></div>
        <button class="show-search-filters"></button><div class="dropdown-menu"></div>
        <div class="secondary-controls"><button class="refresh-search"></button></div></div>
        <table class="search-results"><thead><tr><th data-searchopt-id="1">Title</th></tr></thead>
        <tbody><tr><td data-searchopt-content-id="1"><a href="/front/ticket.form.php?id=11">Ticket</a></td></tr></tbody></table>
        </div></div></div></div>`}));
    await page.addInitScript(() => {
        Storage.prototype.setItem = () => { throw new DOMException('Read only'); };
        window.bootstrap = {Dropdown:{getInstance() {}, getOrCreateInstance() { return {show() { window.opened = true; }}; }}};
        window.fetch = async () => Response.json({groups:[{key:'1',label:'New',count:1,start:0}], membership:{11:'1'}});
        document.addEventListener('DOMContentLoaded', () => {
            document.querySelector('form').action = location.search.includes('savedsearches_id')
                ? '/front/ticket.php?sort[0]=19' : location.pathname + location.search;
        });
    });
    const mount = () => loadWorkspace(page, 'overview');
    const group = page.locator('.sp-group-label');
    const style = page.locator('.sp-status-style select');
    await page.goto(base + '?savedsearches_id=7&sp_group=12');
    await Promise.all([page.waitForURL(url => url.searchParams.get('sort[0]') === '12'), mount()]);
    await mount();
    assert.equal(await group.getAttribute('data-field'), '12');
    await style.selectOption('icon');
    await page.locator('.sp-quick-sort').getByText('Subject', {exact:true}).click();
    await mount();
    assert.equal(new URL(page.url()).searchParams.get('sort[1]'), '1');
    assert.equal(await group.getAttribute('data-field'), '12');
    assert.equal(await style.inputValue(), 'icon');
    // An older persisted grouping must not undo the explicit reset on the next page.
    await page.addInitScript(() => {
        Storage.prototype.getItem = key => key.endsWith('.groupBy') ? '12' : null;
    });
    await group.getByLabel('Reset grouping').click();
    await mount();
    assert.equal(await group.getAttribute('data-field'), '');
    await group.getByText('Status', {exact:true}).click();
    await mount();
    assert.equal(await group.getAttribute('data-field'), '12');
    assert.equal(await style.inputValue(), 'icon');
    assert.equal(await page.evaluate(() => window.opened), true);
    assert.equal(new URL(page.url()).hash, '');
    assert.deepEqual([...new URL(page.url()).searchParams.keys()].sort(), ['order[0]', 'order[1]', 'reset', 'sort[0]', 'sort[1]']);
    // Grouping by the current primary sort only changes the fragment, but still needs a fresh card.
    await page.goto(base + '?reset=reset&sort%5B0%5D=12&order%5B0%5D=ASC#sp-view=none:icon');
    await mount();
    assert.equal(await group.getAttribute('data-field'), '');
    await Promise.all([page.waitForEvent('load'), group.getByText('Status', {exact:true}).click()]);
    await mount();
    assert.equal(await group.getAttribute('data-field'), '12');
    assert.equal(await style.inputValue(), 'icon');
    // A stale saved grouping must also stay cleared across quick filter navigation.
    await page.goto(base + '?sort[0]=12&criteria[0][field]=12&criteria[0][value]=2#sp-view=none:icon');
    await mount();
    const filters = page.locator('.sp-quick-filters');
    const checkView = async () => {
        await mount();
        assert.equal(await group.getAttribute('data-field'), '');
        assert.equal(await style.inputValue(), 'icon');
        assert.equal(new URL(page.url()).hash, '');
    };
    await filters.getByText('Status', {exact:true}).click();
    await filters.locator('.sp-filter-values div button').first().click();
    await checkView();
    await filters.locator('.sp-active-filters button').click();
    await checkView();
    await filters.getByLabel('Reset filter').click();
    await checkView();
    assert.equal(new URL(page.url()).searchParams.get('criteria[0][value]'), 'notold');
    // A forged hint cannot force a different primary sort or inject a style.
    await page.goto(base + '?sort[0]=12#sp-view=5:unexpected');
    await mount();
    assert.equal(await group.getAttribute('data-field'), '12');
    assert.equal(await style.inputValue(), 'both');
    assert.deepEqual((await page.pageErrors()).map(error => error.message), []);
});

test('ticket moving into a folded group focuses its new heading', async t => {
    const page = await cachedGroupPage(t, '', true);
    await page.locator('#sp-group-1').click();
    const ticket = page.getByText('Ticket 11');
    await ticket.focus();
    await page.evaluate(() => window.finish(true));
    await ticket.waitFor({state:'hidden'});
    assert.equal(await page.locator('#sp-group-1:focus').count(), 1);
    await page.keyboard.press('Enter');
    await ticket.waitFor();
});

test('lost grouping returns focus to the group menu', async t => {
    const page = await cachedGroupPage(t);
    await page.locator('.sp-status-group button').focus();
    await page.evaluate(() => window.finish(false));
    await page.locator('.sp-status-group').waitFor({state:'detached'});
    assert.equal(await page.locator('.sp-group-label .sp-list-button:focus').count(), 1);
});

for (const target of ['.sp-status-group button', '.sp-group-values .sp-preset-list button']) {
    test('group refresh retains keyboard focus: ' + target, async t => {
        const page = await cachedGroupPage(t);
        const button = page.locator(target);
        await button.focus();
        assert.equal(await button.evaluate(node => node === document.activeElement), true);
        await page.evaluate(() => window.finish(true));
        await page.locator('.sp-group-values small').filter({hasText:'3'}).waitFor();
        assert.equal(await button.evaluate(node => node === document.activeElement), true);
        await page.keyboard.press('Enter');
        assert.equal(await page.locator('.sp-status-group button:focus').count(), 1);
    });
}

for (const outcome of ['success', 'failure']) {
    test('late group ' + outcome + ' after transfer cannot restore a cached ticket', async t => {
        const page = await cachedGroupPage(t);
        const boxes = page.locator('tbody .massive_action_checkbox');
        await boxes.first().check();
        await page.locator('.sp-selection [data-action=transfer]').click();
        await page.locator('dialog .form-select').click();
        await page.locator('.sp-target-tree').getByRole('button',{name:'B',exact:true}).click();
        await page.locator('dialog .btn-primary:enabled').click();
        await page.getByText('Close',{exact:true}).waitFor();
        assert.equal(await boxes.count(), 1);
        await page.evaluate(success => window.finish(success), outcome === 'success');
        assert.deepEqual(await boxes.evaluateAll(nodes => nodes.map(node => node.name)), ['item[Ticket][12]']);
    });
}

test('preview loads on demand, respects reauthentication and discards stale cards', async t => {
    const page = await newPage(t);
    page.setDefaultTimeout(2200);
    const requests = [];
    await page.route('https://glpi.invalid/front/ticket.php', r => r.fulfill({contentType: 'text/html', body:
        `<html lang="de"><meta name="ticketworkspace-overview" content='{"user":7}'>
        <div class="search_page"><div data-glpi-search-container><div class="search-display-data"><div class="search-card">
        <table class="search-results"><thead><tr><th data-searchopt-id="1">Titel</th><th data-searchopt-id="4" data-sort-order="nosort">Name</th></tr></thead>
        <tbody><tr><td data-searchopt-content-id="1" style="width:450px"><a href="/front/ticket.form.php?id=23">Test</a></td>
        <td data-searchopt-content-id="4">Alex <a class="dropdown_tooltip" href="/front/user.form.php?id=9">i</a></td></tr></tbody></table>
        </div></div></div></div></html>`}));
    await page.route('**/ajax/ticket_preview.php?*', r => {
        const params = new URL(r.request().url()).searchParams;
        requests.push(params.get('kind'));
        return r.fulfill({json: params.get('kind') === 'ticket' ? {description:'<b>Nur Text</b>'} : {reauth:true}});
    });
    await page.goto('https://glpi.invalid/front/ticket.php');
    await loadWorkspace(page, 'overview');
    assert.deepEqual(requests, []);
    const panel = page.locator('.sp-ticket-peek');
    await page.locator('tbody td').first().hover({position: {x: 340, y: 8}});
    await panel.getByText('<b>Nur Text</b>').waitFor();
    await page.locator('.sp-ticket-meta .sp-person').hover();
    await panel.getByText(/erneut/).waitFor();
    assert.equal(await panel.locator('small').count(), 0);
    assert.equal(await panel.locator('a').getAttribute('href'), '/front/user.form.php?id=9');
    assert.equal(await page.locator('.dropdown_tooltip').count(), 0);
    await page.keyboard.press('Escape');
    assert.equal(await panel.count(), 0);
    await page.locator('td > a').focus();
    await panel.getByText('<b>Nur Text</b>').waitFor();
    assert.equal(await panel.locator('b').count(), 0);
    assert.deepEqual(requests, ['ticket','person','ticket']);
    await page.keyboard.press('Tab');
    assert.equal(await panel.locator('a:focus').count(), 1);
    await page.keyboard.press('Shift+Tab');
    assert.equal(await page.locator('td > a:focus').count(), 1);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('.sp-person:focus').count(), 1);
    await panel.getByText(/erneut/).waitFor();
    await page.clock.install();
    await page.locator('tbody td').first().hover({position: {x: 340, y: 8}});
    await page.keyboard.press('Escape');
    await page.clock.fastForward(500);
    assert.equal(await panel.count(), 0);
    await page.locator('td > a').focus();
    await panel.getByText('<b>Nur Text</b>').waitFor();
    await page.locator('.search-display-data').evaluate(e => e.replaceChildren());
    await panel.waitFor({state:'detached'});
});
