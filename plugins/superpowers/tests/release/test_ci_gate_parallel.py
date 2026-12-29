"""Independent gate scheduling, failure propagation and process-group cleanup."""
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[4]
spec = importlib.util.spec_from_file_location('ci_parallel', ROOT / 'scripts/ci-parallel.py')
parallel = importlib.util.module_from_spec(spec)
spec.loader.exec_module(parallel)

WORKER = '''import json, os, pathlib, signal, subprocess, sys, time
root = pathlib.Path(os.environ['RESULTS'])
name = sys.argv[-1]
def stop(sig, frame):
    (root / (name + '.stopped')).touch()
    raise SystemExit(143)
signal.signal(signal.SIGTERM, stop)
start = time.monotonic()
(root / (name + '.ready')).touch()
if os.environ.get('REFILL') and name == 'integration':
    while not (root / 'offline-contracts.ready').exists():
        if time.monotonic() - start > 5:
            raise TimeoutError('integration blocked the contract queue')
        time.sleep(0.01)
if os.environ.get('NESTED'):
    subprocess.Popen([sys.executable, __file__, name + '-child'], env={k:v for k,v in os.environ.items() if k != 'NESTED'})
# A fixed sleep can expire before a loaded host schedules the third interpreter.
if 'EXPECTED_WORKERS' in os.environ:
    while len(list(root.glob('*.ready'))) < int(os.environ['EXPECTED_WORKERS']):
        if time.monotonic() - start > 10:
            raise TimeoutError('workers did not overlap')
        time.sleep(0.01)
else:
    time.sleep(float(os.environ.get('DELAY', '0.2')))
(root / (name + '.json')).write_text(json.dumps({'start':start, 'end':time.monotonic()}))
sys.exit(23 if os.environ.get('FAIL') == name else 0)
'''

