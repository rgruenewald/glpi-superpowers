const {loadWorkspace} = require('./workspace-assets.cjs');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

async function openTicket(t) {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(2500);
    await page.setContent(
        `<html lang="de"><meta name="sp-ticket-details" content='{"id":1,"user":1,"root":"","layout":{"fields":{},"groups":{}}}'>` +
        '<div id="navigationheader"></div><div class="card-tabs"><nav id="tabspanel">' +
        '<button class="active" data-bs-toggle="tab" data-bs-target="#tab-Ticket_main-1">Ticket</button>' +
        '<button data-bs-toggle="tab" data-bs-target="#other">Other</button></nav>' +
        '<div class="tab-content"><div id="other"></div><div id="tab-Ticket_main-1">' +
        '<div id="itil-object-container"><aside class="itil-right-side"><div id="itil-data"></div></aside>' +
        '<div id="itil-timeline"></div></div></div></div></div></html>'
    );
    await page.evaluate(() => { window.bootstrap = {Dropdown:class {},Tab:class {}}; });
    return page;
}

test('100 tickets: compact and full worklists preserve order and lookup; only full can isolate priority', async t => {
    const page = await openTicket(t);
    const markup = await page.content();
    for (const compact of [false, true]) {
        if (compact) await page.setContent(markup);
        await page.evaluate(compact => {
            window.bootstrap = {Dropdown:class {},Tab:class {}};
            const meta = document.querySelector('meta[name=sp-ticket-details]');
            meta.content = JSON.stringify({...JSON.parse(meta.content), features:{queue_tools:!compact,recent:false}});
            const page = Array.from({length:100}, (_, i) => ({
                id:i+1, state:1, status:'Neu', title:'Fall '+(i+1), free:i%2===0, high:i%10===9,
            }));
            window.fetch = async () => ({ok:true,json:async () => ({page,recent:[]})});
        },compact);
        await page.addStyleTag({path:require.resolve('../public/css/details.css')});
        await loadWorkspace(page, 'details');
        await page.click('.sp-queue-toggle');
        const ids = page.locator('.sp-list-part a small');
        await page.getByText('Suchergebnis · 100').waitFor();
        assert.deepEqual(await ids.allTextContents(), Array.from({length:100}, (_,i) => '#'+(i+1)));
        const search = page.getByRole('searchbox',{name:'Auf dieser Seite suchen'});
        assert.equal(await page.getByText('Auf dieser Seite suchen', {exact:true}).count(), 0);
        assert.equal(await search.getAttribute('placeholder'), 'Nummer oder Titel');
        await search.fill('#83');
        assert.deepEqual(await ids.allTextContents(), ['#83']);
        await search.fill('');
        const controls = page.locator('.sp-queue-choice');
        assert.equal(await controls.count(), compact ? 0 : 3);
        if (!compact) {
            await controls.first().click();
            await page.getByText('Hohe Priorität oder höher',{exact:true}).click();
            assert.deepEqual(await ids.allTextContents(), Array.from({length:10}, (_,i) => '#'+(i+1)*10));
        }
    }
});

test('worklist offers only current page statuses after a save', async t => {
    const page = await openTicket(t);
    await page.evaluate(() => {
        let saved = false;
        window.fetch = async () => ({ok:true,json:async () => ({
            page:[{id:1,title:'A',...(saved ? {state:4,status:'Wartend'} : {state:1,status:'Neu'})}],recent:[],
        })});
        window.saveTicket = () => { saved = true; document.querySelector('.sp-work').dispatchEvent(new Event('sp-ticket-saved')); };
    });
    await loadWorkspace(page, 'details');
    await page.click('.sp-queue-toggle');
    await page.locator('.sp-list-part a[title="Neu · A"]').waitFor();
    await page.evaluate(() => window.saveTicket());
    await page.locator('.sp-list-part a[title="Wartend · A"]').waitFor();
    await page.getByRole('button',{name:'Filter',exact:true}).click();
    const menu = page.locator('.sp-work-menu:popover-open');
    assert.equal(await menu.getByText('Wartend',{exact:true}).count(),1);
    assert.equal(await menu.getByText('Neu',{exact:true}).count(),0);
    await menu.getByText('Wartend',{exact:true}).click();
    await page.evaluate(() => {
        window.fetch = async () => ({ok:true,json:async () => ({page:[],recent:[]})});
        window.saveTicket();
    });
    await page.getByText('Kein Treffer auf dieser Seite.').waitFor();
    await page.getByRole('button',{name:'Zurücksetzen: Filter: Wartend'}).click();
    await page.getByRole('button',{name:'Filter',exact:true}).click();
    assert.equal(await menu.getByText('Wartend',{exact:true}).count(),0);
});

