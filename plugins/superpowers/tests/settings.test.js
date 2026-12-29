const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { chromium } = require('playwright');

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => browser?.close());

async function open(t, html) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    t.after(() => page.close());
    page.setDefaultTimeout(3000);
    await page.setContent('<main id="superpowers-settings">' + html + '</main>');
    await page.evaluate(() => {
        window.sent = [];
        window.fetch = async (_, { body }) => {
            window.sent.push(Object.fromEntries(body));
            return new Response(JSON.stringify({ saved: true }));
        };
    });
    for (const script of ['search-groups.js','modules.js','autosave.js','settings.js']) {
        await page.addScriptTag({path: require.resolve('../public/js/' + script)});
    }
    return page;
}
const canLeave = page => page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
const saved = page => page.waitForSelector('#sp-save-status.bg-success');

test('native shortcuts reuse authorized GLPI actions without adding missing controls', async t => {
    const page = await open(t, '<div id="itil-footer"><span data-pin-native="solution validation"></span>' +
        '<div class="main-actions"><button class="dropdown-toggle-split"></button><ul class="dropdown-menu">' +
        '<li><a class="dropdown-item answer-action action-solution" data-bs-target="#new-ITILSolution-block">Solve</a></li>' +
        '<li><a class="dropdown-item answer-action action-task">Task</a></li></ul></div></div>');
    await page.addScriptTag({path: require.resolve('../public/js/ticket-timeline.js')});
    await page.waitForSelector('.main-actions > .btn.action-solution');
    assert.equal(await page.locator('.action-solution').count(), 1);
    assert.equal(await page.locator('.action-validation').count(), 0);
    assert.equal(await page.locator('.dropdown-menu .action-task').count(), 1);
});

test('keyboard focus follows the edited notification switch across preference refreshes', async t => {
    const page = await open(t, '<form data-autosave data-sp-preferences><table>' + [0,4].map(id =>
        '<tr><td><input type="checkbox" name="prefs['+id+'][notify_new]"></td>' +
        '<td><input type="checkbox" name="prefs['+id+'][notify_assignment]"></td></tr>').join('') + '</table></form>');
    await page.evaluate(() => {
        window.fetch = async () => {
            const form = document.querySelector('form').cloneNode(true);
            form.inert = false;
            for (const input of form.elements) input.defaultChecked = input.checked;
            return new Response(JSON.stringify({saved:true, preferences:form.outerHTML}));
        };
    });
    for (const id of [0,4]) {
        const name = 'prefs['+id+'][notify_assignment]';
        await page.locator('[name="'+name+'"]').press('Space');
        await saved(page);
        assert.equal(await page.evaluate(() => document.activeElement.name), name);
    }
});

test('a delayed preference refresh does not steal focus from outside the form', async t => {
    const page = await open(t, '<form data-autosave data-sp-preferences><table><tr><td>' +
        '<input type="checkbox" name="prefs[4][notify]"></td></tr></table></form><button id="outside">Outside</button>');
    await page.evaluate(() => {
        const preferences = document.querySelector('form').outerHTML;
        window.fetch = () => new Promise(resolve => { window.finish = () => resolve(Response.json({saved:true, preferences})); });
    });
    await page.locator('input').press('Space');
    await page.focus('#outside');
    await page.evaluate(() => window.finish());
    await saved(page);
    assert.equal(await page.locator('#outside:focus').count(), 1);
});

