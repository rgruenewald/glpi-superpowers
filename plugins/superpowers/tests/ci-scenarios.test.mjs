import assert from 'node:assert/strict';
import test from 'node:test';
import scenarios from '../../../scripts/integration/scenarios.cjs';

for (const failing of [false, true]) {
  test('UI batches isolate contexts and close the browser, failure=' + failing, async () => {
    const events = [];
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
    });
    if (failing) await assert.rejects(run, /fixture failed/);
    else await run;
    assert.equal(contexts.size, 0);
    assert.deepEqual(events, ['launch', 'both', 'fallback', ...(failing ? [] : ['disable']), 'closed']);
  });
}