class GateSchedulingTest(unittest.TestCase):
    def exercise(self, jobs, fail=''):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            worker = folder / 'worker.py'
            worker.write_text(WORKER)
            env = dict(os.environ, RESULTS=tmp, SUPERPOWERS_EVIDENCE_DIR=tmp, FAIL=fail, EXPECTED_WORKERS=str(jobs))
            result = parallel.run_gates(jobs, env, [sys.executable, str(worker)])
            reports = {p.stem: json.loads(p.read_text()) for p in folder.glob('*.json')}
            return result, reports

    def test_release_workers_partition_the_entire_discovery(self):
        module = importlib.util.spec_from_file_location('ci_contracts', ROOT / 'scripts/ci-contracts.py')
        contracts = importlib.util.module_from_spec(module)
        module.loader.exec_module(contracts)
        loader = unittest.TestLoader()
        suite = loader.discover(str(ROOT / 'plugins/superpowers/tests/release'))
        self.assertFalse(loader.errors)
        expected = [case.id() for case in contracts.cases(suite)]
        self.assertEqual(len(expected), suite.countTestCases())
        groups = contracts.partition(suite)
        archive = {case.id() for case in groups['archive']}
        other = {case.id() for case in groups['release']}
        self.assertTrue(archive and other and archive.isdisjoint(other))
        self.assertCountEqual(expected, archive | other)
        self.assertEqual({name.split('.')[0] for name in archive}, {'test_release', 'test_package_handoff'})

    def test_three_gates_overlap(self):
        result, reports = self.exercise(3)
        self.assertEqual(result, 0)
        self.assertEqual(set(reports), set(parallel.GATES))
        self.assertLess(max(r['start'] for r in reports.values()), min(r['end'] for r in reports.values()))

    def test_preparation_groups_join_all_peers_and_fail_closed(self):
        self.assertEqual(parallel.GROUPS['quick'], ('security', 'php-matrix'))
        for group in ('dependencies', 'contracts', 'quick'):
            gates = parallel.GROUPS[group]
            with self.subTest(group=group), tempfile.TemporaryDirectory() as tmp:
                folder = Path(tmp)
                worker = folder / 'worker.py'
                worker.write_text(WORKER)
                env = dict(os.environ, RESULTS=tmp, SUPERPOWERS_EVIDENCE_DIR=tmp, FAIL=gates[-1])
                result = parallel.run_gates(3, env, [sys.executable, str(worker)], gates=gates)
                self.assertEqual(result, 1)
                self.assertEqual({p.stem for p in folder.glob('*.json')}, set(gates))

    def test_full_queue_refills_during_integration_and_joins_failed_contract(self):
        gates = parallel.GROUPS['full']
        self.assertEqual(gates, parallel.GATES + parallel.GROUPS['contracts'])
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            worker = folder / 'worker.py'
            worker.write_text(WORKER)
            env = dict(os.environ, RESULTS=tmp, SUPERPOWERS_EVIDENCE_DIR=tmp,
                       REFILL='1', EXPECTED_WORKERS='3', FAIL='release-contracts')
            self.assertEqual(parallel.run_gates(3, env, [sys.executable, str(worker)], gates=gates), 1)
            reports = {p.stem: json.loads(p.read_text()) for p in folder.glob('*.json')}
            self.assertEqual(set(reports), set(gates))
            self.assertLess(reports['offline-contracts']['start'], reports['integration']['end'])
            events = sorted((report[key], change) for report in reports.values()
                            for key, change in [('start', 1), ('end', -1)])
            active = 0
            for _, change in events:
                active += change
                self.assertLessEqual(active, 3)

    def test_last_contract_failure_is_visible_before_integration_finishes(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            worker = folder / 'worker.py'
            worker.write_text('''import pathlib, sys, time
root = pathlib.Path(__file__).parent
if sys.argv[-1] == 'offline-contracts':
    sys.exit(23)
deadline = time.monotonic() + 3
while not (root / 'reported').exists():
    if time.monotonic() > deadline:
        sys.exit(24)
    time.sleep(0.01)
(root / 'cleaned').touch()
''')
            env = dict(os.environ, SUPERPOWERS_EVIDENCE_DIR=tmp)
            def observe(message, *, flush):
                if 'CI gate offline-contracts: exit 23' in message and flush:
                    (folder / 'reported').touch()
            with patch.object(parallel, 'print', observe, create=True):
                result = parallel.run_gates(3, env, [sys.executable, str(worker)],
                                            gates=('integration', 'offline-contracts'))
            self.assertEqual(result, 1)
            self.assertTrue((folder / 'reported').exists())
            self.assertTrue((folder / 'cleaned').exists())

    def test_serial_control_retains_every_gate(self):
        result, reports = self.exercise(1)
        self.assertEqual(result, 0)
        for a, b in zip(parallel.GATES, parallel.GATES[1:]):
            self.assertGreaterEqual(reports[b]['start'], reports[a]['end'])

    def test_failure_of_any_gate_blocks_success_without_skipping_peers(self):
        for gate in parallel.GATES:
            with self.subTest(gate=gate):
                result, reports = self.exercise(3, fail=gate)
                self.assertEqual(result, 1)
                self.assertEqual(set(reports), set(parallel.GATES))

    def test_invalid_concurrency_is_rejected(self):
        for jobs in (0, 2, 4):
            with self.assertRaises(ValueError):
                parallel.run_gates(jobs, {})

    def test_sigterm_cleans_all_worker_and_nested_processes(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            worker = folder / 'worker.py'
            worker.write_text(WORKER)
            code = ('import runpy,os,sys; m=runpy.run_path(sys.argv[1]); '
                    'sys.exit(m["run_gates"](3,dict(os.environ),[sys.executable,sys.argv[2]]))')
            process = subprocess.Popen([sys.executable, '-c', code, str(ROOT / 'scripts/ci-parallel.py'), str(worker)],
                env=dict(os.environ, RESULTS=tmp, SUPERPOWERS_EVIDENCE_DIR=tmp, DELAY='30', NESTED='1'),
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                deadline = time.monotonic() + 10
                while len(list(folder.glob('*.ready'))) < 6 and time.monotonic() < deadline:
                    time.sleep(0.01)
                self.assertEqual(len(list(folder.glob('*.ready'))), 6)
                process.terminate()
                self.assertEqual(process.wait(timeout=10), 143)
                deadline = time.monotonic() + 3
                while len(list(folder.glob('*.stopped'))) < 6 and time.monotonic() < deadline:
                    time.sleep(0.01)
                self.assertEqual(len(list(folder.glob('*.stopped'))), 6)
            finally:
                if process.poll() is None:
                    process.terminate()
                    process.wait(timeout=10)

    def test_spawn_failure_cleans_already_started_worker(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            worker = folder / 'worker.py'
            worker.write_text(WORKER)
            env = dict(os.environ, RESULTS=tmp, SUPERPOWERS_EVIDENCE_DIR=tmp, DELAY='30')
            real_popen = subprocess.Popen
            def spawn(*args, **kwargs):
                if (folder / 'security.ready').exists():
                    raise FileNotFoundError('synthetic spawn failure')
                process = real_popen(*args, **kwargs)
                deadline = time.monotonic() + 10
                while not (folder / 'security.ready').exists() and time.monotonic() < deadline:
                    time.sleep(0.01)
                return process
            with patch.object(parallel.subprocess, 'Popen', side_effect=spawn):
                with self.assertRaises(FileNotFoundError):
                    parallel.run_gates(3, env, [sys.executable, str(worker)])
            self.assertTrue((folder / 'security.stopped').exists())

    def test_gate_dispatch_runs_measurement_before_parallel_workers(self):
        # Execute the real phase functions and dispatch in a disposable tree.
        # Only the scheduler and shell functions run; replace all timed leaf commands.
        ci = (ROOT / 'scripts/ci').read_text()
        selection = ci[ci.index('profile='):ci.index('# Workers share')]
        body = selection + ci[ci.index('composer_cmd() {'):]
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            scripts = folder / 'scripts'
            scripts.mkdir()
            (scripts / 'ci-parallel.py').write_text((ROOT / 'scripts/ci-parallel.py').read_text())
            (scripts / 'release').mkdir()
            for source in ('ci_signals.py', 'ci-php.sh', 'release/glpi-image.sh'):
                (scripts / source).write_bytes((ROOT / 'scripts' / source).read_bytes())
            (scripts / 'ci').write_text('''set -euo pipefail
source scripts/ci-php.sh
docker() {
  case "$3" in
    run) printf '%064d\n' 1 ;;
    rm) return 0 ;;
    *) return 1 ;;
  esac
}
context=synthetic
COMPOSER_IMAGE=test
PHP_MATRIX=(8.3)
timed() {
  local name=$1
  shift
  echo "$name" >> events
  case "$name" in
    dependencies|package-contracts|parallel-gates|security|php-matrix) "$@" ;;
    package-build) echo fixture > "$RELEASE_ASSET_DIR/test.tar.gz" ;;
    php-8.3-build) printf 'sha256:%064d' 1 > "$SUPERPOWERS_EVIDENCE_DIR/php-8.3.iid" ;;
    glpi-image-build) echo fixture > "$SUPERPOWERS_EVIDENCE_DIR/glpi.iid" ;;
    ui-performance|ui-timeline)
      echo "$name $*" >> benchmark-commands
      if [[ $name == ui-timeline ]]; then test "${FAIL_TIMELINE:-0}" = 0; fi ;;
    codeql) test "${FAIL_SCAN:-0}" = 0 ;;
  esac
}
''' + body)
            (folder / 'summary.json').touch()
            env = dict(PATH=os.environ['PATH'], SUPERPOWERS_EVIDENCE_DIR=tmp,
                       RELEASE_ASSET_DIR=tmp, SUPERPOWERS_GATE_JOBS='1')
            for mode in ('quick', 'all'):
                events = folder / 'events'
                events.write_text('')
                subprocess.run(['bash', 'scripts/ci', mode], cwd=folder, env=env,
                               check=True, capture_output=True, timeout=30)
                steps = events.read_text().splitlines()
                for name in ('composer-audit', 'npm-audit', 'release-contracts', 'ui-contracts', 'wiki-links', 'score',
                             'archive-contracts', 'ui-performance', 'parallel-gates', 'codeql', 'phpstan', 'php-8.3-unit', 'php-8.3-modules'):
                    self.assertEqual(steps.count(name), 1, (name, steps))
                self.assertLess(steps.index('ui-performance'), steps.index('parallel-gates'))
                self.assertLess(steps.index('parallel-gates'), steps.index('codeql'))
                self.assertEqual(steps.count('glpi-image-build'), int(mode == 'all'))
                self.assertEqual(steps.count('integration-matrix'), int(mode == 'all'))
            full_steps = steps
            events.write_text('')
            subprocess.run(['bash', 'scripts/ci', 'all'], cwd=folder,
                           env=dict(env, SUPERPOWERS_GATE_JOBS='3'), check=True, capture_output=True, timeout=30)
            concurrent = events.read_text().splitlines()
            self.assertCountEqual(concurrent, full_steps + ['ui-timeline'])
            self.assertLess(concurrent.index('ui-contracts'), concurrent.index('ui-timeline'))
            self.assertEqual((folder / 'benchmark-commands').read_text().splitlines(), [
                'ui-performance npm run test:performance',  # quick
                'ui-performance npm run test:performance',  # serial
                'ui-performance npm run test:performance -- measure',
                'ui-timeline npm run test:performance -- functional',
            ])
            failed_ui = subprocess.run(['bash', 'scripts/ci', 'all'], cwd=folder,
                                       env=dict(env, SUPERPOWERS_GATE_JOBS='3', FAIL_TIMELINE='1'),
                                       capture_output=True, timeout=30)
            self.assertNotEqual(failed_ui.returncode, 0)
            for name in ('release-contracts', 'ui-contracts', 'archive-contracts'):
                self.assertLess(concurrent.index('parallel-gates'), concurrent.index(name))
                self.assertLess(full_steps.index(name), full_steps.index('ui-performance'))
            for profile in ('catalogs', 'styles', 'scripts', 'php-runtime', 'php-tests', 'handbook'):
                events.write_text('')
                (scripts / 'ci_profile.py').write_text(f'print({profile!r})')
                hook_env = dict(env, SP_SINGLE_BRANCH='1', SUPERPOWERS_CI_TRIGGER='pre-push',
                                SP_TIMELINE_CONTRACTS='1')
                subprocess.run(['bash', 'scripts/ci', 'all'], cwd=folder, env=hook_env,
                               check=True, capture_output=True, timeout=30)
                actual = events.read_text().splitlines()
                if profile == 'handbook':
                    self.assertEqual(actual, ['wiki-links', 'handbook-navigation'])
                    continue
                if profile in ('styles', 'scripts'):
                    self.assertCountEqual(actual, [step for step in full_steps if step != 'ui-performance'])
                    continue
                omitted = {'security', 'codeql'}
                if profile == 'catalogs':
                    omitted.add('ui-performance')
                if profile == 'php-tests':
                    omitted.update(('glpi-image-build', 'integration-matrix'))
                self.assertCountEqual(actual, [step for step in full_steps if step not in omitted])
            for override in ({'SUPERPOWERS_CI_TRIGGER': 'publisher'}, {'SUPERPOWERS_SCREENSHOTS': '1'},
                             {'SP_SINGLE_BRANCH': '0'}, {'PERFORMANCE_CANDIDATE_SCRIPT': 'override.js'}):
                events.write_text('')
                subprocess.run(['bash', 'scripts/ci', 'all'], cwd=folder, env=hook_env | override,
                               check=True, capture_output=True, timeout=30)
                self.assertCountEqual(events.read_text().splitlines(), full_steps)
            failed = subprocess.run(['bash', 'scripts/ci', 'quick'], cwd=folder,
                                    env=dict(env, FAIL_SCAN='1'), capture_output=True, timeout=30)
            self.assertNotEqual(failed.returncode, 0)

    def test_full_pipeline_keeps_performance_outside_parallel_phase(self):
        ci = (ROOT / 'scripts/ci').read_text()
        section = ci.split('  all)', 1)[1].split(';;', 1)[0]
        self.assertLess(section.index('gate_package_and_contracts'), section.index('scripts/ci-parallel.py'))
        for gate in parallel.GATES:
            self.assertIn(gate, ci.split('  _worker)', 1)[1])
        self.assertIn('gate_security', ci.split('  quick)', 1)[1].split(';;', 1)[0])