test('notification autosave submits one baseline, refreshes presets and preserves conflicting edits', async t => {
    const page = await open(t, '<details open><form data-sp-presets><input name="entity_scope" value="scope" type="hidden">' +
        '<input type="hidden" name="original" value="0:10000,4:00000"><input name="entities[]" value="4" type="checkbox" checked></form></details>' +
        '<form data-autosave data-sp-preferences><input type="hidden" name="original" value="0:10000,4:00000"><table>' +
        [0,4].map(id => '<tr data-entity="'+id+'"><td><input type="checkbox" name="prefs['+id+'][notify_new]" value="1"></td></tr>').join('') +
        '</table></form>');
    await page.evaluate(() => {
        const preferences = document.querySelector('main').innerHTML.replaceAll('0:10000,4:00000', '0:11000,4:01000');
        window.fetch = async (_, {body}) => {
            window.sent.push(Object.fromEntries(body));
            if (sent.length === 1) {
                // Do not replace the row before Playwright has confirmed the click.
                await new Promise(resolve => { window.completeSave = resolve; });
                return Response.json({saved:true, preferences});
            }
            return Response.json({saved:false, message:'Reload before saving.'});
        };
    });
    await page.locator('tr input').first().check();
    await page.evaluate(() => window.completeSave());
    await saved(page);
    assert.equal(await page.locator('details[open] [name=original]').inputValue(), '0:11000,4:01000');
    assert.equal(await page.locator('details input:checked').count(), 1);
    await page.locator('tr input').last().check();
    await page.waitForSelector('#sp-save-status.bg-danger');
    assert.match(await page.locator('#sp-save-status').textContent(), /Reload before saving/);
    assert.equal(await page.locator('tr input').last().isChecked(), true);
    assert.equal(await canLeave(page), false);
    assert.deepEqual(await page.evaluate(() => sent.map(s => s.original)), ['0:10000','4:01000']);
});

test('reversing a notification after a lost response keeps explicit intent across retries', async t => {
    const page = await open(t, '<form data-autosave data-sp-preferences><input type="hidden" name="original" value="0:10000">' +
        '<table><tr data-entity="0"><td><input type="checkbox" name="prefs[0][notify_new]" value="1">' +
        '<input type="checkbox" name="prefs[0][notify_assignment]" value="1"></td></tr></table></form>');
    await page.evaluate(() => {
        const preferences = document.querySelector('form').outerHTML;
        window.fetch = async (_, {body}) => {
            window.sent.push(Object.fromEntries(body));
            if (window.sent.length < 3) throw new TypeError('Response lost');
            return Response.json({saved:true, preferences});
        };
    });
    const toggle = page.getByRole('checkbox').first();
    await toggle.check();
    await page.waitForSelector('#sp-save-status.bg-danger');
    await toggle.uncheck();
    await page.waitForSelector('#sp-save-status.bg-danger');
    // The successful response replaces the form during the click.
    await page.getByRole('checkbox').last().click();
    await saved(page);
    const sent = await page.evaluate(() => window.sent);
    assert.equal(sent.length, 3);
    assert.equal(sent[0]['prefs[0][notify_new]'], '1');
    for (const data of sent.slice(1)) {
        assert.equal(data.original, '0:10000');
        assert.equal(data['prefs[0][notify_new]'], undefined);
        assert.equal(data['prefs[0][edited][notify_new]'], '1');
    }
    assert.equal(sent[1]['prefs[0][edited][notify_assignment]'], undefined);
});

test('failed preferences block other entities until the failed row is saved', async t => {
    const page = await open(t, '<form data-autosave data-sp-preferences><table>' + [1,2].map(n =>
        '<tr><td><input type="checkbox" name="prefs['+n+'][notify]"></td></tr>').join('') + '</table></form>');
    await page.evaluate(() => {
        window.fetch = async (_, {body}) => {
            window.sent.push(Object.fromEntries(body));
            return new Response(JSON.stringify({saved: window.sent.length > 1, preferences:document.querySelector('form').outerHTML}));
        };
    });
    await page.locator('input').first().check();
    await page.waitForSelector('#sp-save-status.bg-danger');
    assert.equal(await page.locator('tr').last().evaluate(row => row.inert), true);
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend','<form data-sp-presets></form>'));
    const canApply = () => page.locator('[data-sp-presets]').evaluate(form =>
        form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
    assert.equal(await canApply(), false);
    await page.getByRole('button', {name:'Retry'}).click();
    await saved(page);
    assert.equal(await page.locator('tr').last().evaluate(row => row.inert), false);
    assert.equal(await canApply(), true);
    assert.deepEqual(await page.evaluate(() => window.sent.map(s => s['prefs[1][notify]'])), ['on', 'on']);
});

test('each GLPI standard switch reveals empty profiles in the viewport before saving', async t => {
    for (const [feature, name, value] of [
        ['navigation','menu_source','custom'], ['logo','logo','tickets'], ['landing','landing','1'],
        ['overview','overview','1'], ['details','details','1'], ['knowledge','article_view','1'],
    ]) {
        const page = await open(t, '<form data-autosave class="sp-detail"><input name="'+name+'" type="radio" value="0" checked>' +
            '<input name="'+name+'" type="radio" value="'+value+'"><div style="height:740px"></div>' +
            '<details class="sp-profiles" data-feature="'+feature+'" data-depends="'+name+'">' +
            '<summary><output data-profile-count></output></summary><div style="height:250px"></div>' +
            '<input type="checkbox" form="profiles" name="profiles[]" value="4"></details></form>' +
            '<form id="profiles" data-autosave hidden></form>');
        await page.check('[value="'+value+'"]');
        assert.equal(await page.locator('details').evaluate(el => el.open), true, feature);
        assert.equal(await page.locator('[value="4"]').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight), true, feature);
        assert.equal(await page.evaluate(() => sent.length), 0);
        await page.close();
    }
});

