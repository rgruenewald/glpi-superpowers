// Isolated GLPI form and browser events; no server or npm dependencies.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const assets = JSON.parse(readFileSync(new URL('./fixtures/workspace-assets.json', import.meta.url), 'utf8'));
const scripts = files => files.map(file =>
  readFileSync(new URL('../public/' + file, import.meta.url), 'utf8')).join('\n');

const source = scripts(['js/overview-sidebar.js', ...assets.overview]);

function render({lang = 'en', deleted = '0', saved, storage, view, sidebar, user = 72, action = '/front/ticket.php?criteria[0][link]=AND&criteria[0][field]=12&criteria[0][value]=open&sort[0]=19&start=20'} = {}) {
  const origin = 'https://glpi.invalid';
  const location = {origin, pathname: '/front/ticket.php', hash: '', assign(url) { this.target = new URL(url, origin); }};
  const native = {
    action: new URL(action, origin).href,
    querySelector(selector) {
      if (selector.includes('savedsearches_id')) return {value: saved};
      if (selector.includes('is_deleted')) return {value: deleted};
    },
  };
  let now = 0;
  let tick;
  const output = {isConnected: true, querySelector(selector) {
    if (selector.startsWith('.show-saved-searches')) return sidebar?.toggle;
    return selector === 'table.search-results';
  }, addEventListener() {}};
  const container = {
    parentElement: {classList: {add(name) { assert.equal(name, 'sp-ticket-grid'); }}},
    querySelector(selector) {
      if (selector === '.search-display-data') return output;
      if (selector.includes('form.search-form-container') && action) return native;
    },
    prepend(form) { this.form = form; },
  };
  const document = {
    documentElement: {lang}, addEventListener() {}, querySelectorAll: () => [],
    querySelector(selector) {
      if (selector.startsWith('meta')) return {content: JSON.stringify({user})};
      if (selector.startsWith('.search_page')) return container;
      if (selector === '.saved-searches-panel.ticket') return sidebar?.panel;
    },
    createElement() {
      return {
        dataset: {}, setAttribute() {}, removeAttribute() {}, focus() {}, append(...children) { this.children = children; },
        addEventListener(type, handler) { this[type] = handler; },
      };
    },
  };
  const locale = lang.split(/[-_]/)[0];
  const dictionary = ['de', 'fr', 'es', 'pt', 'it'].includes(locale) ? scripts(['js/locales/' + locale + '.js']) : '';
  runInNewContext(dictionary + source, {
    document, location, window: {jQuery: () => ({data: () => ({getView: () => view})})}, URL, URLSearchParams,
    navigator: {onLine: true}, Date: {now: () => now}, clearTimeout,
    setInterval(callback) { tick = callback; }, clearInterval() { tick = null; },
    sessionStorage: storage, localStorage: storage, matchMedia: sidebar?.matchMedia,
    ResizeObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(target, options) {
        assert.equal(target, sidebar.panel);
        assert.equal(options.box, 'border-box');
        target.resized = () => this.callback([{borderBoxSize: [{inlineSize: target.offsetWidth}]}]);
      }
    },
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(target) { if (target === sidebar?.panel) target.changed = this.callback; }
    },
  });
  const form = container.form;
  const [field, search, filter] = form.children;
  const [input, reset] = field.children;
  return {
    input, reset, location, search, filter,
    idle() { now += 15000; tick?.(); },
    submit(term, grouped = false) {
      input.value = term;
      form.submit({submitter: grouped ? filter : search, preventDefault() {}});
      return location.target.searchParams;
    },
  };
}

test('global ID search includes all statuses and excludes deleted tickets', () => {
  const page = render();
  assert.equal(page.search.children[1].textContent, 'Search');
  const params = page.submit('#456');
  assert.equal(params.get('criteria[0][value]'), 'all');
  assert.equal(params.get('criteria[1][field]'), '2');
  assert.equal(params.get('criteria[1][value]'), '456');
  assert.equal(params.get('is_deleted'), '0');
  assert.equal(params.has('start'), false);
});

