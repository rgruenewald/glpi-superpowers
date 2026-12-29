const {loadWorkspace} = require('./workspace-assets.cjs');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

test('sidebar follows the landing catalog without copying inaccessible or private links', async t => {
    const fixture = require('./fixtures/filter-catalog.json');
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    const {groups, standardGroups, hiddenSearches} = fixture;
    const context = {user: 7, groups, standardGroups, hiddenSearches, standards: {
        open: {label: 'Open', saved: 67, query: 'open=1'},
        free: {label: 'Unassigned', query: 'free=1'},
    }};
    const url = 'https://glpi.invalid/front/ticket.php';
    await page.route(url, route => route.fulfill({contentType: 'text/html', body:
        `<meta name="ticketworkspace-overview" content='${JSON.stringify(context)}'>
        <div class="search_page"><div class="saved-searches-panel ticket">
          <div id="itemtype-filtered"><div class="sortable-savedsearches">
            ${Object.entries(fixture.shared).map(([id, name]) =>
                `<div class="savedsearches-item" data-id="${id}"><a class="text-truncate" href="?id=${id}">${name}</a></div>`).join('')}
            <div class="savedsearches-item" data-id="8"><a class="text-truncate">Personal</a><i class="ti-lock"></i></div>
          </div></div></div>
          <div data-glpi-search-container><div class="search-display-data">
          <button class="show-saved-searches" data-itemtype="Ticket"></button></div></div></div>`}));
    for (const restricted of [false, true]) {
        await page.goto(url);
        if (restricted) await page.locator('[data-id="67"], [data-id="18"]').evaluateAll(rows => rows.forEach(row => row.remove()));
        await page.addScriptTag({path: require.resolve('../public/js/overview-sidebar.js')});
        await loadWorkspace(page, 'overview');
        const sections = await page.locator('.sp-search-group').evaluateAll(groups => groups.map(group => ({
            label: group.querySelector('summary').textContent,
            entries: [...group.querySelectorAll('.savedsearches-item')].map(row => [
                row.dataset.id || 'preset:' + row.dataset.standard, row.querySelector('a').textContent,
            ]),
        })));
        const expected = fixture.expected.map(({label, entries}) => ({label, entries: entries.filter(([id]) => !restricted || id !== '18') }));
        if (restricted) expected[0].entries[0] = ['preset:open', 'Open'];
        assert.deepEqual(sections, [...expected, {label: 'My searches', entries: [['8', 'Personal']]}]);
        assert.equal(await page.locator('[data-standard=open] a').getAttribute('href'), restricted ? '/front/ticket.php?reset=reset&open=1' : '?id=67');
    }
});

test('preset highlight follows the applied ticket results after AJAX, not the initial URL', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    const query = value => 'criteria[0][field]=12&criteria[0][searchtype]=equals&criteria[0][value]=' + value;
    const context = {user: 7, standardGroups: [{label: 'Team', presets: ['open', 'new'], ids: []}], standards: {
        open: {label: 'Open', query: query('notold')}, new: {label: 'New', query: query('1')},
    }};
    await page.route('https://glpi.invalid/front/ticket.php*', route => route.fulfill({contentType: 'text/html', body:
        `<meta name="ticketworkspace-overview" content='${JSON.stringify(context)}'>
        <div class="search_page"><div class="saved-searches-panel ticket">
          <div id="itemtype-filtered"><div class="sortable-savedsearches"></div></div></div>
          <div data-glpi-search-container><div class="search-display-data"><div class="search-controls">
            <button class="show-saved-searches" data-itemtype="Ticket"></button>
            <form class="search-form-container" action="?${query('notold')}"></form>
          </div></div></div></div>`}));
    await page.goto('https://glpi.invalid/front/ticket.php?' + query('notold'));
    await page.addScriptTag({path: require.resolve('../public/js/overview-sidebar.js')});
    await loadWorkspace(page, 'overview');
    const active = page.locator('#itemtype-filtered .active');
    assert.deepEqual(await active.allTextContents(), ['Open']);
    for (const [status, expected] of [['1', ['New']], ['6', []], ['notold', ['Open']]]) {
        await page.locator('.search-display-data').evaluate((output, params) => {
            const card = output.firstElementChild.cloneNode(true);
            card.querySelector('form.search-form-container').action = '?' + params + '&start=20';
            output.replaceChildren(card);
        }, query(status));
        assert.deepEqual(await active.allTextContents(), expected);
    }
    for (const [suffix, hidden, expected] of [
        ['&is_deleted=1', '', []], ['', '1', []], ['&criteria[0][link]=AND', '0', ['Open']],
        ['&criteria[0][link]=AND%20NOT', '0', []],
    ]) {
        await page.locator('.search-display-data').evaluate((output, [params, deleted]) => {
            const card = output.firstElementChild.cloneNode(true);
            const form = card.querySelector('form.search-form-container');
            form.action = '?' + params;
            form.innerHTML = deleted ? '<input type="hidden" name="is_deleted" value="' + deleted + '">' : '';
            output.replaceChildren(card);
        }, [query('notold') + suffix, hidden]);
        assert.deepEqual(await active.allTextContents(), expected);
    }
});