test('new landing page waits for a profile without disabling navigation', async t => {
    const page = await open(t, '<form data-autosave class="sp-detail"><input name="landing" type="radio" value="0" checked>' +
        '<input name="landing" type="radio" value="1"><details class="sp-profiles" data-feature="landing" data-depends="landing">' +
        '<summary><output data-profile-count></output></summary><input type="checkbox" form="profiles" name="profiles[]" value="4"></details></form>' +
        '<form id="profiles" data-autosave hidden><input name="feature" value="landing"></form>');
    await page.check('[value="1"]');
    assert.equal(await page.evaluate(() => sent.length), 0);
    assert.equal(await page.isVisible('[value="4"]'), true);
    assert.equal(await canLeave(page), false);
    await page.check('[value="0"]');
    assert.equal(await canLeave(page), true);
    assert.equal(await page.evaluate(() => sent.length), 0);
    await page.check('[value="1"]');
    await page.check('[value="4"]');
    await saved(page);
    assert.deepEqual(await page.evaluate(() => sent), [{landing:'1','setup_profiles[landing][]':'4',inline_save:'1'}]);
    await page.uncheck('[value="4"]');
    await saved(page);
    assert.deepEqual(await page.evaluate(() => sent[1]), {feature:'landing',inline_save:'1'});
});

test('first knowledge profile keeps keyboard focus after a delayed save unless focus moved', async t => {
    for (const move of [false, true]) {
        const page = await open(t, '<form data-autosave class="sp-detail"><input name="article_view" type="radio" value="0" checked>' +
            '<input name="article_view" type="radio" value="1"><details class="sp-profiles" data-feature="knowledge" data-depends="article_view">' +
            '<summary><output data-profile-count></output></summary><input type="checkbox" form="profiles" name="profiles[]" value="4"></details></form>' +
            '<form id="profiles" data-autosave hidden></form><button id="outside">Outside</button>');
        await page.evaluate(() => {
            window.fetch = () => new Promise(resolve => { window.finish = () => resolve(Response.json({saved:true})); });
        });
        await page.check('[value="1"]');
        await page.locator('[value="4"]').press('Space');
        await page.waitForSelector('form[inert]');
        if (move) await page.focus('#outside');
        await page.evaluate(() => window.finish());
        await saved(page);
        assert.equal(await page.locator(move ? '#outside:focus' : '[value="4"]:focus').count(), 1);
    }
});

test('truncating the initial profile selection also removes the complete marker', async t => {
    const page = await open(t, '<form data-autosave class="sp-detail"><input name="landing" type="radio" value="0" checked>' +
        '<input name="landing" type="radio" value="1"><details class="sp-profiles" data-feature="landing" data-depends="landing">' +
        '<summary><output data-profile-count></output></summary><input type="checkbox" form="profiles" name="profiles[]" value="4"></details>' +
        '<input type="hidden" name="complete" value="1"></form><form id="profiles" data-autosave hidden></form>');
    await page.check('[value="1"]');
    await page.check('[value="4"]');
    await saved(page);
    const fields = await page.evaluate(() => Object.keys(sent[0]));
    assert.ok(fields.includes('setup_profiles[landing][]'));
    assert.equal(fields.at(-1), 'complete', fields.join(', '));
});