test('search follows GLPI French variants and defaults to English for other locales', () => {
  for (const lang of ['fr', 'fr-FR', 'fr_CA', 'fr-BE']) {
    assert.equal(render({lang}).search.children[1].textContent, 'Rechercher');
  }
  for (const [lang, text] of Object.entries({pt_BR:'Pesquisar', es_ES:'Buscar', it_IT:'Cerca', nl_NL:'Search'})) {
    assert.equal(render({lang}).search.children[1].textContent, text);
  }
});

test('filter preserves criteria and sort; reset works without storage', () => {
  const page = render({lang: 'de_DE'});
  assert.equal(page.search.children[1].textContent, 'Suchen');
  const params = page.submit('A & B', true);
  assert.equal(params.get('criteria[0][criteria][0][value]'), 'open');
  assert.equal(params.get('criteria[1][criteria][1][link]'), 'OR');
  assert.equal(params.get('criteria[1][criteria][1][field]'), '21');
  assert.equal(params.get('sort[0]'), '19');
  assert.equal(params.has('start'), false);
  const result = render({action: page.location.target});
  assert.equal(result.input.value, 'A & B');
  result.reset.click();
  assert.equal(result.location.target.searchParams.get('criteria[0][value]'), 'open');
});

test('clearing a filter without storage preserves the hidden trash flag', () => {
  const params = render({deleted: '1'}).submit('printer', true);
  assert.equal(params.get('is_deleted'), '1');
  params.delete('is_deleted'); // GLPI exposes the flag separately from the form action.
  const page = render({deleted: '1', action: '/front/ticket.php?' + params});
  assert.equal(page.input.value, 'printer');
  page.reset.click();
  assert.equal(page.location.target.searchParams.get('is_deleted'), '1');
  assert.equal(page.location.target.searchParams.get('criteria[0][value]'), 'open');
});

test('clearing a draft never drops additional native search criteria', () => {
  for (const grouped of [false, true]) {
    const params = render().submit('printer', grouped);
    const extra = grouped ? 'criteria[1][criteria][2]' : 'criteria[3]';
    for (const [key, value] of Object.entries({link:'AND', field:'3', searchtype:'equals', value:'4'})) {
      params.set(extra + '[' + key + ']', value);
    }
    const page = render({action: '/front/ticket.php?' + params});
    page.input.value = 'draft';
    page.input.input();
    page.reset.click();
    assert.equal(page.location.target, undefined, 'grouped=' + grouped);
  }
});

test('inline clear removes a draft without navigating', () => {
  const page = render();
  page.input.value = 'draft';
  page.input.input();
  assert.equal(page.reset.hidden, false);
  page.reset.click();
  assert.equal(page.input.value, '');
  assert.equal(page.reset.hidden, true);
  assert.equal(page.location.target, undefined);
});

test('empty input restores the original saved search', () => {
  const storage = new Map();
  storage.getItem = storage.get;
  storage.setItem = storage.set;
  storage.removeItem = storage.delete;
  const page = render({storage, saved: '67'});
  page.submit('example');
  const result = render({action: page.location.target, storage});
  result.submit(' ');
  assert.equal(result.location.target.pathname, '/front/savedsearch.php');
  assert.equal(result.location.target.searchParams.get('id'), '67');
  assert.equal(storage.size, 0);
});

test('missing or unrelated form disables filtering but still allows a global search', () => {
  for (const action of [null, '/front/user.php?criteria[0][field]=2', 'https://other.invalid/front/ticket.php?criteria[0][field]=2', '/front/ticket.php']) {
    const page = render({action});
    assert.equal(page.filter.disabled, true);
    assert.equal(page.submit('123').get('criteria[1][value]'), '123');
  }
});

test('idle refresh requires history support and restores it even on a GLPI error', () => {
  let attempts = 0;
  let spinners = 0;
  const view = {
    showLoadingSpinner() { spinners++; },
    refreshResults() { attempts++; this.showLoadingSpinner(); throw new Error('incompatible API'); },
  };
  const page = render({view});
  page.idle();
  assert.equal(attempts, 0);
  view.push_history = true;
  page.idle();
  page.idle();
  assert.equal(attempts, 1);
  assert.equal(view.push_history, true);
  assert.equal(spinners, 0);
  view.showLoadingSpinner();
  assert.equal(spinners, 1);
});

