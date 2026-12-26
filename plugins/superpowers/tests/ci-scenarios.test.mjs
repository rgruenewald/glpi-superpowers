import assert from 'node:assert/strict';
import test from 'node:test';
import scenarios from '../../../scripts/integration/scenarios.cjs';

test('article diagnostics only report fixed readiness flags, preserving the original error', async () => {
  const messages = [];
  const failure = new Error('fixture failed');
  for (const closed of [false, true]) {
    const article = {evaluate: async () => {
      if (closed) throw new Error('private page data');
      return {reader: true, allowed: true, toggle: false, cancel: false, editor: false, secret: 'private'};
    }};
    await assert.rejects(scenarios.checkArticle(article, '12', async () => { throw failure; },
      message => messages.push(message)), error => error === failure);
  }
  assert.deepEqual(messages, ['Article readiness: reader=true allowed=true toggle=false cancel=false editor=false',
    'Article readiness: unavailable']);
});

for (const failing of [false, true]) {
  test('UI batches isolate contexts and close the browser, failure=' + failing, async () => {
    const events = [];
    const completed = [];
    const contexts = new Set();
    const chromium = {
      async launch() {
        events.push('launch');
        return {
          contexts: () => [...contexts],
          close() { events.push('closed'); },
        };
      },
    };
    const run = scenarios.runScenarios(chromium, ['both', 'fallback', 'disable'], async (browser, mode) => {
      assert.deepEqual(browser.contexts(), []);
      events.push(mode);
      for (let i = 0; i < 2; i++) {
        contexts.add({async close() { contexts.delete(this); }});
      }
      if (failing && mode === 'fallback') throw new Error('fixture failed');
    }, label => completed.push(label));
    if (failing) await assert.rejects(run, /fixture failed/);
    else await run;
    assert.deepEqual(completed, ['launch', 'both', ...(failing ? [] : ['fallback', 'disable'])]);
    assert.equal(contexts.size, 0);
    assert.deepEqual(events, ['launch', 'both', 'fallback', ...(failing ? [] : ['disable']), 'closed']);
  });
}