test('reset dialog uses translated labels, not keywords in the message', async t => {
    const page = await open(t, '<form data-autosave><input type="checkbox" name="profiles[]" checked></form>');
    await page.evaluate(() => {
        window.fetch = async () => Response.json({saved:false, confirmDisable:'feature:landing',
            confirmTitle:'Startseite zurücksetzen?', confirmAction:'Zurücksetzen', message:'Es gilt wieder der GLPI-Standard.'});
    });
    await page.uncheck('input');
    assert.equal(await page.locator('dialog h3').innerText(), 'Startseite zurücksetzen?');
    assert.equal(await page.locator('dialog [value=disable]').innerText(), 'Zurücksetzen');
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog', {state:'detached'});
    assert.equal(await page.isChecked('input'), true);
});

test('cancelling a queued branding reset leaves the last saved shape on the live page', async t => {
    const page = await open(t, '<meta name="sp-branding" content=\'{"shape":"rounded"}\'>' +
        '<form data-autosave><input type="radio" name="shape" value="rounded" checked>' +
        '<input type="radio" name="shape" value="circle"><input type="radio" name="shape" value="rectangle"></form>');
    await page.addScriptTag({path:require.resolve('../public/js/branding.js')});
    await page.evaluate(() => {
        window.fetch = async (_, {body}) => Response.json(body.get('shape') === 'circle'
            ? {saved:true, branding:{shape:'circle'}}
            : {saved:false, confirmDisable:'interface', message:'Disable Navigation?'});
        document.querySelector('[value=circle]').click();
        document.querySelector('[value=rectangle]').click();
    });
    await page.getByRole('button', {name:'Cancel'}).click();
    await page.waitForSelector('dialog', {state:'detached'});
    assert.equal(await page.isChecked('[value=circle]'), true);
    assert.equal(await page.getAttribute('html', 'data-sp-shape'), 'circle');
});

test('cancelling logo removal restores the saved preview and keeps the logo on the next save', async t => {
    const page = await open(t, '<form data-autosave><div id="sp-brand-editor" data-logo="b2xk" data-standard="standard.png">' +
        '<div class="sp-card"><div id="sp-logo-drop"></div></div><input id="sp-upload" type="file">' +
        '<input type="hidden" name="logo_action" value="keep"><input type="hidden" name="logo_png">' +
        '<input type="radio" name="light" value="default" checked><input type="radio" name="light" value="custom">' +
        '<input id="sp-logo-url"><div id="sp-link-panel"></div><span id="sp-url-error"></span><span id="sp-image-error"></span>' +
        ['sp-clear-logo','sp-choose','sp-link-toggle','sp-import-logo'].map(id => '<button type="button" id="'+id+'"></button>').join('') +
        '</div></form>');
    await page.addScriptTag({path:require.resolve('../public/js/brand-editor.js')});
    await page.evaluate(() => {
        window.fetch = async (_, {body}) => {
            window.sent.push(Object.fromEntries(body));
            if (body.get('logo_action') === 'remove' && body.get('light') === 'default') {
                return Response.json({saved:false, confirmDisable:'interface', message:'Disable module?'});
            }
            return Response.json({saved:true, branding:{image:'bmV3'}});
        };
        const form = document.querySelector('form');
        form.elements.logo_png.value = 'bmV3';
        form.elements.logo_action.value = 'replace';
        form.elements.logo_action.dispatchEvent(new Event('change', {bubbles:true}));
    });
    await saved(page);
    await page.click('#sp-clear-logo');
    await page.getByRole('button', {name:'Cancel'}).click();
    await page.waitForSelector('dialog', {state:'detached'});
    assert.equal(await page.inputValue('[name=logo_action]'), 'keep');
    assert.equal(await page.inputValue('[name=logo_png]'), '');
    assert.equal(await page.getAttribute('#sp-brand-editor','data-preview'), 'data:image/png;base64,bmV3');
    await page.check('[value=custom]');
    await saved(page);
    assert.deepEqual(await page.evaluate(() => sent.map(x => x.logo_action)), ['replace','remove','keep']);
});

test('implicit shutdown can be cancelled or confirmed without losing other edits', async t => {
    const page = await open(t, '<form id="profiles" data-autosave></form><div class="sp-profiles">' +
        '<output data-profile-count></output><input form="profiles" type="checkbox" name="profiles[]" value="4" checked></div>');
    await page.evaluate(() => {
        window.fetch = async (_, {body}) => {
            window.sent.push(Object.fromEntries(body));
            return Response.json(body.has('confirm_disable') ? {saved:true} :
                {saved:false, confirmDisable:'interface', message:'Disable Navigation?'});
        };
    });
    await page.uncheck('input');
    await page.getByRole('button', {name:'Cancel'}).click();
    await page.waitForSelector('dialog', {state:'detached'});
    assert.equal(await page.isChecked('input'), true);
    assert.equal(await page.locator('output').innerText(), '1 / 1');
    assert.equal(await canLeave(page), true);
    await page.uncheck('input');
    await page.getByRole('button', {name:'Save and disable'}).click();
    await saved(page);
    assert.deepEqual(await page.evaluate(() => sent.map(x => x.confirm_disable || '-')), ['-', '-', 'interface']);
});

