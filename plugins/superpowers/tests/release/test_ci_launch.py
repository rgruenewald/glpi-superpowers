"""Interrupt a real child after spawn but before Popen returns to its scheduler."""
import os
from pathlib import Path
import runpy
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[4] / 'scripts'


class LaunchTest(unittest.TestCase):
    def test_interrupt_during_launch_reaps_child_before_return(self):
        for scheduler in ('release/integration-matrix.py', 'ci-parallel.py'):
            for sig in (signal.SIGTERM, signal.SIGINT):
                with self.subTest(scheduler=scheduler, sig=sig), tempfile.TemporaryDirectory() as tmp:
                    self.exercise(Path(tmp), scheduler, sig)

    def exercise(self, root, scheduler, sig):
        module = runpy.run_path(str(SCRIPTS / scheduler))
        worker = root / 'worker.py'
        worker.write_text('''import signal, time
from pathlib import Path
root = Path(__file__).parent
def stop(*args):
    (root / "stopped").touch()
    raise SystemExit(143)
signal.signal(signal.SIGTERM, stop)
(root / "ready").touch()
time.sleep(10)
''')
        command = [sys.executable, str(worker)]
        env = dict(os.environ, SUPERPOWERS_EVIDENCE_DIR=str(root))
        real_spawn = subprocess.Popen
        children = []
        previous = signal.getsignal(sig)

        def spawn(*args, **kwargs):
            child = real_spawn(*args, **kwargs)
            children.append(child)
            deadline = time.monotonic() + 3
            while not (root / 'ready').exists():
                self.assertLess(time.monotonic(), deadline)
                time.sleep(0.01)
            self.assertIsNot(signal.getsignal(sig), previous)
            signal.raise_signal(sig)
            return child

        try:
            with patch.object(subprocess, 'Popen', spawn):
                if 'run_matrix' in module:
                    with self.assertRaises(KeyboardInterrupt):
                        module['run_matrix'](2, [('a', 'x'), ('b', 'y')], env, command)
                else:
                    with self.assertRaises(SystemExit) as caught:
                        module['run_gates'](3, env, command)
                    self.assertEqual(caught.exception.code, 128 + sig)
            self.assertIs(signal.getsignal(sig), previous)
            self.assertEqual(len(children), 1)
            self.assertEqual(children[0].returncode, 143)
            self.assertTrue((root / 'stopped').exists())
        finally:
            for child in children:
                if child.poll() is None:
                    child.terminate()
                child.wait(timeout=5)
