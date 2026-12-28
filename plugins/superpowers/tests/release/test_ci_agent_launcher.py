"""Exercise the scheduling boundary without starting CI recursively."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[4]


class AgentLauncher(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.env = dict(PATH=os.environ['PATH'], HOME=temp.name, SUPERPOWERS_CI_TRIGGER='agent')
        subprocess.run(['git', 'init', '-q'], cwd=self.root, env=self.env, check=True)
        self.entry = self.root / 'scripts/ci'
        self.entry.parent.mkdir()
        prefix, sep, _ = (ROOT / 'scripts/ci').read_text().partition('context=${SUPERPOWERS_DOCKER_CONTEXT')
        self.assertTrue(sep)
        self.entry.write_text(prefix + 'printf "%s\\n" "$@"; exit 42\n')
        self.entry.chmod(0o700)
        self.launcher = self.root / 'local launcher'
        self.launcher.write_text('#!/bin/sh\necho scheduled >&2\nexec "$@"\n')
        self.launcher.chmod(0o700)

    def configure(self):
        subprocess.run(['git', 'config', '--local', 'superpowers.agentLauncher', self.launcher],
                       cwd=self.root, env=self.env, check=True)

    def invoke(self, *args, **env):
        return subprocess.run([self.entry, *args], cwd=self.root, env=self.env | env,
                              capture_output=True, timeout=5, text=True)

    def test_once_and_preserve_arguments(self):
        self.assertEqual(self.invoke('all').stderr, '')
        self.configure()
        for args in ((), ('all', '--print-run'), ('quick',), ('matrix',), ('integration',), ('security',)):
            result = self.invoke(*args)
            self.assertEqual(result.returncode, 42, result.stderr)
            self.assertEqual(result.stderr, 'scheduled\n')
            self.assertEqual(result.stdout.strip().splitlines(), list(args))

    def test_excluded_runs(self):
        self.configure()
        for key in ('SUPERPOWERS_GATE_JOBS', 'SUPERPOWERS_INTEGRATION_JOBS',
                    'SUPERPOWERS_INTEGRATION_SHARDS', 'SUPERPOWERS_EVIDENCE_DIR',
                    'CHROMIUM', 'PERFORMANCE_CANDIDATE_SCRIPT'):
            self.assertEqual(self.invoke('all', **{key: '1'}).stderr, '')
        for trigger in ('pre-push', 'publisher', 'direct', 'check-local'):
            self.assertEqual(self.invoke('all', SUPERPOWERS_CI_TRIGGER=trigger).stderr, '')
        for mode in ('_worker', 'package', 'deps', 'help'):
            self.assertEqual(self.invoke(mode).stderr, '')

    def test_refusal_is_final(self):
        self.configure()
        self.launcher.write_text('#!/bin/sh\nexit 75\n')
        self.assertEqual(self.invoke('integration').returncode, 75)
        self.launcher.unlink()
        self.assertEqual(self.invoke('integration').returncode, 1)
