"""Isolation, failure and cache contracts for local CI reuse."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import chdir
import json
import os
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[4]
cache = runpy.run_path(str(ROOT / 'scripts/ci-phpstan.py'))
CASES = ('board standard-filters notifications knowledge modules quick-settings quick-write '
         'ticket-rules forwarded-requester').split()


class ReuseTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name)

    def shell(self, source, **env):
        return subprocess.run(['bash', '-euo', 'pipefail', '-c', source], cwd=ROOT, timeout=30,
                              env=dict(os.environ, SUPERPOWERS_EVIDENCE_DIR=str(self.path), **env),
                              capture_output=True, text=True)

    def test_matrix_binds_all_consumers_to_the_build_id(self):
        ci = (ROOT / 'scripts/ci').read_text()
        functions = ci[ci.index('composer_cmd() {'):ci.index('build_packages() {')]
        script = functions + '''
source scripts/ci-php.sh
context=isolated
PHP_IMAGE_83=fixture
PHP_MATRIX=(8.3)
timed() { shift; "$@"; }
docker() {
    shift 2
    case $1 in
        build)
            while (( $# )); do
                if [[ $1 == --iidfile ]]; then
                    [[ $BUILD_ID == missing ]] || printf '%s' "$BUILD_ID" > "$2"
                    break
                fi
                shift
            done ;;
        run)
            echo "$*" >> "$SUPERPOWERS_EVIDENCE_DIR/runs"
            printf '%064d\n' 7 ;;
        exec|rm) return 0 ;;
        *) return 57 ;;
    esac
}
gate_php_matrix
'''
        runs = self.path / 'runs'
        for identifier in ('sha256:' + 'a' * 64, 'sha256:' + 'b' * 64, 'bad', 'missing'):
            with self.subTest(identifier=identifier):
                runs.write_text('')
                result = self.shell(script, BUILD_ID=identifier)
                calls = runs.read_text().splitlines()
                if identifier in ('bad', 'missing'):
                    self.assertNotEqual(result.returncode, 0)
                    self.assertEqual(calls, [])
                else:
                    self.assertEqual(result.returncode, 0, result.stderr)
                    self.assertEqual(len(calls), 2)
                    self.assertIn('--read-only', calls[0])
                    self.assertNotIn(':/evidence', calls[0])
                    self.assertIn('vendor/bin/phpunit', calls[1])
                    for call in calls:
                        self.assertIn(identifier, call.split())
                        self.assertNotIn('superpowers/test-php:', call)

    def test_batch_runs_each_case_once_and_cleans_up_on_failure(self):
        script = '''
source scripts/ci-timing.sh
source scripts/ci-php.sh
context=isolated
docker() {
    [[ $1 == --context && $2 == isolated ]] || return 55
    printf '%s %s\n' "$3" "${!#}" >>"$SUPERPOWERS_EVIDENCE_DIR/operations"
    case $3 in
        run) printf '%064d\n' 7 ;;
        exec)
            [[ $4 == *7 ]] || return 56
            if [[ ${!#} == lint ]]; then
                [[ $* == *'sys_temp_dir='* && $* == *'session.save_path='* && $* == *'-l {} +'* ]] || return 58
            fi
            if [[ ${!#} == "$FAIL" ]]; then return 23; fi ;;
        rm) [[ $4 == -f && $5 == *7 && $CLEANUP == ok ]] ;;
        *) return 57 ;;
    esac
}
run_php_unit() {
    echo 'exec unit' >> "$SUPERPOWERS_EVIDENCE_DIR/operations"
    if [[ $FAIL == unit ]]; then return 23; fi
}
run_php_scripts 8.3 fixture-image
'''
        steps = ['lint', 'unit', *CASES]
        for failure, expected, cleanup, code in [
            ('', steps, 'ok', 0), ('lint', steps[:1], 'ok', 23),
            ('unit', steps[:2], 'ok', 23), ('knowledge', steps[:6], 'ok', 23),
            ('', steps, 'failed', 1), ('unit', steps[:2], 'failed', 23),
        ]:
            with self.subTest(failure=failure, cleanup=cleanup):
                result = self.shell(script, FAIL=failure, CLEANUP=cleanup)
                self.assertEqual(result.returncode, code, result.stderr)
                log = self.path / 'operations'
                lines = log.read_text().splitlines()
                self.assertEqual(lines[0].split()[0], 'run')
                self.assertEqual(lines[1:-1], ['exec ' + name for name in expected])
                self.assertEqual(lines[-1], 'rm ' + '7'.zfill(64))
                log.unlink()
                records = list((self.path / 'timings').glob('*.json'))
                self.assertEqual(len(records), len(expected))
                data = [json.loads(p.read_text()) for p in records]
                self.assertEqual({r['step']: r['exit_code'] for r in data},
                                 {'php-8.3-' + name: 23 if name == failure else 0 for name in expected})
                for p in records:
                    p.unlink()

    def test_binding_requires_unique_id_and_never_replays_failed_exec(self):
        script = '''
source scripts/release/stack-exec.sh
lookup() { printf '%s\n' "$IDS"; }
engine() { printf '%s\n' "$@"; cat; return 43; }
stack_docker=(engine)
stack_bind lookup glpi
stack_exec --user www-data -e KEY=value glpi php <<<'payload'
'''
        identifier = 'a' * 64
        for invalid in ('', 'bad', identifier + '\n' + identifier):
            result = self.shell(script, IDS=invalid)
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse(result.stdout)
        result = self.shell(script, IDS=identifier)
        self.assertEqual(result.returncode, 43)
        self.assertEqual(result.stdout.splitlines(), ['exec', '-i', '--user', 'www-data', '-e',
                                                      'KEY=value', identifier, 'php', 'payload'])

    def test_cache_integrity_toolchain_and_failure(self):
        snapshot = self.path / 'snapshot'
        result = self.path / 'resultCache.php'
        key = cache['cache_key']()
        result.write_bytes(b'valid')
        cache['publish'](snapshot, result, key)
        result.unlink()
        self.assertFalse(cache['restore'](snapshot, result, b'x' * 64))
        self.assertTrue(cache['restore'](snapshot, result, key))
        self.assertEqual(result.read_bytes(), b'valid')
        previous = snapshot.read_bytes()
        self.assertEqual(cache['analyse'](self.path, self.path, [sys.executable, '-c', 'exit(23)']), 23)
        self.assertEqual(snapshot.read_bytes(), previous)
        snapshot.write_bytes(previous + b'corrupt')
        result.unlink()
        self.assertFalse(cache['restore'](snapshot, result, key))
        self.assertFalse(result.exists())
        with chdir(self.path):
            for name in cache['INPUTS']:
                Path(name).parent.mkdir(parents=True, exist_ok=True)
                Path(name).write_bytes((ROOT / name).read_bytes())
            self.assertEqual(cache['cache_key'](), key)
            Path('composer.lock').write_bytes(b'changed')
            self.assertNotEqual(cache['cache_key'](), key)

    def test_concurrent_publication_exposes_complete_snapshots_only(self):
        snapshot = self.path / 'snapshot'
        key = cache['cache_key']()
        def write(index):
            result = self.path / str(index)
            result.write_bytes(bytes([index]) * 5000)
            cache['publish'](snapshot, result, key)
            self.assertTrue(cache['restore'](snapshot, result, key))
            data = result.read_bytes()
            self.assertEqual(data, data[:1] * 5000)
        with ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(write, range(16)))