test('desktop sidebar remembers visibility and width per user, mobile opens separately', () => {
  const storage = new Map();
  storage.getItem = storage.get;
  storage.setItem = storage.set;
  function sidebar(width, user = 72) {
    const classes = new Set(['d-none']);
    const toggle = {dataset: {}, classList: {add() {}}, setAttribute(k, v) { this[k] = v; }, focus() {}};
    const panel = {
      id: 'panel', addEventListener() {}, after(rail) { this.rail = rail; },
      style: {setProperty(name, value) { panel.offsetWidth = parseInt(value, 10); }},
      querySelector: s => s === '#itemtype-filtered' ? {querySelector() {}} : null,
      classList: {
        add: name => classes.add(name), contains: name => classes.has(name),
        toggle: (name, value) => value ? classes.add(name) : classes.delete(name),
      },
    };
    const matchMedia = query => ({matches: width >= Number(query.match(/\d+/)[0]), addEventListener() {}});
    render({storage, user, sidebar: {panel, toggle, matchMedia}});
    panel.resized();
    assert.equal(toggle['aria-controls'], 'panel');
    assert.equal(classes.has('pinned'), width >= 992);
    return {
      get width() { return panel.offsetWidth; },
      key(key) { panel.rail.keydown({key, preventDefault() {}}); },
      drag(delta, cancel = false) {
        const rail = panel.rail;
        rail.setPointerCapture = () => {};
        const pointer = {button: 0, isPrimary: true, pointerId: 1, clientX: 300};
        rail.pointerdown(pointer);
        rail.pointermove({...pointer, clientX: 300 + delta});
        if (!cancel) rail.pointerup(pointer);
        rail.lostpointercapture();
      },
      reset() { panel.rail.dblclick(); },
      get open() { return toggle['aria-expanded'] === 'true'; },
      click() {
        panel.classList.toggle('d-none', this.open);
        panel.changed();
      },
    };
  }
  const wide = sidebar(1440);
  assert.ok(wide.open);
  wide.key('ArrowRight');
  assert.equal(sidebar(1440).width, 256);
  assert.equal(sidebar(1440, 73).width, 240);
  wide.key('Home');
  assert.equal(wide.width, 240);
  wide.drag(90);
  assert.equal(sidebar(1440).width, 330);
  wide.drag(100, true);
  assert.equal(wide.width, 330);
  wide.drag(200);
  assert.equal(wide.width, 480);
  wide.drag(-500);
  assert.equal(wide.width, 220);
  wide.reset();
  assert.equal(sidebar(1440).width, 240);
  wide.click();
  assert.ok(!wide.open);
  assert.ok(!sidebar(1440).open);
  assert.ok(sidebar(1440, 73).open);
  const medium = sidebar(1080);
  assert.ok(!medium.open);
  medium.click();
  assert.ok(sidebar(1080).open);
  assert.ok(!sidebar(1080, 73).open);
  const narrow = sidebar(390);
  assert.ok(!narrow.open);
  narrow.click();
  assert.ok(narrow.open);
  assert.ok(!sidebar(390).open);
  assert.ok(sidebar(1080).open);
});

const details = scripts(assets.details);

test('missing tab panes or unknown actions leave native navigation and footer alone', () => {
  const main = {dataset: {bsToggle: 'tab', bsTarget: '#main'}, closest() {}, getAttribute: () => 'Ticket'};
  const other = {...main, dataset: {bsToggle: 'tab', bsTarget: '#missing'}};
  const content = {contains: pane => pane === main};
  const tabs = {parentElement: {querySelector: () => content}, querySelector: () => main, querySelectorAll: () => [main, other]};
  const document = {
    documentElement: {lang: 'en'}, getElementById: id => id === 'main' ? main : null,
    querySelector(selector) {
      if (selector === 'meta[name=sp-ticket-details]') return {content: '{"features":{"knowledge":false}}'};
      if (selector === '#navigationheader') return {querySelector() {}};
      if (selector === '.card-tabs > #tabspanel') return tabs;
      assert.fail('Unexpected DOM access: ' + selector);
    },
    createElement() { assert.fail('Must not replace native tabs'); },
  };
  const window = {bootstrap: {Dropdown() {}, Tab() {}}};
  runInNewContext(details, {document, window});
  other.dataset = {};
  runInNewContext(details, {document, window});
});
