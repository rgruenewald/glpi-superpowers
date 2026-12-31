const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');
const {PNG} = require('pngjs');

async function surface(t) {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({viewport: {width: 320, height: 480}, reducedMotion: 'reduce'});
    await page.setContent(
        '<style>*{box-sizing:border-box}html{--tblr-bg-surface:white;--tblr-body-color:black;--tblr-border-color:gray}' +
        'html[data-bs-theme=dark]{--tblr-bg-surface:#232d3e;--tblr-body-color:white}.d-flex{display:flex}</style>' +
        '<div id="superpowers-settings"><div class="sp-tiles"><article class="card"><h3>' +
        '<a href="#" class="d-flex">BenachrichtigungseinstellungenFürOrganisationseinheiten<span class="badge">Aktiv</span></a>' +
        '</h3><button class="sp-switch" role="switch" aria-checked="true"><span></span></button></article></div></div>' +
        '<div class="sp-entity-choices" popover><button>Support</button></div><dialog id="native">Native</dialog>');
    for (const sheet of ['tiles', 'modules', 'overview', 'quick-actions', 'details', 'superpowers']) {
        await page.addStyleTag({path: require.resolve('../public/css/' + sheet + '.css')});
    }
    return page;
}

test('native ticket controls stay visible before workspace scripts, even if they never run', async t => {
    const page = await surface(t);
    await page.evaluate(() => {
        document.head.insertAdjacentHTML('beforeend', '<meta name="ticketworkspace-overview" data-list="1"><meta name="sp-ticket-details">');
        document.body.innerHTML = '<div class="page-body"><div class="search_page"><div class="search-container" data-glpi-search-container><button>Search</button></div></div></div>'
            + '<div id="navigationheader">Ticket</div><div class="card-tabs"><nav id="tabspanel"><button>Tab</button></nav></div>';
    });
    for (const width of [1440, 360]) {
        await page.setViewportSize({width, height:800});
        for (const dark of ['0','1']) {
            await page.evaluate(value => document.documentElement.dataset.glpiThemeDark = value, dark);
            assert.deepEqual(await page.locator('.search-container,#navigationheader,#tabspanel').evaluateAll(nodes =>
                nodes.map(node => getComputedStyle(node).visibility)), ['visible','visible','visible']);
            assert.equal(await page.locator('.page-body').evaluate(node => getComputedStyle(node).paddingLeft), '8px');
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        }
    }
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('button:focus').textContent(), 'Search');
});

test('ticket startup reserves the sidebar grip and the detail page gutter', async t => {
    const page = await surface(t);
    await page.setViewportSize({width:1440,height:900});
    await page.evaluate(() => {
        document.head.insertAdjacentHTML('beforeend', '<meta name="ticketworkspace-overview" data-list="1">');
        document.body.innerHTML = '<div class="search_page" style="display:flex"><aside class="saved-searches-panel ticket d-none" hidden></aside>'
            + '<div data-glpi-search-container><button>Search</button></div></div>';
    });
    const reserved = () => page.locator('.search_page').evaluate(node => getComputedStyle(node, '::before').width);
    assert.equal(await reserved(), '248px');
    await page.locator('.search_page').evaluate(node => node.classList.add('sp-ticket-grid'));
    assert.notEqual(await reserved(), '248px');
    await page.evaluate(() => {
        document.head.insertAdjacentHTML('beforeend', '<meta name="sp-ticket-details">');
        document.body.innerHTML = '<div class="page-body" style="margin:24px;padding:16px"><div class="container-fluid" style="padding:16px"><div id="navigationheader">Ticket</div></div></div>';
    });
    const position = () => page.locator('#navigationheader').evaluate(node => node.getBoundingClientRect().top);
    const before = await position();
    await page.locator('.container-fluid').evaluate(node => node.insertAdjacentHTML('beforeend', '<div class="sp-work"></div>'));
    assert.equal(await position(), before);
});

