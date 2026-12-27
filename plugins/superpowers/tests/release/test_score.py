"""Exercise the structural verifier without changing product files or requiring host PHP."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[4]


class ScoreTest(unittest.TestCase):
    def run_score(self, **env):
        with tempfile.TemporaryDirectory() as tmp:
            php = Path(tmp) / 'php'
            php.write_text('''#!/bin/bash
if [[ $1 == -r ]]; then exit "${OLD:-0}"; fi
shift
echo "lint $#" >> "$TRACE"
for file; do [[ $file != "$BROKEN" ]] || exit 1; done
''')
            php.chmod(0o755)
            grep = Path(tmp) / 'grep'
            grep.write_text('''#!/bin/bash
if [[ $2 == 'CommonITILActor::ASSIGN' ]]; then exit "$MATCH"; fi
exec "$REAL_GREP" "$@"
''')
            grep.chmod(0o755)
            trace = Path(tmp) / 'trace'
            result = subprocess.run(['bash', 'scripts/verify/score.sh'], cwd=ROOT, text=True,
                                    capture_output=True, timeout=15,
                                    env={**os.environ, 'ROOT': '.', 'TRACE': str(trace), 'MATCH': '1',
                                         'REAL_GREP': shutil.which('grep'), 'PATH': tmp + ':' + os.environ['PATH'], **env})
            return result, trace.read_text().splitlines()

    def test_batch_and_legacy_lint(self):
        for old, expected in [('0', ['lint 27']), ('1', ['lint 1'] * 27)]:
            result, calls = self.run_score(OLD=old)
            self.assertEqual(result.returncode, 0, result.stdout)
            self.assertEqual(calls, expected)

    def test_syntax_error_reports_file(self):
        for file in ['inc/replypolicy.class.php', 'inc/actionstate.class.php', 'ajax/ticket_details.php']:
            result, calls = self.run_score(BROKEN=file)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('FAIL: php syntax: ' + file, result.stdout)
            self.assertEqual(calls, ['lint 27'] + ['lint 1'] * 27)

    def test_forbidden_match_and_grep_error_fail(self):
        for status in ['0', '2']:
            result, _ = self.run_score(MATCH=status)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('FAIL: 1', result.stdout)
