"""Offline regression tests for early gates and the matrix image contract."""
import os
from pathlib import Path
import runpy
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[4]
image_key = runpy.run_path(str(ROOT / 'scripts/release/glpi-image.py'))['key']


class IntegrationCostTest(unittest.TestCase):
    def test_build_key_includes_context_base_and_both_arguments(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            dockerfile = folder / 'Dockerfile'
            dockerfile.write_text('FROM base@sha256:' + 'a' * 64)
            script = folder / 'setup.sh'
            script.write_text('setup')
            args = ('12.0.3', 'b' * 64, folder)
            key = image_key(*args)
            self.assertEqual(key, image_key(*args))
            self.assertNotEqual(key, image_key('12.0.4', args[1], folder))
            self.assertNotEqual(key, image_key(args[0], 'c' * 64, folder))
            script.write_text('other')
            self.assertNotEqual(key, image_key(*args))
            script.write_text('setup')
            dockerfile.write_text('FROM base@sha256:' + 'd' * 64)
            self.assertNotEqual(key, image_key(*args))
            with self.assertRaises(ValueError):
                image_key(args[0], 'unverified', folder)

    def test_fast_start_requires_both_compose_and_engine_support(self):
        script = '''
source scripts/release/glpi-image.sh
engine() {
  if [[ $1 == compose ]]; then echo "$CLIENT"; else echo "$SERVER"; fi
}
stack_docker=(engine)
fast_healthchecks
'''
        for client, server, expected in [('v2.25.0', '25.0', 0), ('2.24.9', '26.0', 1),
                                         ('2.25.0', '24.0', 1), ('unknown', '26.0', 1)]:
            with self.subTest(client=client, server=server):
                result = subprocess.run(['bash', '-eu', '-c', script], cwd=ROOT,
                                        env={'CLIENT': client, 'SERVER': server}, timeout=5)
                self.assertEqual(result.returncode, expected)

    def test_rejects_mismatched_label_and_running_image(self):
        script = '''
source scripts/toolchain.env
source scripts/release/stack-exec.sh
RELEASE_GLPI_VERSION=$GLPI_PRIMARY
RELEASE_GLPI_SHA256=$GLPI_PRIMARY_SHA256
image_id=sha256:$(printf '%064d' 1)
engine() {
  if [[ $1 == image ]]; then echo "$image_id wrong"; else echo wrong; fi
}
stack_docker=(engine)
lookup() { printf '%064d' 2; }
if use_glpi_image /dev/null; then exit 31; fi
if stack_bind lookup glpi; then exit 32; fi
'''
        result = subprocess.run(['bash', '-euo', 'pipefail', '-c', script],
                                cwd=ROOT, capture_output=True, timeout=10)
        self.assertEqual(result.returncode, 0)
        self.assertIn(b'GLPI build inputs changed', result.stderr)

    def test_phpstan_failure_stops_before_browser_and_parallel_work(self):
        ci = (ROOT / 'scripts/ci').read_text()
        # Exercise the actual dispatch and EXIT timers, without contacting any daemon.
        script = 'source scripts/ci-timing.sh\n' + ci[ci.index('gate_phpstan()'):ci.index('run_phpstan()')]
        script += '''
preflight() { :; }
gate_deps() { echo dependencies; }
run_phpstan() { echo '{}'; return 24; }
prepare_browser() { exit 51; }
gate_security() { exit 52; }
'''
        script += ci[ci.index('mode=${1:-all}'):]
        for mode in ('all', 'quick', 'security'):
            with self.subTest(mode=mode), tempfile.TemporaryDirectory() as tmp:
                result = subprocess.run(['bash', '-euo', 'pipefail', '-c', script, 'test', mode],
                                        cwd=ROOT, capture_output=True, timeout=10,
                                        env=dict(os.environ, SUPERPOWERS_EVIDENCE_DIR=tmp))
                self.assertEqual(result.returncode, 24, result.stderr)
                self.assertEqual((Path(tmp) / 'phpstan.json').read_text(), '{}\n')
                self.assertEqual(result.stderr.count(b'TIMING phpstan:'), 1)
                self.assertEqual(result.stdout.count(b'dependencies'), int(mode != 'security'))
