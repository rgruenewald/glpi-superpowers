import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {runInNewContext} from 'node:vm';

test('only entity grouping and person filters opt into their compact summaries', async () => {
  const window = {};
  const fetch = async url => ({ok: true, json: () => new URL(url).searchParams});
  const source = new URL('../public/js/workspace/menus.js', import.meta.url);
  runInNewContext(readFileSync(source, 'utf8'), {window, fetch});
  const {summary} = window.SuperpowersOverview.menus({
    root: 'https://glpi.invalid', listUrl: url => new URL(url), t: key => key,
  });
  const native = 'https://glpi.invalid/?summary_view=groups&summary_view=foreign&visible=99';
  assert.equal((await summary(native, '80')).has('summary_view'), false);
  for (const field of ['4', '5']) {
    const url = native + '&summary_view=people';
    const filter = await summary(url, field);
    assert.deepEqual(filter.getAll('summary_view'), ['people']);
    assert.equal(filter.has('visible'), false);
    for (const ids of [[], [1, 2]]) {
      const grouping = await summary(url, field, ids);
      assert.equal(grouping.has('summary_view'), false);
      assert.deepEqual(grouping.getAll('visible'), ids.length ? ['1,2'] : []);
    }
  }
  for (const ids of [[], [1, 2], [3, 4]]) {
    const params = await summary(native, '80', ids);
    assert.deepEqual(params.getAll('summary_view'), ['groups']);
    if (ids.length) assert.equal(params.get('visible'), ids.join(','));
  }
});