test('worklist observes a save during its initial load', async t => {
    const page = await openTicket(t);
    await page.evaluate(() => {
        const response = title => ({ok:true,json:async () => ({page:[{id:1,state:1,status:'Neu',title}],recent:[]})});
        window.fetch = () => new Promise(resolve => {
            window.finishInitial = () => resolve(response('Earlier'));
            window.fetch = async () => response('Latest');
        });
    });
    await loadWorkspace(page, 'details');
    await page.click('.sp-queue-toggle');
    await page.evaluate(() => {
        document.querySelector('.sp-work').dispatchEvent(new Event('sp-ticket-saved'));
        window.finishInitial();
    });
    assert.deepEqual(await page.locator('.sp-list-part a span').allTextContents(), ['Latest']);
    assert.equal(await page.locator('.sp-queue-tools').count(), 1);
});

test('worklist ignores a late refresh from an earlier ticket save', async t => {
    const page = await openTicket(t);
    await page.evaluate(() => {
        const response = title => ({ok:true,json:async () => ({page:[{id:1,state:1,status:'Neu',title}],recent:[]})});
        window.fetch = async () => response('Initial');
        window.refreshAfterSaves = () => {
            const pending = [];
            window.fetch = () => new Promise(resolve => pending.push(title => resolve(response(title))));
            const card = document.querySelector('.sp-work');
            card.dispatchEvent(new Event('sp-ticket-saved'));
            card.dispatchEvent(new Event('sp-ticket-saved'));
            pending[1]('Latest');
            window.finishEarlier = () => pending[0]('Earlier');
        };
    });
    await loadWorkspace(page, 'details');
    await page.click('.sp-queue-toggle');
    const title = page.locator('.sp-list-part a span');
    assert.equal(await title.textContent(), 'Initial');
    await page.evaluate(() => window.refreshAfterSaves());
    await page.getByText('Latest', {exact:true}).waitFor();
    await page.evaluate(() => window.finishEarlier());
    assert.equal(await title.textContent(), 'Latest');
});

test('worklist keeps recent visits separate and clears each selection independently', async t => {
    const page = await openTicket(t);
    await page.evaluate(() => {
        window.fetch = async () => ({ok:true,json:async () => ({
            page:[{id:1,state:1,status:'Neu',title:'A',mine:true},{id:2,state:4,status:'Wartend',title:'B'}],
            recent:[{id:2,state:4,status:'Wartend',title:'B'}],
        })});
    });
    await page.addStyleTag({path:require.resolve('../public/css/details.css')});
    await loadWorkspace(page, 'details');
    await page.click('.sp-queue-toggle');
    const parts = page.locator('.sp-list-part');
    await parts.first().locator('summary').click();
    await page.getByText('Suchergebnis · 1').waitFor();
    assert.deepEqual(await parts.last().locator('a small').allTextContents(),['#1']);
    for (const index of [0,1,2]) {
        await page.locator('.sp-queue-choice').nth(index).click();
        await page.locator('.sp-work-menu:popover-open button').nth(1).click();
    }
    assert.equal(await parts.first().locator('a:visible').count(),1);
    assert.equal(await parts.last().locator('a').count(),1);
    assert.equal(await page.locator('.sp-work-menu:visible').count(),0);
    assert.deepEqual(await page.locator('.sp-queue-choice').allTextContents(),['Mir zugewiesen','Status','Status']);
    const reset = page.locator('.sp-queue-control .sp-clear-choice');
    await reset.first().click();
    assert.equal(await parts.last().locator('a').count(),1);
    await parts.first().locator('summary').click();
    await page.getByText('Suchergebnis · 2').waitFor();
    assert.equal(await parts.last().locator('a').count(),2);
    assert.equal(await reset.count(),2);
    await reset.first().click();
    assert.equal(await parts.last().locator('details').count(),0);
    await reset.first().click();
    assert.equal(await reset.count(),0);
    assert.deepEqual(await page.locator('.sp-queue-choice').allTextContents(),['Filter','Gruppieren','Sortieren']);
});

