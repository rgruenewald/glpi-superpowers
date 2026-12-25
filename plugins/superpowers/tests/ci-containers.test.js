const assert = require('node:assert/strict');
const child = require('node:child_process');
const test = require('node:test');
require('@playwright/test');

test('only stable disposable services use stack-local Docker exec', t => {
  const calls = [];
  let id = 'a'.repeat(64);
  t.mock.method(child, 'execFileSync', (file, args) => {
    assert.equal(file, 'docker');
    calls.push(args);
    if (args[3] === 'ps') return id;
    return 'output';
  });
  const {compose} = require('./e2e/status-helpers');
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = {...env, RELEASE_E2E_ALL: '1', SUPERPOWERS_DOCKER_CONTEXT: 'test',
    COMPOSE_PROJECT_NAME: 'superpowers-release-123'};
  const args = ['exec', '-T', '--user', 'www-data', 'glpi', 'php', 'fixture'];
  assert.equal(compose(...args), 'output');
  compose(...args);
  assert.deepEqual(calls, [
    ['--context', 'test', 'compose', 'ps', '-q', 'glpi'],
    ...Array(2).fill(['--context', 'test', 'exec', '--user', 'www-data', id, 'php', 'fixture']),
  ]);
  compose('stop', 'mailpit');
  assert.deepEqual(calls.at(-1).slice(2), ['compose', 'stop', 'mailpit']);
  id = '';
  assert.throws(() => compose('exec', '-T', 'db', 'mariadb'), /one running/);
  process.env.COMPOSE_PROJECT_NAME = 'superpowers-release-456';
  assert.throws(() => compose(...args), /one running/);
  process.env.COMPOSE_PROJECT_NAME = 'dev';
  compose(...args);
  assert.deepEqual(calls.at(-1).slice(2), ['compose', ...args]);
});
