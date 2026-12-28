#!/usr/bin/env python3
"""Run isolated GLPI targets/shards; tests inside each instance remain serial."""
from contextlib import ExitStack, nullcontext
import json
import os
from pathlib import Path
import signal
import socket
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
import ci_resources
from ci_signals import LaunchGuard


def validate_config(jobs, shards):
    if jobs not in (1, 2, 3, 4):
        raise ValueError('SUPERPOWERS_INTEGRATION_JOBS must be between 1 and 4')
    if shards not in (1, 2, 4):
        raise ValueError('SUPERPOWERS_INTEGRATION_SHARDS must be 1, 2 or 4')

def test_ids(report, identities=None):
    if report.get('errors'):
        raise ValueError('Playwright discovery reported errors')
    result = set()
    def visit(suite):
        for spec in suite.get('specs', []):
            for test in spec['tests']:
                key = spec['id'] + ':' + test['projectName']
                if key in result:
                    raise ValueError('Duplicate test ID in Playwright discovery')
                result.add(key)
                if identities is not None:
                    identities[key] = [spec['file'], spec['title']]
        for child in suite.get('suites', []):
            visit(child)
    visit(report)
    if not result:
        raise ValueError('Empty Playwright discovery')
    return result

def validate_partitions(full, partitions):
    seen = set()
    for part in partitions:
        if not part or seen & part:
            raise ValueError('Empty or overlapping E2E shard')
        seen.update(part)
    if seen != full:
        raise ValueError('E2E shards omit or add tests')

# Rounded seconds per test from four local JUnit runs. These are scheduling
# hints only: discover every file again, including new and renamed specs.
SECONDS_PER_CASE = {
    'compose-accessibility.spec.js': 4, 'compose-dock.spec.js': 6,
    'compose-preload.spec.js': 7, 'compose-toolbar-layout.spec.js': 6,
    'compose.spec.js': 8, 'exclusive-creation.spec.js': 10,
    'private-notifications.spec.js': 2, 'ticket-status-permissions.spec.js': 6,
    'ticket-status.spec.js': 6, 'timeline-button-height.spec.js': 3,
    'unified.spec.js': 8,
}


def plan_files(identities, shards, jobs):
    costs = {}
    for file, _ in identities.values():
        costs[file] = costs.get(file, 0) + SECONDS_PER_CASE.get(file, 7)
    if len(costs) < shards:
        return None  # Fall back to Playwright's test-level partitioning.
    # With all slots occupied, the first two free slots will also run the
    # module suite and workspace smoke. Leave room for those follow-up jobs.
    loads = [180, 70, 0, 0] if jobs == shards == 4 else [0] * shards
    groups = [[] for _ in loads]
    for file in sorted(costs, key=lambda name: (-costs[name], name)):
        slot = min(range(shards), key=loads.__getitem__)
        groups[slot].append(file)
        loads[slot] += costs[file]
    return groups if all(groups) else None


def verify_inventory(shards, environment, jobs=1):
    command = ['node_modules/.bin/playwright', 'test', '--list', '--reporter=json']
    if shards > 1:
        command += ['--fully-parallel', '--workers=1']
    identities = {}
    def discover(extra):
        return test_ids(json.loads(subprocess.check_output(command + extra, cwd=ROOT, env=environment, text=True)),
                        identities if not extra else None)
    full = discover([])
    parts = [full]
    if shards > 1:
        groups = plan_files(identities, shards, jobs)
        requests = []
        for i in range(1, shards + 1):
            if groups:
                path = Path(environment['SUPERPOWERS_EVIDENCE_DIR']) / f'shard-{i}.txt'
                path.write_text(''.join(name + '\n' for name in groups[i - 1]))
                requests.append(['--test-list', str(path)])
            else:
                requests.append([f'--shard={i}/{shards}'])
        with ThreadPoolExecutor(max_workers=min(3, jobs)) as pool:
            parts = list(pool.map(discover, requests))
    validate_partitions(full, parts)
    destination = environment.get('SUPERPOWERS_EVIDENCE_DIR')
    if destination:
        (Path(destination) / 'e2e-inventory.json').write_text(json.dumps({'all':sorted(full), 'identities':identities, 'shards':[sorted(p) for p in parts]}, indent=2) + '\n')
    print('E2E inventory: ' + str(len(full)) + ' tests; exhaustive disjoint shards ' + str([len(p) for p in parts]), flush=True)