test('worklist sorts numerically before grouping and restores the original GLPI order', async t => {
    const page = await openTicket(t);
    await page.evaluate(() => {
        const rows = [2,10,1,3].map(id => ({
            id, title:'Fall '+id, state:id === 10 ? 4 : 1, status:id === 10 ? 'Wartend' : 'Neu',
        }));
        window.fetch = async () => ({ok:true,json:async () => ({page:rows,recent:[]})});
    });
    await page.addStyleTag({path:require.resolve('../public/css/details.css')});
    await loadWorkspace(page, 'details');
    await page.click('.sp-queue-toggle');
    const results = page.locator('.sp-list-part').last();
    const ids = results.locator('a small');
    const choose = async (control, option) => {
        await page.getByRole('button',{name:control,exact:true}).click();
        await page.locator('.sp-work-menu:popover-open').getByText(option,{exact:true}).click();
    };
    await choose('Sortieren','Ticketnummer');
    assert.deepEqual(await ids.allTextContents(),['#10','#3','#2','#1']);
    await choose('Gruppieren','Status');
    const groups = results.locator('details summary');
    assert.deepEqual(await groups.allTextContents(),['Wartend · 1','Neu · 3']);
    await page.getByRole('button',{name:'Reihenfolge umkehren'}).click();
    assert.deepEqual(await groups.allTextContents(),['Neu · 3','Wartend · 1']);
    assert.deepEqual(await ids.allTextContents(),['#1','#2','#3','#10']);
    await page.locator('.sp-clear-choice').first().click();
    await page.locator('.sp-clear-choice').click();
    assert.deepEqual(await ids.allTextContents(),['#2','#10','#1','#3']);
});

test('a save retains worklist keyboard focus by ticket, not position', async t => {
    const page = await openTicket(t);
    await page.evaluate(() => {
        const rows = [2,3].map(id => ({id, title:'Fall '+id, state:1, status:'Neu'}));
        window.fetch = async () => ({ok:true,json:async () => ({page:rows.reverse(),recent:[]})});
    });
    await loadWorkspace(page, 'details');
    await page.click('.sp-queue-toggle');
    const results = page.locator('.sp-list-part').last();
    const refresh = () => page.locator('.sp-work').dispatchEvent('sp-ticket-saved');
    await results.locator('summary').focus();
    await page.keyboard.press('Tab');
    assert.equal(await results.locator('a:focus small').textContent(),'#3');
    await refresh();
    assert.deepEqual(await results.locator('a small').allTextContents(),['#2','#3']);
    const focused = {ticket:await results.locator('a:focus small').allTextContents()};
    await results.locator('summary').focus();
    await refresh();
    focused.section = await results.locator('summary:focus').count();
    await page.getByRole('button',{name:'Gruppieren',exact:true}).click();
    await page.locator('.sp-work-menu:popover-open').getByText('Status',{exact:true}).click();
    await results.locator('details summary').focus();
    await refresh();
    focused.group = await results.locator('details summary:focus').count();
    await page.locator('.sp-clear-choice').focus();
    await refresh();
    focused.clear = await page.locator('.sp-clear-choice:focus').count();
    await page.getByRole('searchbox').focus();
    await refresh();
    focused.search = await page.locator('input:focus').count();
    assert.deepEqual(focused,{ticket:['#3'],section:1,group:1,clear:1,search:1});
});

test('a save during the initial worklist load also refreshes the page', async t => {
    const page = await openTicket(t);
    await page.evaluate(() => {
        let title = 'Alt';
        window.fetch = async () => {
            const row = {id:1,title};
            if (title === 'Alt') {
                title = 'Neu';
                await new Promise(resolve => { window.finishFirst = resolve; });
            }
            return {ok:true,json:async () => ({page:[row],recent:[]})};
        };
    });
    await loadWorkspace(page, 'details');
    await page.click('.sp-queue-toggle');
    await page.evaluate(() => {
        document.querySelector('.sp-work').dispatchEvent(new Event('sp-ticket-saved'));
        finishFirst();
    });
    assert.equal(await page.locator('.sp-list-part a span').textContent(),'Neu');
});

