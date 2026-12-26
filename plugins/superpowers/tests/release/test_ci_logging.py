import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[4]


class LogTest(unittest.TestCase):
    def test_binary_stream_reaches_both_destinations(self):
        data = bytes(range(256)) * 8193
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp) / 'capture'
            result = subprocess.run([sys.executable, 'scripts/ci-log.py', path], cwd=ROOT,
                                    input=data, capture_output=True, timeout=15, check=True)
            self.assertEqual(result.stdout, data)
            self.assertEqual(path.read_bytes(), data)

    def test_log_failure_blocks_success_and_preserves_gate_failure(self):
        # Exercise the actual CI entrypoint with an isolated evidence directory.
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / 'scripts').mkdir()
            for name in ('ci', 'ci-log.py', 'ci-timing.sh', 'ci-php.sh', 'toolchain.env'):
                (root / 'scripts' / name).symlink_to(ROOT / 'scripts' / name)
            (root / 'scripts/ci-evidence.py').write_text(
                'import sys, pathlib\n'
                'if sys.argv[1] == "start":\n'
                '    (pathlib.Path(sys.argv[2]) / "ci.log").symlink_to("/dev/full")\n'
                'else:\n'
                '    print("recorded", sys.argv[3])\n'
                '    sys.exit(1 if int(sys.argv[3]) else 0)\n')
            # The pinned tools are already active in the parent contract gate.
            (root / 'mise').write_text('#!/bin/sh\ncommand -v python3\n')
            (root / 'mise').chmod(0o700)
            (root / 'scripts/ci-parallel.py').write_text('raise SystemExit(42)\n')
            for mode, code in [('help', 1), ('deps', 42)]:
                result = subprocess.run(['bash', 'scripts/ci', mode, '--print-run'], cwd=root,
                                        env=dict(os.environ, SUPERPOWERS_PINNED_TOOLS='1',
                                                 PATH=str(root) + os.pathsep + os.environ['PATH']),
                                        capture_output=True, timeout=20)
                self.assertEqual(result.returncode, code, result.stderr[-250:])
                self.assertIn(f'recorded {code}'.encode(), result.stderr)
                self.assertEqual(result.stdout, b'')