# Each task owns a Compose project, ports and output. Never split one stack's lifecycle.
EXTRA_STACKS = (
    ('superpowers-integration', ['bash', 'scripts/integration/suite.sh', '--ci']),
    ('workspace-smoke', ['bash', 'scripts/verify/workspace-smoke.sh']),
)

# A publisher always rehearses the supported predecessor. A push compares the
# entire outgoing tree, including deletions, not only the tip commit.
UPGRADE_PATHS = (
    'plugins/superpowers/sql', 'plugins/superpowers/bin/migrate.php',
    'plugins/superpowers/src/LegacyMigration.php', 'plugins/superpowers/src/Modules.php',
    'plugins/superpowers/hook.php', 'plugins/superpowers/inc/hook.class.php',
    'plugins/superpowers/inc/config.class.php', 'plugins/superpowers/setup.php',
    'plugins/superpowers/VERSION', 'plugins/superpowers/tests/upgrade-211.php',
    'scripts/integration/upgrade-211.sh', 'scripts/integration/upgrade-211.cjs',
    'plugins/superpowers/src/Notifications.php', 'plugins/superpowers/docs/migration.md',
    'plugins/superpowers/src/AgentTemplates.php', 'plugins/superpowers/src/Preferences.php',
    'plugins/superpowers/tests/upgrade.php', 'plugins/superpowers/tests/legacy-migration.php',
    'plugins/superpowers/tests/static/migrations.sha256', 'scripts/release/release.py',
    'plugins/superpowers/src/Spam/Ledger.php', 'plugins/superpowers/src/Spam/Retention.php',
    'scripts/integration/legacy.php', 'scripts/release/*.sql',
    'scripts/release/integration-matrix.py', 'scripts/release/migration.php',
)


def extra_stacks(env, root=ROOT):
    trigger = env.get('SUPERPOWERS_CI_TRIGGER')
    if trigger != 'publisher':
        if trigger == 'pre-push':
            base = env.get('SP_PUSH_BASE')
        else:
            merge = subprocess.run(['git', 'merge-base', 'origin/main', 'HEAD'], cwd=root,
                                   text=True, capture_output=True)
            base = merge.stdout.strip() if not merge.returncode else None
        # Unknown base (including a new remote ref): require the full rehearsal.
        if base and len(base) in (40, 64) and base.isalnum() and base.strip('0'):
            changed = subprocess.run(['git', 'diff', '--quiet', '--no-renames', base, '--', *UPGRADE_PATHS], cwd=root)
            if changed.returncode == 0 and not subprocess.check_output(
                    ['git', 'ls-files', '--others', '--exclude-standard', '--', *UPGRADE_PATHS], cwd=root):
                return EXTRA_STACKS
    archive = env.get('SUPERPOWERS_TICKETMAILER_211_ARCHIVE') or '.cache/ticketmailer-2.11.0.tar.gz'
    command = ['bash', 'scripts/integration/upgrade-211.sh', archive]
    return (*EXTRA_STACKS, ('upgrade-211', command), ('upgrade-211-defaults', [*command, '--defaults']))


