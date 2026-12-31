import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../public/js/workspace-view.js', import.meta.url), 'utf8');

test('native search page to worklist: bind the group to the ordered result, user and current scope', () => {
  const window = {};
  const storage = new Map();
  let writes = 0;
  const sessionStorage = { getItem: key => storage.get(key), setItem: (key, value) => { writes++; storage.set(key, value); },
    removeItem: key => storage.delete(key) };
  runInNewContext(source, { window, sessionStorage, URL, URLSearchParams });
  const view = window.SuperpowersView;
  const ids = Array.from({length: 100}, (_, i) => 100 - i);
  const form = { action: 'https://glpi.invalid/front/ticket.php?criteria[0][field]=5&criteria[0][value]=myself',
    querySelector: () => null };
  const output = {querySelector: () => form, querySelectorAll: () => ids.map(id => ({
    href: 'https://glpi.invalid/front/ticket.form.php?id=' + id,
  }))};
  const data = {id: 5, root:'', user:7, viewKey:'profile-A', standards: {
    mine: {query:'criteria[0][link]=AND&criteria[0][value]=myself&criteria[0][field]=5', group:'Meine Tickets'},
  }};
  const result = {page:ids.map(id => ({id})), viewKey:data.viewKey};
  const groups = new Map([[42,'Support']]);
  view.remember(output, data, groups, '');
  assert.equal(view.heading(data, result), 'Meine Tickets');
  view.remember(output, data, groups, '');
  assert.equal(writes, 1, 'opening a result does not rewrite an unchanged page');
  ids.reverse();
  view.remember(output, data, groups, '');
  assert.equal(view.heading(data, result), undefined, 'same form with reordered rows invalidates the hint');
  ids.reverse();
  view.remember(output, data, groups, '');
  assert.equal(view.heading(data, result), 'Meine Tickets');
  assert.equal(view.heading({...data, user:8}, result), undefined);
  assert.equal(view.heading({...data, features:{group_name:false}}, result), undefined);
  assert.equal(view.heading(data, {...result, viewKey:'other entities'}), undefined);
  assert.equal(view.heading(data, {...result, page:[...result.page].reverse()}), undefined);
  assert.equal(view.heading(data, {...result, page:result.page.slice(1)}), undefined);
  ids.push(...Array.from({length:20}, (_, i) => 101 + i));
  view.remember(output, data, groups, '');
  assert.equal(view.heading(data, result), undefined, 'matching window does not identify a larger page');
  ids.length = 100;
  form.querySelector = selector => selector.includes('is_deleted') ? {value:'1'} : null;
  view.remember(output, data, groups, '');
  assert.equal(view.heading(data, result), undefined, 'hidden trash flag excludes normal presets');
  form.querySelector = () => null;
  form.action += '&is_deleted=1';
  view.remember(output, data, groups, '');
  assert.equal(view.heading(data, result), undefined);
  form.action = 'https://glpi.invalid/front/ticket.php?savedsearches_id=42&term=confidential';
  view.remember(output, data, groups, '');
  assert.equal(view.heading(data, result), 'Support');
  assert.ok(![...storage.values()].join('').includes('confidential'));
  view.remember(output, data, new Map(), '');
  assert.equal(view.heading(data, result), undefined);
});