test('Performance triggers one native load per opening across both sidebar breakpoints', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({viewport: {width: 900, height: 800}});
    await page.route('https://glpi.invalid/front/ticket.php', route => route.fulfill({contentType: 'text/html', body:
        `<meta name="ticketworkspace-overview" content='{"user":1,"coalesceSidebar":true}'>
        <div class="search_page"><div class="saved-searches-panel ticket">
          <div id="itemtype-filtered"><div class="spinner-border"></div></div></div>
          <div data-glpi-search-container><div class="search-display-data">
          <button class="show-saved-searches" data-itemtype="Ticket"></button></div></div></div>`}));
    await page.goto('https://glpi.invalid/front/ticket.php');
    await page.evaluate(() => {
        window.loads = 0;
        window.jQuery = () => ({find: () => ({trigger: event => {
            if (event === 'shown.bs.tab') window.loads++;
        }})});
    });
    await page.addScriptTag({path: require.resolve('../public/js/overview-sidebar.js')});
    await loadWorkspace(page, 'overview');
    for (const [width, expected] of [[1400, 1], [900, 1], [1400, 2]]) {
        await page.setViewportSize({width, height: 800});
        await page.waitForFunction(open => document.querySelector('.sp-sidebar-rail')?.ariaExpanded === String(open), width === 1400, {timeout: 2000});
        assert.equal(await page.evaluate(() => window.loads), expected);
    }
});

test('opening saved searches with an arrow keeps the separator focused for repeated resizing', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({viewport: {width: 1100, height: 800}});
    page.setDefaultTimeout(2000);
    await page.route('https://glpi.invalid/front/ticket.php', route => route.fulfill({contentType: 'text/html', body:
        `<meta name="ticketworkspace-overview" content='{"user":1}'>
        <div class="search_page"><div class="saved-searches-panel ticket" id="filters">
          <button class="close-saved-searches-panel"></button><div id="itemtype-filtered"></div></div>
          <div data-glpi-search-container><div class="search-display-data">
          <button class="show-saved-searches" data-itemtype="Ticket"></button></div></div></div>`}));
    await page.goto('https://glpi.invalid/front/ticket.php');
    await page.evaluate(() => {
        for (const button of document.querySelectorAll('button')) {
            button.onclick = () => document.querySelector('#filters').classList.toggle('d-none');
        }
    });
    await page.addStyleTag({path: require.resolve('../public/css/overview.css')});
    await page.addScriptTag({path: require.resolve('../public/js/overview-sidebar.js')});
    await loadWorkspace(page, 'overview');
    const rail = page.locator('.sp-sidebar-rail');
    assert.equal(await rail.getAttribute('aria-expanded'), 'false');
    await rail.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    assert.equal(await rail.getAttribute('aria-valuenow'), '272');
    assert.equal(await page.locator('[role=separator]:focus').count(), 1);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('.close-saved-searches-panel:focus').count(), 1);
    // The CSS cap can change without crossing a layout breakpoint.
    await page.addStyleTag({content: '.search_page {width: 700px}'});
    const checkWidth = () => page.waitForFunction(() => {
        const panel = document.querySelector('#filters');
        return panel.offsetWidth === Number(document.querySelector('.sp-sidebar-rail').getAttribute('aria-valuenow'));
    });
    assert.equal(await page.locator('#filters').evaluate(panel => panel.offsetWidth), 238);
    await checkWidth();
    await rail.press('ArrowRight');
    await rail.press('ArrowRight');
    await checkWidth();
    await page.locator('.show-saved-searches').click();
    assert.equal(await rail.getAttribute('aria-valuenow'), null);
    await page.locator('.show-saved-searches').click();
    await checkWidth();
});

