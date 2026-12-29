// Standalone Playwright probe against the isolated release stack only.
const { chromium, expect } = require('@playwright/test');
const { ticket, search, article } = JSON.parse(process.env.SP_FIXTURE);
const { runScenarios, checkArticle } = require('./scenarios.cjs');
const { phases } = require('../ci-phases.cjs');
const { login: fixtureLogin } = require('../../plugins/superpowers/tests/e2e/fixture-login');
const baseURL = 'http://127.0.0.1:' + Number(process.env.RELEASE_HTTP_PORT);
const config = '/plugins/superpowers/front/config.php';

async function login(browser, user = 'glpi') {
  const page = await browser.newPage({ baseURL, viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(7500);
  page.on('pageerror', error => console.error(error.message.slice(0, 160)));
  // Only the self-service branding check needs to render the landing page.
  if (user === 'glpi' || user === 'tech') {
    await fixtureLogin(page, user, user);
    return page;
  }
  await page.goto('/');
  await page.fill('#login_name', user);
  await page.fill('#login_password', user);
  await page.click('[name=submit]');
  await expect(page.locator('#login_name')).toHaveCount(0);
  return page;
}

async function toggle(page, key, enable) {
  const button = page.locator('#sp-' + key + ' [role=switch]');
  if (await button.getAttribute('aria-checked') !== String(enable)) await button.click();
  await expect(button).toHaveAttribute('aria-checked', String(enable));
}

async function saved(page) {
  await expect(page.locator('[data-saving]')).toHaveCount(0);
  await expect(page.locator('#sp-save-status.bg-danger')).toHaveCount(0);
}

function picturePicker(page, form) {
  return async (name, value) => {
    const picture = form.locator('.sp-picture').filter({has: page.locator(`[name="${name}"][value="${value}"]`)});
    await expect(picture.locator('a')).toHaveAttribute('href', await picture.locator('img').getAttribute('src'));
    await picture.locator('img').click();
    await expect(picture.locator('input')).toBeChecked();
  };
}

async function settings(page, enable) {
  expect((await page.goto(config)).status()).toBe(200);
  const root = page.locator('#superpowers-settings');
  const form = root.locator('form.card');
  const pick = picturePicker(page, form);
  const save = async () => {
    await saved(page);
    await expect(form.locator('[role=alert].alert-danger:visible')).toHaveCount(0);
    await form.locator('a[href^="config.php#sp-"]').click();
    await expect(root.locator('article')).toHaveCount(8);
  };
  if (enable) {
    await expect(root.locator('[aria-checked=true]')).toHaveCount(0);
    const denied = await page.request.post(config + '?section=toggle', {
      form: {complete:'1', module:'interface', enabled:'1'},
      headers: {'Sec-Fetch-Site':'cross-site', Origin:'https://other.example.test'},
    });
    expect(denied.status()).toBe(403);
    await page.reload();
    await expect(root.locator('[aria-checked=true]')).toHaveCount(0);
    const tiles = root.locator('article');
    await expect(tiles).toHaveCount(8);
    await expect(root.locator('article#sp-performance [role=switch]')).toHaveAttribute('aria-checked', 'false');
    await expect(root.locator('article#sp-spam [role=switch]')).toHaveAttribute('aria-checked', 'false');
    await expect(root.locator('article#sp-rules')).toBeVisible();
    for (const [width, columns] of [[1440,3], [390,1], [1440,3]]) {
      await page.setViewportSize({width, height:900});
      const boxes = await tiles.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()));
      expect(boxes.filter(b => b.y === boxes[0].y)).toHaveLength(columns);
      expect(boxes[columns].y).toBeGreaterThan(boxes[0].y);
      expect(boxes.every(b => b.right <= width)).toBe(true);
    }
  }
  if (!enable) {
    for (const key of ['navigation','workspace','knowledge']) await toggle(page, key, false);
  } else {
    await expect(root.locator('#sp-workspace .badge')).toHaveText('Inactive');
    await expect(root.locator('#sp-workspace [role=switch]')).toBeEnabled();
    for (const key of ['navigation','notifications']) {
      await expect(root.locator('#sp-' + key + ' .badge')).toHaveText('Setup required');
      await expect(root.locator('#sp-' + key + ' [role=switch]')).toBeDisabled();
    }
    await root.locator('#sp-notifications a').click();
    await expect(form.locator('[data-profile-count]')).toHaveClass(/sp-profile-warning/);
    const badge = form.locator('button[data-state]');
    await expect(badge).toBeDisabled();
    await expect(form.locator('.sp-card:has(h3) > details[data-feature=notifications]')).toHaveCount(1);
    const recipient = form.locator('label').filter({hasText:'Super-Admin'}).locator('[name="recipients[]"]');
    await expect(recipient).toBeHidden();
    await form.locator('.sp-profiles summary').click();
    await recipient.check();
    await saved(page);
    const templates = form.locator('[data-agent-template]');
    await expect(templates).toHaveCount(4);
    const initial = await templates.evaluateAll(nodes => nodes.map(n => n.value));
    expect(new Set(initial).size).toBe(4);
    await templates.first().selectOption(initial[1]);
    await saved(page);
    const edit = form.locator('[data-edit-template]').first();
    await expect(edit).toHaveAttribute('href', new RegExp('id=' + initial[1] + '$'));
    await page.reload();
    await expect(templates.first()).toHaveValue(initial[1]);
    await templates.first().selectOption(initial[0]);
    await saved(page);
    await expect(form.locator('[data-profile-count]')).toHaveText(
      (await form.locator('.sp-profiles input:checked').count()) + ' / ' + (await form.locator('.sp-profiles input').count()));
    await expect(badge).toBeEnabled();
    await badge.click();
    await expect(badge).toHaveAttribute('aria-checked','true');
    await badge.press('Space');
    await expect(badge).toHaveAttribute('aria-checked','false');
    await expect(recipient).toBeChecked();
    await save();
    await toggle(page, 'notifications', true);
    await expect(root.locator('#sp-notifications .badge')).toHaveText('Active');
    await toggle(page, 'notifications', false);
  }
  const open = async (section, tab) => {
    await root.locator('#sp-' + section + ' a').click();
    if (tab) await form.locator('nav a[href$="tab=' + tab + '"]').click();
  };
  const choose = async feature => {
    const panel = form.locator('[data-feature=' + feature + ']');
    await expect(panel).toBeVisible({visible:enable});
    if (!enable) return;
    await expect(panel).toHaveAttribute('open', '');
    const profile = panel.locator('label').filter({hasText:'Super-Admin'}).locator('input');
    await expect(profile).toBeVisible();
    if (feature === 'navigation') {
      await Promise.all([page.waitForEvent('load'), profile.check()]);
      await expect(panel).toHaveAttribute('open', '');
      await expect(profile).toBeChecked();
    } else await profile.check();
    await expect(panel.locator('[data-profile-count]')).toHaveText('1 / ' + await panel.locator('input').count());
  };
  await open('knowledge');
  await pick('article_view', '0');
  await expect(form.locator('[data-feature=knowledge]')).toBeHidden();
  await saved(page);
  await pick('article_view', '1');
  await expect(form.locator('[data-feature=knowledge]')).toBeVisible();
  await save();
  await expect(root.locator('#sp-knowledge [role=switch]')).toHaveAttribute('aria-checked', 'true');
  if (!enable) await toggle(page, 'knowledge', false);
  await open('navigation');
  await expect(form.locator('.sp-header-preview [name=menu_source]')).toHaveCount(2);
  await expect(form.locator('[name=navigation], [name=compact_header], [name="shortcuts[]"]')).toHaveCount(0);
  const mode = enable ? 'custom' : 'standard';
  if (!await form.locator('[name=menu_source][value=' + mode + ']').isChecked()) {
    if (enable) await pick('menu_source', mode);
    else await Promise.all([page.waitForNavigation(), pick('menu_source', mode)]);
  }
  await choose('navigation');
  if (enable && !await form.locator('#sp-mode-compact').isChecked()) {
    await Promise.all([page.waitForEvent('load'), form.locator('[for=sp-mode-compact]').click()]);
  }
  await expect(form.locator('[name=compact], [data-feature=compact]')).toHaveCount(0);
  await expect(form.locator('.sp-menu-bar')).toBeVisible({visible:enable});
  await save();
  await open('navigation', 'start');
  for (const feature of ['logo', 'landing']) {
    await expect(form.locator('fieldset.sp-card:has([name=' + feature + ']) > details[data-feature=' + feature + ']')).toHaveCount(1);
  }
  await pick('logo', enable ? 'tickets' : 'default');
  await pick('landing', enable ? '1' : '0');
  await expect(form.locator('#sp-landing')).toBeVisible({visible:enable});
  if (enable) {
    await expect(form.locator('#sp-landing [name=landing_id]:checked')).toHaveCount(1);
    const picker = form.locator('#sp-landing');
    await expect(picker.locator('[name=landing_id]:checked')).toBeHidden();
    await picker.locator(':scope > summary').click();
    await expect(picker.locator('label').first()).toBeVisible();
    await picker.locator('label').first().click();
    await expect(picker).not.toHaveAttribute('open', '');
    await expect(form.locator('h2 + [data-state]')).not.toHaveClass(/ms-auto/);
  }
  await choose('landing');
  await save();
  if (enable) await expect(root.locator('#sp-navigation [role=switch]')).toHaveAttribute('aria-checked', 'true');
  if (enable) {
    await open('workspace');
    const state = form.locator('[data-state]');
    const mini = form.locator('[name=show_mini][value="1"]');
    await expect(mini).toBeChecked();
    await pick('show_mini', 0);
    await expect(state).toHaveText('Setup required');
    await pick('show_mini', 1);
    await expect(state).toHaveText('Active');
    await pick('show_mini', 0);
    await page.locator('dialog [value=cancel]').click();
    await expect(mini).toBeChecked();
    await page.reload();
    await expect(mini).toBeChecked();
    await expect(state).toHaveText('Active');
    await pick('show_mini', 0);
    await Promise.all([page.waitForNavigation(), page.locator('dialog [value=disable]').click()]);
    await expect(state).toHaveText('Setup required');
    await pick('overview', 1);
    await expect(form.locator('[data-state]')).toHaveText('Active');
    await pick('show_mini', 1);
    await save();
    await expect(root.locator('#sp-workspace [role=switch]')).toHaveAttribute('aria-checked', 'true');
    await toggle(page, 'workspace', false);
  }
  await open('workspace','details');
  await expect(form.locator('#sp-detail-settings')).toHaveAttribute('data-ready', '1');
  await pick('details', Number(enable));
  await expect(form.locator('fieldset[data-depends=details]')).toBeVisible({visible:enable});
  await expect(form.locator('.sp-number')).toHaveCount(4);
  const detailShot = form.locator('.sp-picture:has([name=details]:checked) img');
  await expect(detailShot).toHaveAttribute('src', new RegExp('details-' + (enable ? 'workspace' : 'standard') + '-en.png$'));
  await expect.poll(() => detailShot.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await expect(form.locator('.sp-view [data-feature=details]')).toHaveCount(1);
  if (enable) {
    const options = form.locator('#sp-workspace-options');
    await expect(options.locator('section.sp-card')).toHaveCount(8);
    await expect(options.locator('section.sp-card [name=forwarded_requester]')).not.toBeChecked();
    await expect(options.locator('section.sp-card > .sp-layout-canvas')).toHaveCount(1);
    await expect(options.locator('section.sp-card > .sp-action-settings .sp-ticket-example')).toHaveCount(7);
    await expect(options.locator('#sp-transfer [name="transfer_profiles[]"]').first()).toBeVisible();
    const previews = options.locator('section.sp-card .sp-ticket-example');
    await expect(previews).toHaveCount(26);
    await expect.poll(() => previews.evaluateAll(nodes => nodes.every(n => n.closest('[hidden]')
      || (n.innerText.trim() && n.offsetWidth > 0 && n.offsetWidth <= 240 && n.scrollWidth <= n.clientWidth)))).toBe(true);
  }
  await choose('details');
  if (enable) await expect(form.locator('[data-state]')).toHaveText('Active');
  await save();
  if (enable) {
    await expect(root.locator('#sp-workspace [role=switch]')).toHaveAttribute('aria-checked', 'true');
    await expect(root.locator('#sp-navigation .badge')).toHaveText('Active');
    await expect(root.locator('#sp-workspace .badge')).toHaveText('Active');
  }
  await open('workspace');
  const modes = form.locator('.sp-picture:has([name=overview])');
  await expect(modes.first()).toContainText('Ticket Workspace');
  await pick('overview', 1);
  await expect(form.locator('.sp-view [data-feature=overview]')).toBeVisible();
  await expect(form.locator('[data-state]')).toHaveText(enable ? 'Active' : 'Inactive');
  await expect(form.locator('.sp-card:has(#sp-sidebar-settings):has(#sp-sidebar-demo) #sp-groups')).toBeVisible();
  await expect(form.locator('.sp-features .sp-on:visible')).toHaveCount(5);
  await expect(form.locator('button[type=submit]:visible')).toHaveCount(1);
  await expect(form.locator('button[type=submit]:visible')).toHaveAttribute('form','sp-module-toggle');
  await expect(form.locator('a[href$="#sp-landing"]')).toHaveCount(0);
  await form.locator('#sp-advanced summary').click();
  const json = form.locator('#sp-searches');
  if (enable) {
    await json.fill('{');
    await expect(json).toHaveAttribute('aria-invalid', 'true');
    await json.fill('{"groups":[]}');
    await expect(form.locator('[data-save-json]')).toHaveCount(0);
    await json.blur();
    await expect(page.locator('#sp-save-status.bg-success')).toBeVisible();
    await saved(page);
    await form.locator('#sp-add-group').click();
    await form.locator('#sp-label-0').fill('Sample team');
    await form.locator('#sp-picker-0').selectOption(String(search));
    await expect(form.locator('#sp-search-' + search)).toBeVisible();
    await saved(page);
  }
  expect(JSON.parse(await json.inputValue()).groups).toEqual([{label:'Sample team', ids:[search]}]);
  if (!enable) {
    await form.locator('[name=overview][value="0"]').check();
    await expect(form.locator('#sp-groups')).toBeHidden();
    await expect(form.locator('.sp-picture:has([name=overview]) img')).toHaveCount(2);
    await expect(form.locator('[name=header_mode], [name=compact_header]')).toHaveCount(0);
    await expect(form.locator('[name=show_mini]:checked')).toBeVisible();
  }
  await save();
  await page.reload();
  await expect(root.locator('[aria-checked=true]')).toHaveCount(enable ? 3 : 0);
}

// Only on the disposable suite: exercise GLPI defaults, not user preferences.
async function systemDefaults(page, limited) {
  const form = page.locator('#superpowers-settings form.card');
  const pick = picturePicker(page, form);
  const save = async () => {
    await saved(page);
    await expect(form.locator('.alert-danger')).toHaveCount(0);
  };
  await expect(page.locator('.sp-manage-groups')).toHaveAttribute('href', /section=workspace#sp-groups$/);
  // This is the technician's first ticket list after the denied settings page.
  // Allow a full navigation without extending action or assertion deadlines.
  const response = await limited.goto('/front/ticket.php', {timeout: 30000, waitUntil: 'load'});
  expect(response.status()).toBe(200);
  await expect(limited).toHaveURL(/\/front\/ticket\.php/);
  await expect(limited.locator('table.search-results')).toBeVisible();
  await expect(limited.locator('.sp-manage-groups')).toHaveCount(0);
  await page.goto(config + '?section=workspace');
  await expect(form.locator('[name=default_dashboard_mini_ticket], #sp-audience')).toHaveCount(0);
  await expect(form.locator('.sp-explained li .text-secondary')).toHaveCount(5);
  await expect(form.locator('.sp-picture:has([name=overview]:checked) img')).toBeVisible();
  for (const shot of await form.locator('.sp-picture img').all()) {
    await expect.poll(() => shot.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  }
  const dashboard = form.locator('[name=original_default]');
  const key = await dashboard.inputValue();
  expect(key).toBeTruthy();
  const preview = form.locator('.sp-picture:has([name=show_mini]) img').first();
  await expect.poll(() => preview.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await pick('show_mini', 0);
  await expect(preview).toBeVisible();
  await save();
  await expect(form.locator('[name=original_default]')).toHaveValue('disabled');
  await page.goto('/front/ticket.php');
  await expect(page.locator('.dashboard-card')).toHaveCount(0);
  await page.goto(config + '?section=workspace');
  await pick('show_mini', 1);
  await expect(preview).toBeVisible();
  await save();
  await expect(dashboard).toHaveValue(key);
  await page.goto('/front/ticket.php');
  await expect(page.locator('.dashboard-card')).toBeVisible();
  await page.goto(config + '?section=navigation');
  const original = await form.locator('[name=page_layout]:checked').inputValue();
  for (const layout of [original === 'vertical' ? 'horizontal' : 'vertical', original]) {
    await Promise.all([page.waitForNavigation(), pick('page_layout', layout)]);
    await expect(form.locator('[name=original_default]')).toHaveValue(layout);
    await expect(page.locator('.sp-navigation').first()).toBeAttached();
  }
  const editor = form.locator('#sp-menu-editor');
  const add = editor.locator('.sp-add-pin');
  const pins = editor.locator('.sp-pin');
  await editor.locator('[data-key=knowledge] .sp-remove-pin').click();
  await save();
  await add.click();
  const keys = await editor.locator('.sp-menu-choice').evaluateAll(nodes => nodes.map(n => n.dataset.key));
  expect(keys.length).toBeGreaterThan(10);
  const selection = editor.locator('[name=menu_items]');
  const initial = await selection.inputValue();
  for (const value of [keys.join(','), initial]) {
    await selection.evaluate((n, raw) => {
      n.value = raw;
      n.dispatchEvent(new Event('change', {bubbles:true}));
    }, value);
    await save();
  }
  const destination = await page.locator('ul[id^=menu_] a[href$="computer.php"]').first().evaluate(n => n.textContent.trim());
  await editor.locator('input[type=search]').fill(destination);
  await editor.locator('.sp-menu-choice').filter({hasText:destination}).first().click();
  await save();
  await expect(page.locator('.sp-navigation a[href$="computer.php"]').first()).toBeAttached();
  await pins.last().locator('.sp-pin-grip').press('Alt+ArrowLeft');
  await save();
  const order = await editor.locator('[name=menu_items]').inputValue();
  await Promise.all([page.waitForNavigation(), form.locator('[for=sp-mode-expanded]').click()]);
  await expect(page.locator('meta[name=superpowers-header]')).toHaveAttribute('data-mode', 'expanded');
  for (const value of ['standard','custom']) {
    await Promise.all([page.waitForNavigation(), pick('menu_source', value)]);
    await expect(form.locator('[name=menu_source]:checked')).toHaveValue(value);
    await expect(page.locator('.sp-navigation').first()).toBeAttached({attached:value !== 'standard'});
    await expect(form.locator('[data-feature=navigation]')).toBeVisible({visible:value !== 'standard'});
    await expect(editor).toBeVisible({visible:value !== 'standard'});
    await expect(form.locator('#sp-mode-expanded')).toBeChecked();
  }
  await expect(editor.locator('[name=menu_items]')).toHaveValue(order);
  await expect(pins.filter({hasText:destination})).toHaveCount(1);
  await Promise.all([page.waitForNavigation(), form.locator('[for=sp-mode-compact]').click()]);
  await expect(page.locator('meta[name=superpowers-header]')).toHaveAttribute('data-mode', 'compact');
  await expect(page.locator('.sp-navigation > li > a[href$="knowbaseitem.php"]')).toHaveCount(0);
  await page.locator('.sp-navigation button').first().evaluate(button => button.click());
  await expect(page.locator('ul[id^=menu_]').first()).not.toHaveClass(/sp-menu-hidden/);
  await page.locator('.sp-back button').first().evaluate(button => button.click());
  await expect(page.locator('ul[id^=menu_]').first()).toHaveClass(/sp-menu-hidden/);
  await add.click();
  await editor.locator('.sp-menu-choice[data-key=knowledge]').click();
  await save();
  await page.goto(config + '?section=workspace');
  await expect(dashboard).toHaveValue(key);
  await expect(form.locator('#sp-label-0')).toHaveValue('Sample team');
}

async function branding(page, browser) {
  const url = config + '?section=navigation&tab=branding';
  await page.goto(url);
  const pick = async (mode, key) => {
    await page.locator('.sp-palette:has([name=' + mode + '][value=' + key + '])').click();
    await saved(page);
  };
  await expect(page.locator('#sp-apply, [name=reset_branding], #sp-brand-editor select')).toHaveCount(0);
  await page.locator('[data-switch=dark]').click();
  await expect(page.locator('[data-mode=light]')).toBeHidden();
  await pick('dark', 'midnight');
  await page.locator('[data-switch=light]').click();
  const logoPath = 'plugins/superpowers/public/img/logo.png';
  const logoInput = page.locator('#sp-logo-url');
  await page.locator('#sp-link-toggle').click();
  await logoInput.fill('http://example.invalid/logo.png');
  await logoInput.press('Enter');
  await expect(page.locator('#sp-url-error')).toBeVisible();
  const imageURL = 'https://example.invalid/logo.png';
  await page.route(imageURL, route => route.fulfill({path: logoPath, contentType: 'image/png', headers: {'Access-Control-Allow-Origin': '*'}}));
  await logoInput.fill(imageURL);
  await logoInput.press('Enter');
  await expect(page.locator('html')).toHaveAttribute('data-sp-logo', '1');
  // Routing disables Chromium's HTTP cache for every request. The import is
  // complete; let later reloads and ticket navigation reuse static assets.
  await page.unroute(imageURL);
  await page.locator('#sp-clear-logo').click();
  await expect(page.locator('html')).not.toHaveAttribute('data-sp-logo', '1');
  const drop = async (type) => page.locator('#sp-logo-drop').evaluate((node, [bytes, type]) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([Uint8Array.from(atob(bytes), c => c.charCodeAt(0))], 'logo.png', {type}));
    node.dispatchEvent(new DragEvent('drop', {dataTransfer, bubbles: true, cancelable: true}));
  }, [require('node:fs').readFileSync(logoPath, 'base64'), type]);
  await drop('text/plain');
  await expect(page.locator('#sp-image-error')).toBeVisible();
  await drop('image/png');
  await expect(page.locator('html')).toHaveAttribute('data-sp-logo', '1');
  await page.locator('#sp-clear-logo').click();
  await expect(page.locator('html')).not.toHaveAttribute('data-sp-logo', '1');
  await page.locator('#sp-upload').setInputFiles(logoPath);
  await expect(page.locator('html')).toHaveAttribute('data-sp-logo', '1');
  await page.locator('.sp-picture:has([value=circle]) b').click();
  await saved(page);
  await pick('light', 'custom');
  const menu = page.locator('#sp-light-menu');
  await menu.fill('#ffffff');
  await expect(page.locator('[data-mode=light] [role=alert]')).toBeVisible();
  await menu.fill('#184539');
  await expect(page.locator('[data-mode=light] [role=alert]')).toBeHidden();
  await saved(page);
  await expect(page.locator('html')).toHaveAttribute('data-sp-shape', 'circle');
  await page.reload();
  await expect(page.locator('[name=dark]:checked')).toHaveValue('midnight');
  await expect(menu).toHaveValue('#184539');
  const checkLogo = async target => {
    const logo = target.locator('.glpi-logo:visible').first();
    await expect(logo).toHaveCSS('background-image', /data:image\/png/);
    await expect(logo).toHaveCSS('border-radius', '50%');
    expect(await target.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--glpi-mainmenu-bg').trim())).toBe('#184539');
  };
  await checkLogo(page);
  const anonymous = await browser.newPage({baseURL});
  await anonymous.goto('/');
  await checkLogo(anonymous);
  await anonymous.close();
  const portal = await login(browser, 'post-only');
  await checkLogo(portal);
  await portal.close();
  await pick('light', 'sp-github');
  await expect(page.locator('[data-mode=light] .sp-brand-demo > div').first()).toHaveCSS('background-color', 'rgb(36, 41, 47)');
  await expect(page.locator('html')).toHaveCSS('--glpi-mainmenu-bg', '#24292f');
  await page.locator('[data-switch=dark]').click();
  await pick('dark', 'sp-dracula');
  for (const mode of ['light', 'dark']) {
    await page.locator('[data-switch=' + mode + ']').click();
    const preview = page.locator('[data-mode=' + mode + '] .sp-brand-demo');
    await expect(preview.locator('.sp-demo-ticket')).toHaveCount(5);
    await expect(preview.locator('.sp-demo-filters')).toContainText('Open');
    await expect(preview.locator('.sp-demo-workspace')).toHaveCSS('background-color', mode === 'dark' ? 'rgb(33, 34, 44)' : 'rgb(246, 248, 250)');
    await expect(preview.locator('.sp-demo-search .sp-demo-action')).toHaveCSS('background-color', mode === 'dark' ? 'rgb(189, 147, 249)' : 'rgb(31, 136, 61)');
    await expect(preview.locator('input, button, a')).toHaveCount(0);
  }
  await page.reload();
  await expect(page.locator('[name=dark]:checked')).toHaveValue('sp-dracula');
  await expect(page.locator('[name=light]:checked')).toHaveValue('sp-github');
  await expect(page.locator('html')).toHaveCSS('--glpi-mainmenu-bg', '#24292f');
  await pick('light', 'custom');
  await expect(menu).toHaveValue('#184539');
  await pick('light', 'greenflat');
  await expect(page.locator('html')).toHaveAttribute('data-glpi-theme', 'greenflat');
  await pick('light', 'default');
  await page.locator('[data-switch=dark]').click();
  await pick('dark', 'default');
  await page.locator('#sp-clear-logo').click();
  await saved(page);
  await page.locator('.sp-picture:has([value=rectangle]) b').click();
  await saved(page);
  await expect(page.locator('html')).not.toHaveAttribute('data-sp-logo', '1');
  await page.reload();
  await expect(page.locator('[name=light]:checked')).toHaveValue('default');
  await expect(page.locator('[name=dark]:checked')).toHaveValue('default');
}

async function mailSettings(page) {
  await page.locator('#sp-mailer a').click();
  const root = page.locator('#superpowers-settings');
  const waiting = root.locator('[name=set_waiting]');
  await waiting.click();
  for (const key of ['actions','templates','creation','replies']) {
    await root.locator('#sp-mail-tabs a[href="#' + key + '"]').click();
    const panel = root.locator('[data-mail-panel="' + key + '"]');
    await expect(panel.first()).toBeVisible();
    if (key === 'actions') {
      await expect(root.locator('[name=pin_native_solution]')).toBeChecked();
      await expect(root.locator('[name=pin_native_validation]')).not.toBeChecked();
    }
    if (key === 'templates' || key === 'creation') {
      const filter = panel.locator('[name=entity_search]');
      const rows = panel.locator('[data-entity-rows] form[data-autosave]');
      if (key === 'creation') {
        const globalDefault = panel.locator('[name=creation_default]');
        await expect(globalDefault).toHaveValue('standard');
        const defaults = rows.locator('[name="creation[0]"]');
        await expect(defaults.first()).toBeVisible();
        await expect(defaults.first().locator('option[value=inherit]')).toHaveCount(1);
        const before = await defaults.evaluateAll(nodes => nodes.map(n => n.value));
        await globalDefault.selectOption('exclusive');
        await saved(page);
        await page.reload();
        await expect(globalDefault).toHaveValue('exclusive');
        expect(await defaults.evaluateAll(nodes => nodes.map(n => n.value))).toEqual(before);
        await globalDefault.selectOption('standard');
        await saved(page);
      }
      await expect(rows.first()).toBeVisible();
      await filter.fill('no-such-entity-9999');
      await expect(rows).toHaveCount(0);
      await expect(filter).toBeFocused();
      await filter.fill('');
      await expect(rows.first()).toBeVisible();
      if (key === 'templates') {
        await expect(panel.getByText('Effective template', {exact:true})).toHaveCount(1);
        const select = rows.first().locator('[name=notificationtemplates_id]');
        const initial = await select.inputValue();
        const other = await select.locator('option').evaluateAll((opts, value) =>
          opts.find(o => o.value !== value && o.value !== '0')?.value, initial);
        expect(other).toBeTruthy();
        await select.selectOption(other, {force:true});
        await expect(rows.first().locator('[data-effective]')).toHaveText(await select.locator('option:checked').textContent());
        const fallback = await select.locator('option[value="0"]').textContent();
        const reset = rows.first().getByRole('button', {name:fallback, exact:true});
        await reset.click();
        await expect(select).toHaveValue('0');
        await expect(reset).toBeHidden();
        await expect(rows.first()).toHaveAttribute('data-template', '0');
        await select.selectOption(initial, {force:true});
        await saved(page);
      }
    }
    await expect(root.locator('button[type=submit]:visible')).toHaveCount(0);
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({width, height:900});
      await expect.poll(() => root.evaluate(n => n.scrollWidth - n.clientWidth)).toBeLessThan(2);
    }
    await page.setViewportSize({width:1440, height:900});
  }
  await saved(page);
  await waiting.click();
  await saved(page);
  const access = root.locator('[data-feature=mailer] label').filter({hasText:'Super-Admin'}).locator('input');
  const toggleProfiles = root.locator('[data-feature=mailer] summary');
  await toggleProfiles.click();
  const second = await login(page.context().browser());
  await second.goto(page.url());
  const fallback = second.locator('#sp-access-mailer');
  await expect(fallback.locator('[name=revision]')).toHaveValue(await root.getAttribute('data-revision'));
  await access.uncheck();
  await saved(page);
  // Submit the stale fallback form in an independent session, without JS rewriting its revision.
  const stale = await fallback.evaluate(async form => {
    const data = new FormData(form);
    data.set('inline_save', '1');
    const response = await fetch(form.action, {method:'POST', body:data});
    return response.json();
  });
  expect(stale.saved).toBe(false);
  expect(stale.message).toContain('changed elsewhere');
  await second.close();
  expect((await page.request.get('/plugins/superpowers/front/new.php')).status()).toBe(403);
  const settingsUrl = page.url();
  await page.goto('/front/ticket.form.php?id=' + ticket);
  await page.locator('.sp-options [data-bs-toggle=dropdown]').click();
  await expect(page.locator('.sp-options').getByText('Email delivery log', {exact:true})).toBeVisible();
  await page.goto(settingsUrl);
  await expect(access).toBeHidden();
  await toggleProfiles.click();
  await expect(access).not.toBeChecked();
  await access.check();
  await saved(page);
}

async function off(page) {
  await page.goto('/front/ticket.php');
  await expect(page.locator('.search-controls')).toBeVisible();
  await expect(page.locator('script[src*="/superpowers/"],link[href*="/superpowers/"],.sp-query')).toHaveCount(0);
}

async function library(page, ticket) {
  const dock = page.locator('#superpowers-dock');
  const open = dock.locator('.sp-content-picker:visible');
  const body = dock.frameLocator('[data-superpowers-panel=email] iframe.tox-edit-area__iframe').locator('body');
  await body.fill('before after');
  await body.press('Home');
  await body.press('Control+ArrowRight');
  const dialog = page.locator('.sp-library');
  const form = dialog.locator('.sp-author');
  const text = form.frameLocator('iframe').locator('body[contenteditable=true]');
  const suffix = Date.now();
  const original = await dock.locator('.superpowers-status select').first().inputValue();
  const options = await page.evaluate(async id => {
    const mail = document.querySelector('#superpowers-dock .superpowers-compose');
    const user = JSON.parse(document.querySelector('meta[name=sp-ticket-details]').content).user;
    const post = data => fetch(new URL('library.php',mail.action), {
      method:'POST',headers:{'X-Requested-With':'XMLHttpRequest','X-Glpi-Csrf-Token':mail.dataset.ajaxCsrf},
      body:new URLSearchParams({id,user,...data}),
    });
    const {key} = await (await post({action:'options'})).json();
    const input = {key,action:'answer',title:'Access check '+Date.now(),text:'Example',entity:'999999999'};
    const rejected = [];
    for (const fields of [{},{user:'0'},{action:'report',article:'999999999'}]) {
      rejected.push((await post({...input,...fields})).status);
    }
    return rejected;
  },ticket);
  expect(options).toEqual([403,403,403]);
  await open.click();
  await dialog.getByRole('button',{name:'From current reply'}).click();
  await expect(dialog.locator('.sp-new-menu button')).toHaveCount(3);
  await dialog.locator('.sp-new-menu').getByText('Answer template',{exact:true}).click();
  await expect(text).toHaveText('before after');
  await expect(form.getByText('Save and insert',{exact:true})).toHaveCount(0);
  await form.locator('input').fill('Reused reply '+suffix);
  await form.getByText('Save',{exact:true}).click();
  await expect(dialog.locator('.sp-saved')).toHaveText('Template saved.');
  await page.keyboard.press('Escape');
  await expect(body).toHaveText('before after');
  for (const kind of ['Answer template','Solution template','Knowledge article']) {
    await open.click();
    await dialog.locator('.sp-new-tools > button').filter({hasText:'New'}).click();
    await dialog.locator('.sp-new-menu').getByText(kind,{exact:true}).click();
    await form.locator('input').fill(kind+suffix);
    await expect(text).toHaveText('');
    await text.fill('Synthetic '+kind+(kind === 'Knowledge article' ? '' : ' {{ ticket.id }}'));
    if (kind === 'Knowledge article') {
      await form.getByText('Save unpublished',{exact:true}).click();
      await expect(dialog.locator('.sp-saved')).toContainText('Saved unpublished.');
      await dialog.locator('input[type=search]').fill(kind+suffix);
      await expect(dialog.locator('.sp-excerpt')).toHaveText('Synthetic '+kind);
      const edit = dialog.locator('.sp-reading a');
      await expect(edit).toHaveAttribute('href',/knowbaseitem.form.php.*&sp_edit=1/);
      const popup = page.waitForEvent('popup');
      await edit.click();
      const article = await popup;
      // The popup event precedes document load. Start the editor assertion
      // only once the article's scripts have loaded, not during navigation.
      await article.waitForLoadState('load');
      const id = new URL(await edit.getAttribute('href'), page.url()).searchParams.get('id');
      await checkArticle(article, id, async () => {
        const reader = article.locator('[data-glpi-knowbase-article][data-glpi-kb-item-id="' + id + '"]');
        await expect(reader).toHaveAttribute('data-glpi-kb-can-edit', 'true');
        await expect(article.locator('.kb-editor-actions [data-action=cancel]')).toBeVisible();
        const editor = article.locator('#kb-tiptap-editor [contenteditable=true]');
        await expect(editor).toBeVisible();
        await expect(editor).toBeEditable();
        await expect(editor).toContainText('Synthetic '+kind);
        await article.locator('.kb-editor-actions [data-action=cancel]').click();
        await article.reload();
        await expect(article.locator('.kb-editor-actions [data-action=toggle-edit]')).toBeVisible();
      });
      await article.close();
      await dialog.getByText('Report an error',{exact:true}).click();
      await text.fill('Synthetic correction');
      await form.getByText('Save comment',{exact:true}).click();
      await expect(dialog.locator('.sp-saved')).toHaveText('Comment saved.');
      await page.keyboard.press('Escape');
    } else {
      const saved = page.waitForRequest(r => r.url().endsWith('/library.php') && r.postData()?.includes('action='+kind.split(' ')[0].toLowerCase()));
      await form.getByText('Save and insert',{exact:true}).click();
      await expect(dialog).toHaveCount(0);
      await expect(body).toContainText('Synthetic '+kind+' '+ticket);
      const request = await saved;
      const replay = await page.request.post(request.url(), {headers:request.headers(),data:request.postData()});
      expect(replay.status()).toBe(403);
    }
  }
  await expect(body).toHaveText(new RegExp(String.raw`before\s*Synthetic Answer template ${ticket}\s*Synthetic Solution template ${ticket}\s*after`));
  await expect(dock.locator('.superpowers-status select').first()).toHaveValue(original);
}

async function check(browser, mode) {
  const done = phases('suite/on/detail');
  const page = await login(browser);
  if (mode === 'on') done('login');
  if (mode === 'spam-switches') {
    await page.goto(config);
    await toggle(page, 'spam', true);
    await page.goto('/plugins/superpowers/front/spam.php?tab=held');
    const days = page.locator('#sp-retention');
    const previous = await days.inputValue();
    await expect(page.locator('form:has(#sp-retention) button')).toHaveCount(0);
    for (const value of [previous === '31' ? '32' : '31', previous]) {
      await days.fill(value);
      await Promise.all([page.waitForEvent('load'), days.blur()]);
      await expect(days).toHaveValue(value);
    }
    await page.goto('/plugins/superpowers/front/spam.php?tab=setup');
    const form = page.locator('#sp-spam-management form[data-autosave]');
    await expect(form.locator('[data-auto-notice]')).toBeVisible();
    await expect(form.locator('button')).toHaveCount(0);
    const excluded = form.locator('input[name^="excluded["]').first();
    await expect(form.locator('input[name^="trusted["], details')).toHaveCount(0);
    const initial = await excluded.isChecked();
    for (const restore of [false, true]) {
      await excluded.click();
      await saved(page);
      await page.reload();
      await expect(excluded).toBeChecked({checked: restore === initial});
    }
    await page.goto(config);
    await toggle(page, 'spam', false);
    return;
  }
  if (mode === 'fresh') {
    for (const performance of [false, true]) {
      await page.goto(config);
      await toggle(page, 'performance', performance);
      for (const section of ['workspace', 'workspace&tab=overview', 'searches', 'searches&tab=overview', 'workspace&tab=details', 'profiles', 'performance']) {
        expect((await page.goto(config + '?section=' + section)).status()).toBe(200);
        const overview = /^(workspace|searches)(&tab=overview)?$/.test(section);
        await expect(page.locator('script[src*="/search-groups.js"]')).toHaveCount(Number(overview));
        await expect(page.locator('#sp-group-editor #sp-add-group')).toHaveCount(Number(overview));
      }
    }
    await page.goto(config);
    await toggle(page, 'performance', false);
    await page.goto(config + '?section=rules');
    const protect = page.locator('form[data-autosave] [name=protect_date][type=checkbox]');
    await expect(page.locator('[data-fallback] button')).not.toBeVisible();
    const original = await protect.isChecked();
    for (const value of [!original, original]) {
      await protect.click();
      await saved(page);
      await page.reload();
      await expect(protect).toBeChecked({checked:value});
    }
    await page.goto(config);
    await page.locator('#sp-mailer a').click();
    const root = page.locator('#superpowers-settings');
    await root.locator('#sp-mail-tabs a[href="#actions"]').click();
    for (const name of ['pin_native_solution', 'pin_native_validation']) {
      await expect(root.locator('[name=' + name + ']')).not.toBeChecked();
    }
    return;
  }
  if (mode === 'off') return off(page);
  if (mode === 'preferences') {
    await page.goto('/front/preference.php');
    await page.getByText('Ticket notifications', {exact:true}).first().click();
    const forms = page.locator('form[action$="/superpowers/front/preferences.php"]');
    const form = forms.and(page.locator('[data-sp-preferences]'));
    const presets = forms.and(page.locator('[data-sp-presets]'));
    await page.getByText('Change notifications for several entities', {exact:true}).click();
    await expect(presets.locator('select')).toBeVisible();
    await expect(presets.locator('input[type=checkbox]:checked')).toHaveCount(0);
    const root = form.locator('[name="prefs[0][notify_new]"]');
    await expect(root).toBeVisible();
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({width, height:900});
      await expect.poll(() => form.evaluate(n => n.scrollWidth - n.clientWidth)).toBeLessThan(2);
      await expect.poll(() => presets.evaluate(n => n.scrollWidth - n.clientWidth)).toBeLessThan(2);
    }
    await expect(form.locator('input[type=checkbox]:checked')).toHaveCount(0);
    await root.check();
    await saved(page);
    const child = form.locator('tr').filter({hasText:'Sample team'});
    await expect(form.locator('thead th')).toHaveCount(5);
    const replies = form.locator('[name="prefs[0][notify_unassigned]"]');
    await expect(replies).not.toBeChecked();
    await replies.check();
    await saved(page);
    await expect(root).toBeChecked();
    await expect(child.locator('[name$="[notify_new]"]')).toBeChecked();
    await root.uncheck();
    await saved(page);
    await expect(root).not.toBeChecked();
    await expect(replies).toBeChecked();
    await expect(child.locator('[name$="[notify_unassigned]"]')).toBeChecked();
    await expect(child.locator('[name$="[notify_new]"]')).not.toBeChecked();

    // Two independent GLPI sessions edit the same row from the same baseline.
    const other = await login(browser);
    await other.goto('/front/preference.php');
    await other.getByText('Ticket notifications', {exact:true}).first().click();
    const assignment = other.locator('[name="prefs[0][notify_assignment]"]');
    await expect(assignment).not.toBeChecked();
    await Promise.all([root.check(), assignment.check()]);
    await Promise.all([saved(page), saved(other)]);
    await other.goto('/front/preference.php');
    await other.getByText('Ticket notifications', {exact:true}).first().click();
    await expect(assignment).toBeChecked();
    await expect(other.locator('[name="prefs[0][notify_new]"]')).toBeChecked();
    await expect(other.locator('[name="prefs[0][notify_unassigned]"]')).toBeChecked();
    // Removing the override must not let an old tab silently recreate it.
    const reset = other.locator('[data-sp-presets]');
    await other.getByText('Change notifications for several entities', {exact:true}).click();
    await reset.locator('input[type=checkbox][value="0"]').check();
    await reset.locator('select').selectOption('inherit');
    await reset.locator('button[type=submit]').click();
    await expect(assignment).not.toBeChecked();
    await form.locator('[name="prefs[0][notify_assigned]"]').check();
    await expect(page.locator('#sp-save-status.bg-danger')).toContainText('Notification settings changed elsewhere');
    await other.close();
    return;
  }
  const agent = mode === 'fallback' ? await login(browser) : null;
  if (agent) {
    await agent.goto('/front/ticket.php');
    await expect(agent.locator('a[href$="/superpowers/front/new.php"]').first()).toBeAttached();
  }
  if (mode === 'both' || mode === 'fallback') {
    await page.goto(config);
    await toggle(page, 'mailer', mode === 'both');
    if (mode === 'both') await mailSettings(page);
  }
  if (agent) {
    await agent.reload();
    await expect(agent.locator('a[href$="/superpowers/front/new.php"]')).toHaveCount(0);
    await expect(agent.locator('a[href$="/front/ticket.form.php"]').first()).toBeAttached();
  }
  if (mode === 'disable') {
    await page.goto(config);
    await toggle(page, 'workspace', false);
    await page.goto('/front/ticket.php');
    await expect(page.locator('a.navbar-brand[href$="/front/ticket.php"]').first()).toBeAttached();
    await expect(page.locator('.sp-query')).toHaveCount(0);
    await settings(page, false);
    return off(page);
  }
  if (mode === 'on') {
    await off(page);
    const limited = await login(browser, 'tech');
    expect((await limited.goto(config)).status()).toBe(403);
    expect((await page.request.get('/plugins/superpowers/front/new.php')).status()).toBe(403);
    done('disabled-and-access');
    await settings(page, true);
    done('settings');
    await page.goto('/front/central.php');
    await expect(page).toHaveURL(/front\/ticket\.php/);
    await expect(page.locator('a.navbar-brand[href$="/front/ticket.php"]').first()).toBeAttached();
    await expect(page.locator('.sp-navigation').first()).toBeAttached();
    const group = page.locator('details.sp-search-group').filter({hasText:'Sample team'});
    await expect(group).toHaveAttribute('open', '');
    await group.locator('summary').click();
    await expect(group).not.toHaveAttribute('open', '');
    await page.reload();
    await expect(group).toHaveCount(1);
    await expect(group).not.toHaveAttribute('open', '');
    await group.locator('summary').click();
    await expect(page.locator('.sp-entity-quick .entity-dropdown-toggle')).toBeAttached();
    await expect(page.locator('.sp-entities .sp-list-button')).toBeVisible();
    const query = page.locator('.sp-query');
    await expect(page.locator('meta[name=ticketworkspace-overview]')).toHaveAttribute('data-list', '1');
    const overviewScript = await page.locator('script[src*="/superpowers/js/overview.js"]').evaluate(node => node.src);
    expect(await page.locator('link[rel=preload][as=script]').evaluateAll(links => links.map(link => link.href))).toContain(overviewScript);
    await page.route('**/superpowers/js/overview.js*', route => route.abort());
    await page.reload();
    await expect(query).toHaveCount(0);
    await expect(page.locator('.search-controls').first()).toBeVisible({timeout: 2000});
    await page.unroute('**/superpowers/js/overview.js*');
    await page.reload();
    await expect(query).toBeVisible();
    for (const action of ['Search','Filter']) {
      await query.locator('input').fill('#' + ticket);
      await query.getByRole('button', {name:action, exact:true}).click();
      await expect(query).toHaveAttribute('data-active', action.toLowerCase());
      await expect(page.locator('table.search-results')).toContainText('Ticketmailer E2E');
      await query.getByRole('button', {name:'Clear search term'}).click();
      await expect(query.locator('input')).toHaveValue('');
    }
    done('navigation-and-search');
    await systemDefaults(page, limited);
    done('defaults');
    await branding(page, browser);
    done('branding');
    await page.goto('/front/knowbaseitem.form.php?id=' + article);
    await expect(page.locator('[data-glpi-kb-content] h1')).toBeVisible();
    await expect(page.locator('[data-glpi-kb-subject]')).toBeHidden();
    const y = selector => page.locator(selector).evaluate(node => node.getBoundingClientRect().y);
    expect(await y('[data-testid=last-update]')).toBeGreaterThan(await y('[data-glpi-kb-content]'));
    done('knowledge');
  }
  await page.goto('/front/ticket.form.php?id=' + ticket);
  const request = page.locator('.sp-work .ITILContent .timeline-header');
  await expect(request.locator('.sp-kind')).toHaveText('Incoming email');
  await expect(request.locator('.sp-sender')).toHaveText('request@example.org');
  await expect(request.locator('.sp-sender')).toHaveAttribute('title','Sender');
  const replySender = page.locator('.sp-work .ITILFollowup .creator .sp-sender').filter({hasText:'reply@example.org'});
  await expect(replySender).toBeVisible();
  await expect(replySender).toHaveText('reply@example.org');
  await expect(page.locator('.ITILFollowup .timeline-header').filter({hasText:'reply@example.org'}).locator('.sp-kind')).toHaveText('Incoming email');
  const outgoing = page.locator('.sp-work .ITILFollowup .creator .badge').filter({hasText:'service@example.org'});
  await expect(outgoing).toBeVisible();
  await expect(page.locator('.ITILFollowup .timeline-header').filter({hasText:'service@example.org'}).locator('.sp-kind')).toHaveText('Outgoing email');
  await expect(outgoing.locator('[id^="user_"]')).toContainText(/glpi/i);
  const options = page.locator('.sp-options');
  await expect(options).toBeVisible();
  await options.getByRole('button', {name:'Ticket options'}).click();
  await expect(options.getByRole('button', {name:'Getting started'})).toBeVisible();
  await expect(options.getByLabel('Ticket display')).toBeVisible();
  const tabItems = options.locator('button.dropdown-item');
  await expect(tabItems.first()).toBeVisible();
  const tabNames = await page.locator('#tabspanel [data-bs-toggle="tab"]').evaluateAll(links =>
    links.map(link => (link.getAttribute('aria-label') || link.textContent).trim().replace(/\s+/g, ' ')));
  for (const label of await tabItems.allTextContents()) expect(tabNames).toContain(label);
  await page.keyboard.press('Escape');
  await expect(page.locator('#itil-footer')).toBeVisible();
  if (mode === 'both') {
    await page.locator('.superpowers-action-reply').click();
    await expect(page.locator('#superpowers-dock')).toBeVisible();
    await library(page, ticket);
  } else {
    await expect(page.locator('.superpowers-timeline-action')).toHaveCount(0);
    await expect(page.locator('#itil-footer button:visible').first()).toBeVisible();
    // Simulate a changed GLPI tab contract after an AJAX update.
    await page.locator('#tabspanel [data-bs-target^="#tab-Ticket_main-"]').first().evaluate(link => link.removeAttribute('data-bs-target'));
    await expect(options).toBeHidden();
    await expect(page.locator('#tabspanel')).toBeVisible();
    await expect(page.locator('#itil-footer')).toBeVisible();
  }
  if (mode === 'on') done('ticket');
}

const modes = process.argv.slice(2);
runScenarios(chromium, modes, check, phases('suite/' + modes.join('-'))).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
