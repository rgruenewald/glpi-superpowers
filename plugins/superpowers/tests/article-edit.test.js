const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require.resolve('../public/js/article-edit.js'), 'utf8');

function mount() {
  let notify, stop, clicks = 0;
  const classList = { contains: () => false };
  const button = { classList, disabled: true, getClientRects: () => [1], click: () => clicks++ };
  const article = { classList, dataset: { glpiKbCanEdit: 'true' }, querySelector: () => null };
  const document = {
    querySelector: () => article,
    addEventListener: (_, handler) => { stop = handler; }, removeEventListener() {},
  };
  class MutationObserver {
    constructor(callback) { notify = callback; }
    observe(_, options) { assert.ok(options.attributeFilter.includes('disabled')); }
    disconnect() { notify = () => {}; }
  }
  vm.runInNewContext(source, {
    URL, location: { href: 'https://example.test/?id=12&sp_edit=1' }, history: { replaceState() {} },
    MutationObserver, document, setTimeout() {}, clearTimeout() {},
  });
  article.querySelector = () => button;
  notify();
  assert.equal(clicks, 0);
  return { article, button, stop, notify: () => notify(), clicks: () => clicks };
}

test('edit opens once when GLPI mounts and enables the action after the article', () => {
  const view = mount();
  view.button.disabled = false;
  view.notify();
  view.notify();
  assert.equal(view.clicks(), 1);
});

test('late actions respect permission and user cancellation', () => {
  const view = mount();
  view.article.dataset.glpiKbCanEdit = 'false';
  view.button.disabled = false;
  view.notify();
  assert.equal(view.clicks(), 0);
  view.stop();
  view.article.dataset.glpiKbCanEdit = 'true';
  view.notify();
  assert.equal(view.clicks(), 0);
});
