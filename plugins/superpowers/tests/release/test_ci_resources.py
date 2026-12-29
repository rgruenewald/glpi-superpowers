"""Offline checks for cooperating worktrees and private CI resource evidence."""
from contextlib import ExitStack, chdir
import io
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[4]
SCRIPTS = ROOT / 'scripts'
matrix = runpy.run_path(str(SCRIPTS / 'release/integration-matrix.py'))
resources = matrix['ci_resources']


class ResourceTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        env = patch.dict(os.environ, SUPERPOWERS_EVIDENCE_DIR=temp.name)
        env.start()
        self.addCleanup(env.stop)

    def records(self, section):
        return [json.loads(p.read_text()) for p in (self.root / section).glob('*.json')]

    def test_linked_worktrees_share_four_stack_slots_and_one_separate_scan(self):
        peer = self.root / 'peer'
        with chdir(self.root), ExitStack() as held:
            subprocess.run(['git', 'init', '-q'], check=True)
            subprocess.run(['git', 'worktree', 'add', '-q', '--orphan', '-b', 'peer', peer], check=True)
            directory = resources.budget_directory()
            for i in range(4):
                held.enter_context(resources.acquire(directory, 'stack', 'test'))
            held.enter_context(resources.acquire(directory, 'codeql', 'codeql'))
            with chdir(peer):
                self.assertEqual(resources.budget_directory(), directory)
                for kind in ('stack', 'codeql'):
                    with self.assertRaises(TimeoutError):
                        resources.acquire(directory, kind, 'blocked', timeout=0)
        self.assertEqual(sum(r['status'] == 'timeout' for r in self.records('reservations')), 2)
        with resources.acquire(directory, 'codeql', 'retry', timeout=0):
            pass

    def test_worker_holds_last_slot_until_exit_then_waiter_runs(self):
        worker = self.root / 'worker.py'
        worker.write_text('import time, pathlib, os\n'
                          'root=pathlib.Path(os.environ["SUPERPOWERS_EVIDENCE_DIR"])\n'
                          'name=os.environ["RELEASE_GLPI_VERSION"]\n'
                          'start=time.monotonic()\ntime.sleep(.35)\n'
                          '(root/name).write_text(f"{start} {time.monotonic()}")\n')
        with ExitStack() as held:
            for i in range(3):
                held.enter_context(resources.acquire(self.root, 'stack', 'peer'))
            status = matrix['run_matrix'](2, [('first', 'x'), ('second', 'y')], dict(os.environ),
                                          [sys.executable, str(worker)], budget=self.root)
        self.assertEqual(status, 0)
        first_end = float((self.root / 'first').read_text().split()[1])
        second_start = float((self.root / 'second').read_text().split()[0])
        self.assertGreaterEqual(second_start, first_end)
        self.assertGreater(max(r['queue_seconds'] for r in self.records('reservations')), .25)

    def test_failed_peer_during_slot_wait_prevents_next_launch(self):
        worker = self.root / 'fail.py'
        worker.write_text('import os,pathlib,time\n'
                          'root=pathlib.Path(os.environ["SUPERPOWERS_EVIDENCE_DIR"])\n'
                          '(root/os.environ["RELEASE_GLPI_VERSION"]).touch()\n'
                          'time.sleep(.35)\nraise SystemExit(17)\n')
        with ExitStack() as held:
            for i in range(3):
                held.enter_context(resources.acquire(self.root, 'stack', 'peer'))
            status = matrix['run_matrix'](2, [('first', 'x'), ('second', 'y')], dict(os.environ),
                                          [sys.executable, str(worker)], budget=self.root)
        self.assertEqual(status, 1)
        self.assertTrue((self.root / 'first').exists())
        self.assertFalse((self.root / 'second').exists())

    def test_timed_worker_registers_real_project_through_inherited_descriptor(self):
        subprocess.run(['git', 'init', '-q', self.root], check=True)
        with chdir(self.root):
            directory = resources.budget_directory()
        worker = self.root / 'worker.sh'
        worker.write_text('set -eu\ncd "$1"\npython3 "$2" rootless workspace-probe-sp2\n')
        extra = ('workspace-smoke', ['bash', str(worker), str(self.root), str(SCRIPTS / 'ci_resources.py')])
        self.assertEqual(matrix['run_matrix'](1, [], dict(os.environ), extras=[extra], budget=directory), 0)
        self.assertEqual(json.loads((directory / 'stack-0').read_text()), ['rootless', 'workspace-probe-sp2'])

    def test_residual_project_blocks_only_its_slot_until_confirmed_empty(self):
        with resources.acquire(self.root, 'stack', 'old') as slot:
            resources.remember_stack(slot, 'rootless', 'superpowers-release-123')
        with patch.object(subprocess, 'check_output', return_value=b'container') as inspect:
            with resources.acquire(self.root, 'stack', 'next', timeout=0) as other:
                self.assertNotEqual(other.name, slot.name)
            self.assertIn('label=com.docker.compose.project=superpowers-release-123', inspect.call_args.args[0])
            inspect.side_effect = subprocess.TimeoutExpired('docker', 10)
            with resources.acquire(self.root, 'stack', 'unknown', timeout=0) as other:
                self.assertNotEqual(other.name, slot.name)
            inspect.side_effect = None
            inspect.return_value = b''
            with resources.acquire(self.root, 'stack', 'clean', timeout=0) as clean:
                self.assertEqual(clean.name, slot.name)

    def test_stack_blockers_report_once_per_reason_without_private_details(self):
        output = io.StringIO()
        timeout = subprocess.TimeoutExpired('private-command', 10)
        replies = [b'private-id', b'private-id', timeout, timeout, b'']
        with ExitStack() as held:
            for _ in range(3):
                held.enter_context(resources.acquire(self.root, 'stack', 'peer'))
            with resources.acquire(self.root, 'stack', 'old') as slot:
                resources.remember_stack(slot, 'private-context', 'private-project')
            with patch.object(subprocess, 'check_output', side_effect=replies), \
                    patch.object(time, 'sleep'), patch.object(sys, 'stdout', output):
                with resources.acquire(self.root, 'stack', 'retry', timeout=5) as clean:
                    self.assertEqual(clean.name, slot.name)
        self.assertEqual(output.getvalue().splitlines(), [
            'Stack slot 3: containers-remain',
            'Waiting for shared CI capacity: stack',
            'Stack slot 3: inspection-unavailable',
        ])

    def test_process_death_and_spawn_failure_release_slots(self):
        worker = self.root / 'holder.py'
        worker.write_text('import sys,time,pathlib\n'
                          'sys.path.insert(0,sys.argv[1])\nimport ci_resources as ci\n'
                          'with ci.acquire(pathlib.Path.cwd(),"codeql","codeql"):\n'
                          ' pathlib.Path("ready").touch()\n time.sleep(20)\n')
        with subprocess.Popen([sys.executable, worker, SCRIPTS], cwd=self.root) as proc:
            try:
                deadline = time.monotonic() + 5
                while not (self.root / 'ready').exists() and time.monotonic() < deadline:
                    time.sleep(.02)
                self.assertTrue((self.root / 'ready').exists())
                with self.assertRaises(TimeoutError):
                    resources.acquire(self.root, 'codeql', 'busy', timeout=0)
            finally:
                proc.terminate()
                proc.wait(timeout=5)
        with resources.acquire(self.root, 'codeql', 'retry', timeout=0):
            pass
        with self.assertRaises(FileNotFoundError):
            matrix['run_matrix'](1, [('missing', 'x')], dict(os.environ),
                                 [str(self.root / 'missing-worker')], budget=self.root)
        with ExitStack() as held:
            for i in range(4):
                held.enter_context(resources.acquire(self.root, 'stack', 'retry', timeout=0))

    def test_pressure_uses_only_some_and_omits_unavailable_counters(self):
        probe = runpy.run_path(str(SCRIPTS / 'ci-timing.py'))
        with patch('builtins.open', side_effect=[io.StringIO('some total=0\nfull total=5\n'),
                                                OSError(), io.StringIO('malformed\n')]):
            self.assertEqual(probe['pressure'](), {'cpu': 0})

    def test_evidence_is_private_and_never_overwrites_a_collision(self):
        with patch.object(os, 'urandom', return_value=bytes(16)):
            resources.record('timings', {'step': 'first'})
            with self.assertRaises(FileExistsError):
                resources.record('timings', {'step': 'second'})
        entry, = (self.root / 'timings').glob('*.json')
        self.assertEqual(entry.stat().st_mode & 0o077, 0)
        self.assertEqual(self.records('timings'), [{'step': 'first'}])

    def test_timing_counts_real_children_not_arguments(self):
        result = subprocess.run(['bash', 'scripts/ci-timing.sh', 'probe', sys.executable, '-c',
                                 'data=bytearray(32*1024**2); print(sum(range(1000000))); exit(23)',
                                 'private-marker'], cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(result.returncode, 23)
        self.assertEqual(result.stdout.strip(), str(sum(range(1000000))))
        timing, = self.records('timings')
        self.assertEqual(timing['exit_code'], 23)
        self.assertGreater(timing['child_user_seconds'] + timing['child_system_seconds'], 0)
        if sys.platform.startswith('linux'):
            self.assertGreater(timing['largest_child_rss_kib'], 32000)
        self.assertNotIn('private-marker', json.dumps(timing) + result.stderr)
        self.assertTrue(all(v >= 0 for v in timing['host_psi_some_seconds'].values()))

    def test_nested_failure_has_one_record_per_step(self):
        result = subprocess.run(['bash', '-c',
                                 'set -e; source scripts/ci-timing.sh; gate() { timed inner false; }; timed outer gate'],
                                cwd=ROOT, capture_output=True)
        self.assertEqual(result.returncode, 1)
        self.assertEqual(sorted((r['step'], r['exit_code']) for r in self.records('timings')),
                         [('inner', 1), ('outer', 1)])

    def test_legacy_docker_cache(self):
        log = 'Step 1/3 : FROM base\nStep 2/3 : RUN true\n ---> Using cache\nStep 3/3 : COPY a b\n ---> deadbeef1234\n'
        subprocess.run([sys.executable, 'scripts/ci-timing.py', 'build-cache', 'build'],
                       cwd=ROOT, input=log, capture_output=True, text=True, check=True)
        self.assertEqual(self.records('build_cache'), [{'step': 'build', 'hits': 1, 'executed': 1, 'vertices': 2}])

    def test_build_cache_reports_only_recognized_layer_outcomes(self):
        log = '#1 [internal] load metadata\n#1 DONE\n#2 [1/2] RUN private-marker\n#2 CACHED\n#3 [2/2] COPY a b\n#3 DONE 0.1s\n'
        result = subprocess.run([sys.executable, 'scripts/ci-timing.py', 'build-cache', 'build'],
                                cwd=ROOT, input=log, capture_output=True, text=True, check=True)
        self.assertEqual(result.stdout, log)
        self.assertEqual(self.records('build_cache'), [{'step': 'build', 'hits': 1, 'executed': 1, 'vertices': 2}])

    def test_unavailable_container_counter_is_not_zero_or_foreign_usage(self):
        probe = runpy.run_path(str(SCRIPTS / 'ci-containers.py'))
        identifier = 'a' * 64
        with patch.object(subprocess, 'check_output', side_effect=[identifier, identifier + ' 1 glpi']):
            probe['snapshot']('smoke', 'local', 'project')
        self.assertEqual(self.records('containers'), [
            {'step': 'smoke', 'running_count': 1, 'services': {'glpi': None}}])