test('a temporary empty result container does not turn the previous search into a draft', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(2500);
    const url = 'https://glpi.invalid/front/ticket.php';
    const card = query => '<div class="search-controls"><form class="search-form-container" action="?'
        + query + '"></form><div class="middle-controls"></div></div>';
    const search = card('criteria[0][field]=12&criteria[0][value]=all&criteria[1][field]=2&criteria[1][searchtype]=equals&criteria[1][value]=42');
    await page.route(url, route => route.fulfill({contentType:'text/html', body:
        `<meta name="ticketworkspace-overview" content='{"user":7}'><div class="search_page"><div data-glpi-search-container><div class="search-display-data">${search}</div></div></div>`}));
    await page.goto(url);
    await loadWorkspace(page, 'overview');
    const term = page.locator('.sp-query input');
    const replace = html => page.locator('.search-display-data').evaluate((node, value) => { node.innerHTML = value; }, html);
    assert.equal(await term.inputValue(), '42');
    await replace('');
    await replace(card('criteria[0][field]=12&criteria[0][value]=notold'));
    assert.equal(await term.inputValue(), '');
    assert.equal(await page.locator('.sp-query-clear').isHidden(), true);
    await replace(search);
    await term.fill('draft');
    await replace('');
    await replace(search);
    assert.equal(await term.inputValue(), 'draft');
});

// GLPI loads the tab only if its link still has a layout box (jQuery :visible).
test('star saves the applied view privately, never the draft or pagination', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(2500);
    const url = 'https://glpi.invalid/front/ticket.php';
    await page.route(url, route => route.fulfill({contentType:'text/html', body:
        '<meta name="ticketworkspace-overview" content=\'{"user":7,"scope":"8:1","activeEntity":8}\'>'
        + '<div class="search_page"><div data-glpi-search-container><div class="search-display-data">'
        + '<div class="search-controls"><form class="search-form-container" action="?criteria[0][field]=12&criteria[0][value]=all'
        + '&criteria[1][field]=2&criteria[1][searchtype]=equals&criteria[1][value]=42&sort[0]=3&order[0]=DESC&start=20"></form>'
        + '<div class="sp-group-label" data-field="3"></div><div class="middle-controls"></div></div></div></div></div>'}));
    let respond;
    await page.route('**/ajax/savedsearch.php', route => { respond = () => route.fulfill({json:{success:false}}); });
    await page.goto(url);
    await page.addScriptTag({path: require.resolve('../public/js/overview-sidebar.js')});
    await loadWorkspace(page, 'overview');
    const term = page.locator('.sp-query input');
    await term.fill('draft');
    await page.locator('.sp-save-view').click();
    assert.equal(await page.locator('dialog').count(), 0);
    await term.fill('42');
    await page.locator('.sp-save-view').click();
    await page.locator('dialog input').fill('  Printer  ');
    const pending = page.waitForRequest('**/ajax/savedsearch.php');
    assert.equal(await page.locator('dialog [role=status]').innerText(), '');
    await page.locator('dialog button[type=submit]').click();
    const data = new URLSearchParams((await pending).postData());
    assert.equal(data.get('name'), 'Printer');
    assert.equal(data.get('is_private'), '1');
    assert.equal(data.get('users_id'), '7');
    const query = new URL(data.get('url'), url).searchParams;
    assert.equal(query.get('criteria[1][value]'), '42');
    assert.equal(query.get('order[0]'), 'DESC');
    assert.equal(query.get('sp_scope'), '8:1');
    assert.equal(query.get('sp_group'), '3');
    assert.equal(query.has('start'), false);
    assert.equal(await page.locator('dialog button[type=submit]').innerText(), 'Saving …');
    await respond();
    await page.getByText(/Save not confirmed/).waitFor();
    assert.equal(await page.locator('dialog button[type=button]').isEnabled(), true);
});