test('cancelling a queued notification shutdown restores the accepted template and edit link', async t => {
    const page = await open(t, '<form data-autosave><div>' +
        '<select data-agent-template name="templates[notify_new]"><option>1</option><option>2</option><option>3</option></select>' +
        '<a data-edit-template="edit?id=" href="edit?id=1">Edit</a></div>' +
        '<input type="checkbox" name="recipients[]" value="4" checked></form>');
    await page.evaluate(() => {
        window.fetch = async (_, {body}) => {
            window.sent.push(Object.fromEntries(body));
            if (!body.has('recipients[]')) return Response.json({saved:false, confirmDisable:'notifications'});
            await new Promise(resolve => { window.finishSave = resolve; });
            return Response.json({saved:true});
        };
    });
    await page.selectOption('select', '2');
    await page.selectOption('select', '3');
    await page.uncheck('input');
    await page.evaluate(() => finishSave());
    await page.getByRole('button', {name:'Cancel'}).click();
    await page.waitForSelector('dialog', {state:'detached'});
    assert.deepEqual(await page.evaluate(() => sent.map(data => data['templates[notify_new]'])), ['2', '3']);
    assert.equal(await page.isChecked('input'), true);
    assert.equal(await page.inputValue('select'), '2');
    assert.equal(await page.getAttribute('a', 'href'), 'edit?id=2');
    assert.equal(await canLeave(page), true);
});

test('a confirmed profile reset updates the form even when a draft prevents reload', async t => {
    const page = await open(t, '<form data-autosave class="sp-detail">' +
        '<input type="radio" name="overview" value="1" checked><input type="radio" name="overview" value="0">' +
        '<details open class="sp-profiles" data-feature="overview" data-depends="overview"><summary><output data-profile-count></output></summary>' +
        '<input form="profiles" name="profiles[]" value="5" type="checkbox" checked></details>' +
        '<fieldset data-depends="overview"><textarea id="sp-searches" name="searches">{}</textarea></fieldset>' +
        '<button data-save-json></button></form><form id="profiles" data-autosave hidden><input name="feature" value="overview"></form>');
    await page.evaluate(() => {
        window.fetch = async (_, {body}) => Response.json(body.has('confirm_disable') ? {saved:true} :
            {saved:false, confirmDisable:'feature:overview', confirmAction:'Reset', message:'Reset overview?'});
    });
    await page.fill('textarea', 'draft');
    await page.uncheck('[value="5"]');
    await page.getByRole('button', {name:'Reset'}).click();
    await page.waitForSelector('[data-saving]', {state:'detached'});
    assert.equal(await page.isChecked('[value="0"]'), true);
    assert.equal(await page.isVisible('fieldset'), false);
    assert.equal(await page.inputValue('textarea'), 'draft');
    assert.equal(await canLeave(page), false);
    await page.check('[value="1"]');
    assert.equal(await page.isVisible('[value="5"]'), true);
    assert.equal(await page.inputValue('textarea'), 'draft');
});

test('Escape restores the previous view, dependent controls and unsaved search text', async t => {
    const page = await open(t, '<form data-autosave class="sp-detail">' +
        '<input type="radio" name="overview" value="1" checked><input type="radio" name="overview" value="0">' +
        '<fieldset data-depends="overview"><textarea id="sp-searches" name="searches">{}</textarea></fieldset>' +
        '<button data-save-json></button></form>');
    await page.evaluate(() => {
        window.fetch = async () => Response.json({saved:false, confirmDisable:'workspace', message:'Disable Workspace?'});
    });
    await page.fill('textarea', 'draft');
    await page.check('[value="0"]');
    await page.waitForSelector('dialog');
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog', {state:'detached'});
    assert.equal(await page.isChecked('[value="1"]'), true);
    assert.equal(await page.isVisible('fieldset'), true);
    assert.equal(await page.inputValue('textarea'), 'draft');
    assert.equal(await canLeave(page), false);
});