def run_matrix(jobs, targets, environment, command=None, shards=1, extras=(), budget=None):
    validate_config(jobs, shards)
    # Time each entire stack (including teardown), not just Playwright.
    tasks = [(version, digest, shard) for shard in range(1, shards + 1) for version, digest in targets]
    running = []
    results = []
    previous = {}
    def peer_failed():
        for process, stream in running.copy():
            if process.poll() is not None:
                results.append(process.returncode)
                if stream:
                    stream.close()
                running.remove((process, stream))
        return any(results)

    @LaunchGuard
    def interrupted(signum):
        raise KeyboardInterrupt
    try:
        for sig in (signal.SIGINT, signal.SIGTERM):
            previous[sig] = signal.signal(sig, interrupted)
        with ExitStack() as stack:
            sockets = [stack.enter_context(socket.socket()) for _ in range((len(tasks) + len(extras)) * 2)]
            for sock in sockets:
                sock.bind(('127.0.0.1', 0))
            ports = [sock.getsockname()[1] for sock in sockets]
            for index in range(len(tasks) + len(extras)):
                # Refill a free slot immediately, not after the slowest peer.
                while not peer_failed() and len(running) >= jobs:
                    time.sleep(0.1)
                if any(results):
                    break
                if index < len(tasks):
                    version, digest, shard = tasks[index]
                    env = dict(environment, RELEASE_GLPI_VERSION=version, RELEASE_GLPI_SHA256=digest,
                               RELEASE_E2E_SHARD=str(shard), RELEASE_E2E_SHARDS=str(shards),
                               RELEASE_HTTP_PORT=str(ports[index * 2]), RELEASE_MAIL_PORT=str(ports[index * 2 + 1]))
                    name = 'integration-' + version + (f'-shard-{shard}' if shards > 1 else '')
                    args = command or ['bash', 'scripts/ci-timing.sh', name, 'bash', 'scripts/release/integration.sh']
                else:
                    name, extra = extras[index - len(tasks)]
                    env = dict(environment, SP_HTTP_PORT=str(ports[index * 2]), SP_MAIL_PORT=str(ports[index * 2 + 1]))
                    args = ['bash', 'scripts/ci-timing.sh', name, *extra]
                stream = None
                try:
                    # Reserve before releasing the ports. Only the worker keeps
                    # the lock through its EXIT trap, even if the scheduler dies.
                    reservation = ci_resources.acquire(budget, 'stack', name, cancelled=peer_failed) if budget else nullcontext()
                    if reservation is None:
                        break
                    with reservation as slot:
                        if peer_failed():
                            break
                        if slot:
                            env['SP_STACK_FD'] = str(slot.fileno())
                        if env.get('SUPERPOWERS_EVIDENCE_DIR'):
                            stream = (Path(env['SUPERPOWERS_EVIDENCE_DIR']) / (name + '.log')).open('w')
                        sockets[index * 2].close()
                        sockets[index * 2 + 1].close()
                        print('Starting ' + name, flush=True)
                        with interrupted.registering():
                            process = subprocess.Popen(args, cwd=ROOT, env=env, stdout=stream,
                                                       stderr=subprocess.STDOUT, start_new_session=True,
                                                       pass_fds=(slot.fileno(),) if slot else ())
                            running.append((process, stream))
                except BaseException:
                    if stream:
                        stream.close()
                    raise
        for process, stream in running:
            results.append(process.wait())
        return 1 if any(results) else 0
    finally:
        for process, stream in running:
            if process.poll() is None:
                try:
                    os.killpg(process.pid, signal.SIGTERM)
                except ProcessLookupError:
                    pass
        for process, stream in running:
            process.wait()
            if stream:
                stream.close()
        for sig, handler in previous.items():
            signal.signal(sig, handler)

def main():
    env = dict(os.environ)
    jobs = int(env.get('SUPERPOWERS_INTEGRATION_JOBS', '2'))
    shards = int(env.get('SUPERPOWERS_INTEGRATION_SHARDS', '2'))
    validate_config(jobs, shards)
    if env.get('RELEASE_E2E_ALL') != '1' or not env.get('SUPERPOWERS_EVIDENCE_DIR'):
        raise ValueError('Matrix requires full E2E execution and a report directory')
    extras = extra_stacks(env)
    for name, command in extras:
        if name == 'upgrade-211':
            check = subprocess.run([*command, '--check-only'], cwd=ROOT, env=env)
            if check.returncode:
                return check.returncode
    verify_inventory(shards, env, jobs)
    env['SP_E2E_INVENTORY'] = str(Path(env['SUPERPOWERS_EVIDENCE_DIR']) / 'e2e-inventory.json')
    targets = [(env['GLPI_PRIMARY'], env['GLPI_PRIMARY_SHA256'])]
    return run_matrix(jobs, targets, env, shards=shards, extras=extras,
                      budget=ci_resources.budget_directory())

if __name__ == '__main__':
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit(130)
    except ValueError as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