test('sidebar startup uses saved width and visibility only on desktop', async t => {
    const page = await surface(t);
    await page.route('https://glpi.invalid/front/ticket.php', route => route.fulfill({contentType:'text/html', body:
        '<meta name="ticketworkspace-overview" data-list="1"><div class="search_page" style="display:flex">' +
        '<aside class="saved-searches-panel ticket d-none"><div id="itemtype-filtered"></div></aside>' +
        '<div data-glpi-search-container><div class="search-display-data"><button class="show-saved-searches" data-itemtype="Ticket"></button></div></div></div>'}));
    for (const [width,visibility,stored,settings,expected] of [
        [1440,'closed',330,{},40], [1440,'open',330,{},338], [1080,'open',550,{},1080 * .34 + 8],
        [1080,null,330,{},40], [1440,'closed',330,{visibility:false,width:false},248], [390,'open',330,{},0],
    ]) {
        await page.setViewportSize({width,height:800});
        await page.goto('https://glpi.invalid/front/ticket.php');
        await page.addStyleTag({path:require.resolve('../public/css/overview.css')});
        await page.addStyleTag({content:'body{margin:0}.d-none{display:none!important}*{box-sizing:border-box}'});
        await page.evaluate(([visibility, stored, sidebar]) => {
            const key = 'ticketworkspace..7.sidebar';
            if (visibility) localStorage.setItem(key, visibility);
            else localStorage.removeItem(key);
            localStorage.setItem(key+'.width', stored);
            document.querySelector('meta').content = JSON.stringify({user:7,sidebar});
            document.querySelector('.search_page').style.width = '100%';
        }, [visibility,stored,settings]);
        await page.addScriptTag({path:require.resolve('../public/js/overview-sidebar.js')});
        const left = () => page.locator('[data-glpi-search-container]').evaluate(node => node.getBoundingClientRect().left);
        const before = await left();
        await require('./workspace-assets.cjs').loadWorkspace(page, 'overview');
        assert.equal(await page.locator('.sp-sidebar-rail').count(), 1);
        assert.equal(await left(), before, width + ' ' + visibility);
        assert.ok(Math.abs(before - expected) < .02, width + ' ' + visibility);
    }
});

function luminance(png, x) {
    const offset = (Math.floor(png.height / 2) * png.width + x) * 4;
    return [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
        const v = png.data[offset + i] / 255;
        return sum + weight * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    }, 0);
}

test('switch thumbs, edges and on/off tracks contrast on GLPI light and dark surfaces', async t => {
    const page = await surface(t);
    await page.evaluate(() => {
        const control = '<label class="form-switch"><input type="checkbox" class="form-check-input"></label>';
        document.body.innerHTML = '<div id="superpowers-settings"><button class="sp-switch" aria-checked="false"><span></span></button>' +
            control + '</div><div class="superpowers-compose">' + control + '</div>' + control;
    });
    await page.addStyleTag({content: 'button,label{display:block;width:48px;padding:6px;border:0;background:var(--tblr-bg-surface)}input{margin:0}'});
    assert.equal(await page.locator('body > label input').evaluate(e => getComputedStyle(e).appearance), 'auto');
    const contrast = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    for (const [mode, primary] of [['light', '#fec95c'], ['dark', '#fec95c'], ['dark', '#585957'], ['light', '#fff']]) {
        await page.evaluate(([mode, primary]) => {
            document.documentElement.dataset.bsTheme = mode;
            document.documentElement.style.setProperty('--tblr-primary', primary);
        }, [mode, primary]);
        for (const control of await page.locator('.sp-switch, div > label').all()) {
            const tracks = [];
            for (const on of [false, true]) {
                await control.evaluate((e, on) => {
                    if (e.matches('button')) e.setAttribute('aria-checked', String(on));
                    else e.firstChild.checked = on;
                }, on);
                const png = PNG.sync.read(await control.screenshot());
                const left = luminance(png, 16), right = luminance(png, 32);
                assert.ok(contrast(left, right) >= 3, 'thumb against track');
                assert.ok(contrast(luminance(png, 6), luminance(png, 2)) >= 3, 'edge against surface');
                tracks.push(on ? left : right);
            }
            assert.ok(contrast(...tracks) >= 3, 'track changes and thumb moves');
        }
    }
});

test('module tiles wrap long labels and keep keyboard focus without switch motion', async t => {
    const page = await surface(t);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const state = await page.locator('.sp-switch').evaluate(el => [
        el.matches(':focus-visible'), getComputedStyle(el).outlineWidth, getComputedStyle(el.firstChild).transitionDuration,
    ]);
    assert.deepEqual(state, [true, '2px', '0s']);
});