test('navigation warns when empty and reloads only when the current profile changes', async t => {
    const page = await open(t, '<form data-autosave><div class="sp-profiles" data-feature="navigation">' +
        '<output data-profile-count></output><input type="checkbox" name="profiles[]" value="7">' +
        '<input type="checkbox" name="profiles[]" value="4" data-current-profile></div></form>');
    const counter = page.locator('output');
    assert.match(await counter.innerText(), /Select a profile/);
    assert.equal(await counter.evaluate(node => node.classList.contains('sp-profile-warning')), true);
    await page.check('[value="7"]');
    await saved(page);
    assert.equal(await counter.innerText(), '1 / 2');
    assert.equal(await counter.evaluate(node => node.classList.contains('sp-profile-warning')), false);
    // Reload replaces the checkbox before Playwright can re-read its checked state.
    await Promise.all([page.waitForNavigation(), page.click('[value="4"]')]);
});

test('autosave restores open profile panels and keyboard focus only on its own reload', async t => {
    const page = await browser.newPage();
    t.after(() => page.close());
    page.setDefaultTimeout(3000);
    await page.route('http://settings.test/', route => route.fulfill({contentType:'text/html', body:
        '<main id="superpowers-settings"><form data-autosave>' +
        '<details class="sp-profiles" data-feature="navigation"><summary>Profiles</summary>' +
        '<output data-profile-count></output><input name="profiles[]" value="4" type="checkbox" data-current-profile></details>' +
        '<details id="sp-advanced"><summary>Advanced</summary></details></form></main>' +
        '<script>window.fetch = async () => Response.json({saved:true})</script>'}));
    const init = () => page.addScriptTag({path: require.resolve('../public/js/autosave.js')});
    await page.goto('http://settings.test/');
    await init();
    await page.locator('summary').first().click();
    await page.locator('summary').last().click();
    await page.focus('input');
    await Promise.all([page.waitForEvent('load'), page.keyboard.press('Space')]);
    await init();
    assert.equal(await page.locator('details[open]').count(), 2);
    assert.equal(await page.locator('input:focus').count(), 1);
    await page.reload();
    await init();
    assert.equal(await page.locator('details[open]').count(), 0);
});

test('template reset uses the entity fallback and saves zero through autosave', async t => {
    const page = await open(t,
        '<section data-mail-panel="templates"><form data-entity-filter><input name="entity_search"><div data-pages></div></form>' +
        '<div data-entity-rows>' + ['No template', 'Inherit from parent'].map((label, index) =>
            '<form data-autosave data-template="0"><input type="hidden" name="assignment_entities_id" value="' + index + '">' +
            '<div><select name="notificationtemplates_id"><option value="0">' + label + '</option>' +
            '<option value="7">Ticket</option></select></div></form>').join('') + '</div></section>');
    const child = page.locator('select').last();
    await child.selectOption('7');
    await saved(page);
    const reset = page.getByRole('button', {name:'Inherit from parent'});
    assert.equal(await reset.isVisible(), true);
    await reset.click();
    await saved(page);
    assert.equal(await child.inputValue(), '0');
    assert.equal(await reset.isVisible(), false);
    assert.deepEqual(await page.evaluate(() => sent.map(s => [s.assignment_entities_id, s.notificationtemplates_id])),
        [['1','7'], ['1','0']]);
    await page.locator('select').first().selectOption('7');
    assert.equal(await page.getByRole('button', {name:'No template'}).isVisible(), true);
});

test('layout reload waits for failed saves to be retried', async t => {
    const page = await open(t, '<form data-autosave><input name="header_mode" type="checkbox"></form>');
    await page.evaluate(() => {
        const success = window.fetch;
        window.fetch = async () => {
            window.fetch = success;
            return new Response(JSON.stringify({ saved: false }));
        };
    });
    await page.check('[name=header_mode]');
    await page.waitForSelector('#sp-save-status.bg-danger');
    assert.equal(await canLeave(page), false);
    await Promise.all([page.waitForNavigation(), page.getByRole('button', {name:'Retry'}).click()]);
});