test('saved filters: compact navigation, permissions and dynamic filter threshold', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(2000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const sidebar of [{}, {admin: true}, {tabs: true, counts: false, filter: 'always'}, {compact: false, filter: 'never'}]) {
        const manageGroups = !!(sidebar.admin || sidebar.tabs);
        await page.route('https://glpi.invalid/front/ticket.php', route => route.fulfill({contentType: 'text/html', body: `<html lang="de"><meta name="ticketworkspace-overview" content='${JSON.stringify({user: 1, manageGroups, sidebar})}'>
          <style>.d-none{display:none!important}.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden}</style>
          <div class="search_page"><div class="saved-searches-panel ticket" id="filters">
            <div class="card-header"><span class="text-truncate">Alt</span><li><a href="/front/savedsearch.php"></a>
            <button class="close-saved-searches-panel"><i class="ti ti-x"></i></button></li></div>
            <div class="saved-searches-tabs"><ul class="nav nav-tabs"><li><a data-bs-target="#itemtype-filtered" class="active">Ticket</a></li>
            <li><a data-bs-target="#all-savedsearches">Andere</a></li></ul>
            <div id="itemtype-filtered" class="active"></div><div id="all-savedsearches"></div></div>
            <div class="card-footer"><div class="filter_savedsearch"><input></div></div></div>
            <div data-glpi-search-container><div class="search-display-data"><div class="search-card"><div class="search-controls">
                <button class="show-saved-searches" data-itemtype="Ticket"></button>
                <div class="secondary-controls"><template></template><button class="refresh-search"></button>
                    <button class="show_displaypreference_modal"></button>
                    <button name="export"></button><div class="dropdown-menu">CSV</div>
                    <div class="btn-group">
                        <input class="btn-check" type="radio" name="as_map" id="show_as_table" ${sidebar.compact === false ? '' : 'checked'}>
                        <label for="show_as_table">Tabelle</label>
                        <input class="btn-check" type="radio" name="as_map" id="show_as_map" ${sidebar.compact === false ? 'checked' : ''}>
                        <label for="show_as_map">Karte</label>
                    </div>
                    <script type="application/json">{}</script>` + (manageGroups ? '<button class="custom"></button>' : '') + `
                </div></div></div></div></div></div></html>`}));
        await page.goto('https://glpi.invalid/front/ticket.php');
        await page.evaluate(() => { window.bootstrap = {Dropdown: {getInstance() {}}}; });
        await page.addStyleTag({path: require.resolve('../public/css/overview.css')});
        await page.addScriptTag({path: require.resolve('../public/js/overview-sidebar.js')});
        await loadWorkspace(page, 'overview');
        // Bootstrap normally hides the closed dropdown in GLPI.
        await page.addStyleTag({content: '.card-header .dropdown-menu:not(.show) { display:none }'});
        assert.equal(await page.innerText('.card-header .text-truncate'), 'Suchfilter');
        // Leave unrecognised third-party actions in their original container.
        assert.equal(await page.locator('.sp-tools .refresh-search').count(), Number(!manageGroups));
        assert.equal(await page.locator('.secondary-controls > :is(template,script)').count(), 2);
        if (!manageGroups) {
            const actions = page.locator('.sp-tools > :not(.dropdown-menu)');
            assert.deepEqual(await actions.evaluateAll(nodes => nodes.map(node => node.textContent.trim())),
                sidebar.compact === false ? ['Aktualisieren', 'Exportieren', 'Spalten auswählen', 'Tabelle']
                    : ['Aktualisieren', 'Exportieren', 'Karte', 'Spalten auswählen']);
            assert.equal(await page.locator('.sp-tools > [name="export"] + .dropdown-menu').count(), 1);
        }
        const views = page.locator('.secondary-controls .btn-group label:visible');
        assert.deepEqual(await views.allTextContents(), manageGroups ? ['Tabelle', 'Karte']
            : [sidebar.compact === false ? 'Tabelle' : 'Karte']);
        assert.deepEqual(await page.locator('.card-header .dropdown-item').allTextContents(), [
            'Gespeicherte Suchen verwalten',
            ...(!sidebar.tabs ? ['Suchen anderer Bereiche'] : []),
            ...(manageGroups ? ['Suchfilter für alle einrichten'] : []),
        ]);
        assert.equal(await page.locator('.nav-tabs').evaluate(e => e.inert), !sidebar.tabs);
        assert.ok(await page.locator('.nav-tabs a').first().evaluate(e => e.offsetWidth > 0));
        assert.equal(await page.locator('.sp-compact').count(), Number(sidebar.compact !== false));
        for (const count of [7, 8, 2]) {
            await page.locator('#itemtype-filtered').evaluate((tab, n) => {
                tab.innerHTML = '<div class="sortable-savedsearches">' + Array.from({length: n}, (_, i) =>
                    `<div class="savedsearches-item" data-id="${i+1}"><a class="text-truncate" href="#test${i}">Test ${i}</a><span class="badge">12</span></div>`).join('') + '</div>';
            }, count);
            assert.equal(await page.locator('.sp-search-group .savedsearches-item').count(), count);
            const visible = sidebar.filter ? sidebar.filter === 'always' : count >= 8;
            assert.equal(await page.locator('.filter_savedsearch input').isVisible(), visible);
            assert.equal(await page.locator('.card-header .text-truncate').isVisible(), !visible);
            if (visible) {
                const input = page.locator('.filter_savedsearch input');
                assert.ok((await input.boundingBox()).y < (await page.locator('.sp-search-group').boundingBox()).y);
            }
            await page.locator('.savedsearches-item').last().click({position:{x:2,y:4}});
            assert.equal(new URL(page.url()).hash, '#test' + (count - 1));
            assert.equal(await page.locator('.badge').first().isVisible(), sidebar.counts !== false);
            assert.equal(await page.locator('.sp-delete-private').count(), 0);
        }
        await page.locator('#itemtype-filtered').evaluate(tab => {
            tab.innerHTML = '<div class="sortable-savedsearches"><div class="savedsearches-item" data-id="7">'
                + '<a href="#private" class="text-truncate">Printer</a><i class="ti-lock"></i></div></div>';
        });
        page.once('dialog', dialog => dialog.dismiss());
        await page.locator('.sp-delete-private').click();
        assert.equal(await page.locator('.sp-delete-private').count(), 1);
        assert.notEqual(new URL(page.url()).hash, '#private');
    }
    assert.deepEqual(errors, []);
});

