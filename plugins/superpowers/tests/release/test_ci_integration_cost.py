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
    def test_file_schedule_balances_e2e_and_queued_stacks(self):
        plan = runpy.run_path(str(ROOT / 'scripts/release/integration-matrix.py'))['plan_files']
        # Observed (case count, whole-file JUnit seconds), independent of planner hints.
        sample = {
            'compose-accessibility': (4, 26), 'compose-dock': (21, 179),
            'compose-preload': (12, 96), 'compose-toolbar-layout': (3, 20),
            'compose': (20, 229), 'exclusive-creation': (7, 121),
            'private-notifications': (1, 2), 'ticket-status-permissions': (12, 108),
            'ticket-status': (14, 94), 'timeline-button-height': (3, 7),
            'unified': (13, 129),
        }
        files = {name + '.spec.js': values for name, values in sample.items()}
        cases = {(file, i): [file, str(i)] for file, (count, _) in files.items() for i in range(count)}
        for shards in (1, 2, 4):
            with self.subTest(shards=shards):
                groups = plan(cases, shards, shards)
                self.assertEqual(groups, plan(dict(reversed(cases.items())), shards, shards))
                self.assertEqual(len(groups), shards)
                self.assertTrue(all(groups))
                self.assertCountEqual([file for group in groups for file in group], files.keys())
                # Each follow-up starts in the first free slot, not a fixed shard.
                loads = [sum(files[file][1] for file in group) for group in groups]
                for seconds in (220, 75):
                    loads[loads.index(min(loads))] += seconds
                self.assertLessEqual(max(loads), sum(loads) / shards + 10)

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

    def test_cli_bytecode_is_opt_in_for_matrix_builds_only(self):
        dockerfile = (ROOT / 'docker/glpi/Dockerfile').read_text()
        base, stages = dockerfile.split('FROM glpi AS cli-seed')
        seed, runtime = stages.split('FROM glpi AS runtime')
        common, matrix = runtime.split('FROM runtime AS matrix')
        self.assertNotIn('COPY ', base + seed)
        self.assertNotIn('opcache.', base + common)
        self.assertIn('COPY --from=cli-seed /opt/cli-cache /opt/cli-cache', matrix)
        self.assertIn('opcache.file_cache_read_only=1', matrix)
        self.assertIn('$PHP_INI_DIR/php-cli.ini', matrix)
        self.assertTrue(matrix.rstrip().endswith('FROM runtime AS standalone'))
        self.assertIn('--target matrix', (ROOT / 'scripts/release/glpi-image.sh').read_text())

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

    def test_browser_install_matches_headless_workers_and_preserves_override(self):
        ci = (ROOT / 'scripts/ci').read_text()
        prepare = ci[ci.index('prepare_browser()'):ci.index('gate_integration()')]
        script = prepare + '''
timed() { echo "$@"; return "$STATUS"; }
prepare_browser
test "$RELEASE_DEPS_READY" = 1
'''
        for chromium, status in [('', 0), ('/custom/chrome', 0), ('', 23)]:
            with self.subTest(chromium=chromium, status=status):
                result = subprocess.run(['bash', '-eu', '-c', script], cwd=ROOT, timeout=5,
                                        env={'CHROMIUM': chromium, 'STATUS': str(status)},
                                        capture_output=True, text=True)
                self.assertEqual(result.returncode, status, result.stderr)
                args = 'chromium' if chromium else '--only-shell chromium'
                self.assertEqual(result.stdout.strip(), 'browser-install node_modules/.bin/playwright install ' + args)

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