test('worklist keeps the newest page and sort order when save responses arrive late', async t => {
    const page = await openTicket(t);
    await page.evaluate(() => {
        window.requests = [];
        window.fetch = () => new Promise(resolve => requests.push(title => resolve({
            ok:true, json:async () => ({page:[{id:1,title},{id:2,title:'B'}],recent:[]}),
        })));
    });
    await loadWorkspace(page, 'details');
    await page.click('.sp-queue-toggle');
    await page.evaluate(() => requests[0]('A'));
    await page.getByRole('button',{name:'Sortieren',exact:true}).click();
    await page.locator('.sp-work-menu:popover-open').getByText('Anliegen',{exact:true}).click();
    await page.evaluate(() => {
        const card = document.querySelector('.sp-work');
        card.dispatchEvent(new Event('sp-ticket-saved'));
        card.dispatchEvent(new Event('sp-ticket-saved'));
        requests[2]('Z');
    });
    const results = page.locator('.sp-list-part').last();
    await results.getByText('Z',{exact:true}).waitFor();
    await page.evaluate(() => requests[1]('AA'));
    assert.deepEqual(await results.locator('a span').allTextContents(),['B','Z']);
});

test('worklist search reveals collapsed results without replacing the saved preference', async t => {
    const page = await openTicket(t);
    await page.evaluate(() => {
        const row = {id:2,state:1,status:'Neu',title:'Drucker'};
        window.fetch = async () => ({ok:true,json:async () => ({page:[row],recent:[]})});
    });
    await loadWorkspace(page, 'details');
    await page.click('.sp-queue-toggle');
    const results = page.locator('.sp-list-part').last();
    await results.evaluate(part => new Promise(resolve => {
        part.addEventListener('toggle', resolve, {once:true});
        part.open = false;
    }));
    const search = page.getByRole('searchbox');
    await search.fill('Laptop');
    assert.equal(await results.locator('a').isVisible(), true);
    await search.fill('Drucker');
    assert.equal(await results.getByText('Drucker').isVisible(), true);
    await search.fill('');
    assert.equal(await results.locator('a').isVisible(), false);
});

test('worklist distinguishes matches already visible in recent visits from no matches', async t => {
    const page = await openTicket(t);
    await page.evaluate(() => {
        const row = {id:1,state:1,status:'Neu',title:'Drucker',free:true};
        window.fetch = async () => ({ok:true,json:async () => ({page:[row],recent:[row]})});
    });
    await loadWorkspace(page, 'details');
    await page.click('.sp-queue-toggle');
    const parts = page.locator('.sp-list-part');
    await parts.first().locator('summary').click();
    await page.getByText('Alle Treffer stehen oben.').waitFor();
    const search = page.getByRole('searchbox');
    await search.fill('Laptop');
    assert.equal(await parts.last().locator('p').textContent(),'Kein Treffer auf dieser Seite.');
    const link = parts.last().getByRole('link', {name:'In der Ticketübersicht suchen'});
    assert.equal(await link.getAttribute('target'), '_blank');
    await link.focus();
    const previous = await link.elementHandle();
    await page.locator('.sp-work').dispatchEvent('sp-ticket-saved');
    await previous.waitForElementState('hidden');
    assert.equal(await link.evaluate(node => node === document.activeElement), true);
    const query = async () => new URL(await link.getAttribute('href'), 'https://example.test').searchParams;
    assert.equal((await query()).get('criteria[2][value]'), 'Laptop');
    await search.fill('#4711');
    assert.equal((await query()).get('criteria[1][value]'), '4711');
    assert.equal((await query()).get('criteria[1][field]'), '2');
    assert.equal(await parts.first().locator('a').count(),1);
    await search.fill('  DRUCK  ');
    assert.equal(await parts.last().locator('p').textContent(),'Alle Treffer stehen oben.');
    await parts.first().locator('summary').click();
    await parts.last().locator('a[aria-current=page]').waitFor();
});