test('compact top bar preserves native links, search and fallback on AJAX replacement', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(2000);
    const card = `<div class="search-card"><div class="search-controls"><div class="secondary-controls"><button class="refresh-search"></button></div></div>
        <div class="search-footer"><div class="search-pager"><select class="search-limit-dropdown"><option value="20">20</option></select>
        <ul class="pagination"><li class="page-item disabled"><a class="page-link-prev"></a></li>
        <li class="page-item active selected"><a class="page-link page-link-num" href="?sort=19&start=0" data-start="0">1</a></li>
        <li class="page-item disabled">...</li><li class="page-item"><a class="page-link-next"></a></li>
        <li class="page-item"><a class="page-link-last" data-start="65"></a></li></ul></div></div></div>`;
    await page.route('https://glpi.invalid/front/ticket.php*', route => route.fulfill({contentType: 'text/html', body:
        `<html lang="de"><meta name="ticketworkspace-overview" content='{"user":1}'>
        <meta name="superpowers-header" content="create" data-mail="/plugins/superpowers/front/new.php"><div class="page"><header class="topbar"><div class="header-container"><nav class="navbar-collapse"></nav></div></header>
        <div class="secondary-bar"><div class="container-fluid"><nav><ol class="breadcrumb"></ol></nav>
        <ul class="navbar-nav"><li><a href="/front/ticket.form.php" class="sp-new">Neues Ticket</a></li>
        <li><a href="/front/ticket.form.php?showglobalkanban=1">Globales Kanban</a></li></ul>
        <div><form role="search"><input name="globalsearch" value="test"></form></div></div></div>
        <div class="search_page"><div data-glpi-search-container><div class="search-display-data">${card}</div></div></div></div></html>`
    }));
    for (const enabled of [false, true]) {
        await page.goto('https://glpi.invalid/front/ticket.php' + (enabled ? '' : '?off'));
        await page.evaluate(() => { window.bootstrap = {Dropdown: {getInstance() {}}}; });
        await page.addStyleTag({path: require.resolve('../public/css/overview.css')});
        await page.addScriptTag({path: require.resolve('../public/js/overview-sidebar.js')});
        await loadWorkspace(page, 'overview');
        if (enabled) {
            await page.addStyleTag({path: require.resolve('../public/css/header.css')});
            await page.addScriptTag({path: require.resolve('../public/js/header.js')});
        }
        const bar = page.locator('.secondary-bar');
        assert.deepEqual(await page.locator('.page-link-num').allTextContents(), ['1', '2', '3', '4', '5']);
        assert.equal(await page.locator('.page-link-num').last().getAttribute('data-start'), '80');
        assert.ok((await page.locator('.page-link-num').last().getAttribute('href')).includes('sort=19'));
        assert.equal(await page.locator('.selected .page-link-num').textContent(), '1');
        assert.equal(await bar.isVisible(), !enabled);
        assert.equal(await page.locator('.topbar .sp-new').count(), Number(enabled));
        if (!enabled) continue;
        assert.equal(await page.locator('.topbar .sp-new').textContent(),'Neue E-Mail');
        assert.equal(await page.locator('.topbar .sp-new').getAttribute('href'),'/plugins/superpowers/front/new.php');
        assert.equal(await page.locator('.sp-create .dropdown-item').getAttribute('href'),'https://glpi.invalid/front/ticket.form.php');
        const output = page.locator('.search-display-data');
        await output.evaluate((node, html) => { node.innerHTML = html; }, card);
        assert.equal(await page.locator('.sp-tools a').textContent(), 'Globales Kanban');
        assert.equal(await page.locator('.topbar input').inputValue(), 'test');
        await output.evaluate(node => { node.innerHTML = ''; });
        assert.equal(await bar.isVisible(), true);
        assert.equal(await page.locator('.topbar input').inputValue(), 'test');
    }
});