test('palette names wrap inside their selectable card and spam filters keep a keyboard target', async t => {
    const page = await surface(t);
    await page.addStyleTag({path: require.resolve('../public/css/brand-editor.css')});
    await page.locator('#superpowers-settings').evaluate(root => {
        root.innerHTML = '<div id="sp-brand-editor"><div class="sp-pictures sp-palettes">' +
            '<div class="sp-picture sp-palette"><label><input type="radio" name="light" checked>' +
            '<span>Benachrichtigungsübersichtsfarbschema</span></label></div></div></div>';
        root.insertAdjacentHTML('afterend', '<section id="sp-spam-management"><div class="d-flex">' +
            '<details><summary aria-label="Filter"><i style="width:16px;height:16px"></i></summary>' +
            '<input type="search"></details></div></section>');
    });
    assert.ok(await page.locator('.sp-picture').evaluate(el => el.scrollWidth <= el.clientWidth));
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('.sp-picture').evaluate(el => getComputedStyle(el).outlineWidth), '2px');
    await page.keyboard.press('Tab');
    const box = await page.locator('summary').boundingBox();
    assert.ok(box.width >= 24 && box.height >= 24);
    await page.keyboard.press('Enter');
    assert.ok(await page.getByRole('searchbox').isVisible());
});

test('GLPI core dark palettes activate the workspace dark ink without Bootstrap attributes', async t => {
    const page = await surface(t);
    await page.evaluate(() => {
        document.documentElement.dataset.glpiThemeDark = '1';
        document.body.insertAdjacentHTML('beforeend', '<div class="sp-work"></div>');
    });
    assert.equal(await page.locator('.sp-work').evaluate(el => getComputedStyle(el).getPropertyValue('--sp-info-fg').trim()), '#aed6ff');
});

test('dialogs stay opaque, scroll locally and leave native dialogs alone', async t => {
    const page = await surface(t);
    for (const theme of ['light', 'dark']) {
        const result = await page.evaluate(mode => {
            document.documentElement.dataset.bsTheme = mode;
            return ['sp-transfer-dialog', 'sp-disable-dialog', 'sp-save-dialog', 'sp-question', 'sp-quick-dialog', 'sp-template-browser'].map(name => {
                const dialog = document.createElement('dialog');
                dialog.className = name;
                dialog.textContent = 'Nordlicht'.repeat(300);
                document.body.append(dialog);
                dialog.showModal();
                const style = getComputedStyle(dialog);
                const values = [style.borderRadius, style.backgroundColor, style.backdropFilter,
                    dialog.scrollWidth <= dialog.clientWidth, dialog.clientHeight < dialog.scrollHeight];
                dialog.close();
                dialog.remove();
                return values;
            });
        }, theme);
        for (const values of result) {
            assert.deepEqual(values, ['16px', theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(35, 45, 62)', 'none', true, true]);
        }
    }
    assert.equal(await page.locator('#native').evaluate(el => getComputedStyle(el).getPropertyValue('--sp-surface')), '');
});

test('glass belongs to floating menus only and respects transparency and contrast preferences', async t => {
    const page = await surface(t);
    await page.evaluate(() => {
        document.body.insertAdjacentHTML('beforeend', '<div class="sp-work"><div class="sp-work-menu card sp-glass-tile" popover></div></div>');
        document.querySelector('.sp-work-menu').showPopover();
    });
    const workMenu = page.locator('.sp-work-menu');
    assert.deepEqual(await workMenu.evaluate(el => {
        const style = getComputedStyle(el);
        return [style.backgroundImage, style.borderRadius, style.backgroundColor.includes('0.94')];
    }), ['none', '12px', true]);
    await workMenu.evaluate(el => el.hidePopover());
    const menu = page.locator('.sp-entity-choices');
    await menu.evaluate(el => el.showPopover());
    const filter = el => getComputedStyle(el).backdropFilter;
    assert.match(await menu.evaluate(filter), /blur/);
    assert.equal(await page.locator('.sp-tiles .card').evaluate(filter), 'none');
    const session = await page.context().newCDPSession(page);
    for (const [name, value] of [['prefers-reduced-transparency', 'reduce'], ['prefers-contrast', 'more'], ['forced-colors', 'active']]) {
        await session.send('Emulation.setEmulatedMedia', {features: [{name, value}]});
        assert.equal(await menu.evaluate(filter), 'none', name);
    }
});
