const assert = require('node:assert/strict');
const child = require('node:child_process');
const test = require('node:test');
require('@playwright/test');

test('only stable disposable services use stack-local Docker exec', t => {
  const calls = [];
  const id = 'a'.repeat(64);
  let removed = false;
  const payload = Buffer.from('synthetic');
  t.mock.method(child, 'execFileSync', (file, args, options) => {
    assert.equal(file, 'docker');
    calls.push(args);
    if (args[3] === 'ps') return 'b'.repeat(64);
    if (args.includes('-i')) assert.equal(options.input, payload);
    if (removed && args.includes(id)) throw new Error('container removed');
    return 'output';
  });
  const {compose, composeWithInput, sql} = require('./e2e/status-helpers');
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = {...env, RELEASE_E2E_ALL: '1', SUPERPOWERS_DOCKER_CONTEXT: 'test',
    COMPOSE_PROJECT_NAME: 'superpowers-release-123', SP_E2E_PROJECT: 'superpowers-release-123',
    SP_E2E_CONTEXT: 'test', SP_E2E_GLPI_ID: id, SP_E2E_DB_ID: 'd'.repeat(64)};
  const args = ['exec', '-T', '--user', 'www-data', 'glpi', 'php', 'fixture'];
  assert.equal(compose(...args), 'output');
  compose(...args);
  assert.deepEqual(calls, [
    ...Array(2).fill(['--context', 'test', 'exec', '--user', 'www-data', id, 'php', 'fixture']),
  ]);
  compose('stop', 'mailpit');
  assert.deepEqual(calls.at(-1).slice(2), ['compose', 'stop', 'mailpit']);
  composeWithInput(payload, ...args);
  assert.deepEqual(calls.at(-1).slice(2), ['exec', '-i', '--user', 'www-data', id, 'php', 'fixture']);
  compose('exec', '-T', 'db', 'mariadb');
  assert.deepEqual(calls.at(-1).slice(2), ['exec', 'd'.repeat(64), 'mariadb']);
  removed = true;
  const before = calls.length;
  assert.throws(() => compose(...args), /container removed/);
  assert.equal(calls.length, before + 1);
  delete process.env.SP_E2E_DB_ID;
  assert.throws(() => compose('exec', '-T', 'db', 'mariadb'), /one running/);
  process.env.COMPOSE_PROJECT_NAME = 'superpowers-release-456';
  assert.throws(() => compose(...args), /one running/);
  delete process.env.SP_E2E_PROJECT;
  assert.throws(() => compose(...args), /one running/);
  process.env.COMPOSE_PROJECT_NAME = 'workspace-1234567890abcdef-sp2';
  delete process.env.RELEASE_E2E_ALL;
  const write = () => sql('UPDATE synthetic SET value=1');
  const workspaceStart = calls.length;
  assert.throws(write, /one running/);
  process.env.SP_E2E_PROJECT = process.env.COMPOSE_PROJECT_NAME;
  process.env.SP_E2E_DB_ID = id;
  assert.throws(write, /container removed/);
  assert.equal(calls.length, workspaceStart + 1);
  assert.deepEqual(calls.at(-1).slice(2, 5), ['exec', id, 'mariadb']);
  delete process.env.SP_E2E_PROJECT;
  process.env.COMPOSE_PROJECT_NAME = 'dev';
  compose(...args);
  assert.deepEqual(calls.at(-1).slice(2), ['compose', ...args]);
});