test('shared header respects create permission and keeps unknown page actions available', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    await page.route('https://glpi.invalid/front/**', route => route.fulfill({contentType: 'text/html', body:
        `<html lang="de"><meta name="superpowers-header" content="view">
        <div class="page"><header class="topbar"><div class="header-container"><nav class="navbar-collapse"></nav></div></header>
        <div class="secondary-bar"><div class="container-fluid"><nav><ol class="breadcrumb"></ol></nav>
        <ul class="navbar-nav"><li><a href="/front/knowbaseitem.php?list=1">Alle Artikel</a></li></ul>
        <div><form role="search"><input name="globalsearch"></form></div></div></div>
        <main><div class="navigationheader"><div class="card-header main-header"></div></div></main></div></html>`
    }));
    for (const [name, expanded] of [['knowbaseitem.form', false], ['other', false], ['knowbaseitem.form', true]]) {
        await page.goto('https://glpi.invalid/front/' + name + '.php');
        if (expanded) await page.locator('meta[name="superpowers-header"]').evaluate(node => node.dataset.mode = 'expanded');
        await page.evaluate(() => { window.bootstrap = {Dropdown: {}}; });
        await page.addStyleTag({path: require.resolve('../public/css/header.css')});
        await page.addScriptTag({path: require.resolve('../public/js/locales/de.js')});
        await page.addScriptTag({path: require.resolve('../public/js/header.js')});
        assert.equal(await page.locator('.sp-new').count(), 0);
        assert.equal(await page.locator('.topbar input').count(), 1);
        assert.equal(await page.locator('.topbar input').getAttribute('placeholder'), 'GLPI durchsuchen …');
        await page.keyboard.press('Control+k');
        assert.equal(await page.locator('.topbar input:focus').count(), 1);
        assert.equal(await page.locator('.secondary-bar').isVisible(), expanded || name === 'other');
        assert.equal(await page.locator('a:visible').evaluate(a => a.href), 'https://glpi.invalid/front/knowbaseitem.php?list=1');
    }
});