test('queued mail edits use the last accepted form revision, never the module revision', async t => {
    const page = await open(t, '<form data-autosave action="https://example.test/config.form.php" data-own-revision>' +
        '<input type="hidden" name="revision" value="first"><input type="checkbox" name="waiting"></form>');
    await page.evaluate(() => {
        document.querySelector('main').dataset.revision = 'modules';
        window.fetch = async (_, { body }) => {
            window.sent.push(body.get('revision'));
            if (window.sent.length === 1) await new Promise(resolve => { window.complete = resolve; });
            return new Response(JSON.stringify({saved:true, formRevision:'next'}));
        };
    });
    await page.check('[name=waiting]');
    await page.uncheck('[name=waiting]');
    await page.evaluate(() => window.complete());
    await saved(page);
    assert.deepEqual(await page.evaluate(() => window.sent), ['first', 'next']);
    assert.equal(await page.locator('main').getAttribute('data-revision'), 'modules');
});

test('serializes global and entity edits and coalesces queued changes', async t => {
    const page = await open(t, '<form data-autosave><input name="waiting" type="checkbox"></form>' +
        '<form data-autosave><select name="creation[0]"><option>standard</option><option>exclusive</option></select></form>');
    await page.evaluate(() => {
        const send = window.fetch;
        window.fetch = (...args) => {
            const result = send(...args);
            return window.sent.length === 1 ? new Promise(resolve => { window.complete = () => resolve(result); }) : result;
        };
    });
    await page.check('input');
    await page.selectOption('select', 'exclusive');
    await page.selectOption('select', 'standard');
    assert.equal(await canLeave(page), false);
    assert.equal(await page.evaluate(() => window.sent.length), 1);
    await page.evaluate(() => window.complete());
    await saved(page);
    assert.deepEqual(await page.evaluate(() => window.sent), [
        {waiting:'on', inline_save:'1'}, {'creation[0]':'standard', inline_save:'1'},
    ]);
    assert.equal(await canLeave(page), true);
});

test('failed writes stay visible until a successful retry', async t => {
    const page = await open(t, '<form data-autosave><input type="checkbox" name="waiting"></form>');
    await page.evaluate(() => {
        const send = window.fetch;
        window.fetch = () => { window.fetch = send; return new Response('{"saved":false,"message":"Not saved"}'); };
    });
    await page.check('input');
    await page.getByText('Not saved').waitFor();
    assert.equal(await canLeave(page), false);
    await page.getByRole('button', {name:'Retry'}).click();
    await saved(page);
    assert.equal(await canLeave(page), true);
});

test('ticket creation deep link opens the creation tab and keeps unsaved edits on tab changes', async t => {
    const page = await open(t, '<nav id="sp-mail-tabs" hidden><a href="#creation">Create</a><a href="#replies">Reply</a></nav>' +
        '<section data-mail-panel="creation" id="sp-creation"><input></section><section data-mail-panel="replies">Replies</section>');
    await page.evaluate(() => { location.hash = 'sp-creation'; });
    await page.fill('input', 'draft');
    await page.click('[href="#replies"]');
    await page.waitForSelector('input', {state:'hidden'});
    await page.click('[href="#creation"]');
    await page.waitForSelector('input');
    assert.equal(await page.inputValue('input'), 'draft');
});

test('manual JSON is not sent by switches and profiles have independent form owners', async t => {
    const page = await open(t, '<form class="sp-detail" data-autosave><input name="overview" value="1" type="checkbox">' +
        '<section data-depends="overview"><input type="checkbox" name="profiles[]" value="7" form="details"></section>' +
        '<textarea id="sp-searches" name="searches">{}</textarea></form>' +
        '<form data-autosave id="details" hidden><input type="hidden" name="feature" value="details"></form>');
    assert.equal(await page.isVisible('section'), false);
    await page.fill('textarea', '{');
    await page.check('[name=overview]');
    await page.check('section input');
    assert.equal(await canLeave(page), false);
    await page.fill('textarea', '{"groups":[]}');
    await page.waitForFunction(() => window.sent.length === 3);
    await saved(page);
    assert.deepEqual(await page.evaluate(() => window.sent), [
        {overview:'1', inline_save:'1'}, {'profiles[]':'7',feature:'details',inline_save:'1'},
        {overview:'1',searches:'{"groups":[]}',inline_save:'1'},
    ]);
});
