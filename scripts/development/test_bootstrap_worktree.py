"""Exercise legacy bootstrap with synthetic commands and private state."""

import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path


class BootstrapTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        scripts = self.root / "scripts"
        scripts.mkdir()
        shutil.copy(Path(__file__).resolve().parents[1] / "bootstrap-worktree", scripts)
        self.state = self.root / "superpowers-worktrees" / "sample"
        self.seed = self.state / "test-database.sql"
        for name in ("composer", "npm", "install-hooks", "dev"):
            self.stub(name, "exit 0")
        self.stub("python3", "echo 12345 12346")
        self.stub("docker", """
case "$*" in
    *' ps '*) echo db ;;
    *mariadb-dump*)
        echo "$DUMP" >> exports
        case "$DUMP" in
            partial) echo partial; exit 42 ;;
            empty) exit 0 ;;
            complete) echo complete ;;
        esac ;;
    *'exec mariadb '*) cat >> imports ;;
    *e2e-fixture*) touch fallback ;;
esac
""")

    def stub(self, name, body):
        path = self.root / "scripts" / name
        path.write_text("#!/bin/sh\nset -eu\n" + body + "\n")
        path.chmod(0o700)

    def bootstrap(self, dump):
        return subprocess.run(
            ["bash", "scripts/bootstrap-worktree"], cwd=self.root, timeout=10,
            capture_output=True, text=True,
            env={
                "PATH": f"{self.root}/scripts:/usr/bin:/bin",
                "XDG_STATE_HOME": str(self.root),
                "SUPERPOWERS_PROJECT": "sample",
                "DUMP": dump,
            },
        )

    def assert_aborted(self, result):
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(list(self.state.iterdir()), [])
        self.assertFalse((self.root / "imports").exists())
        self.assertFalse((self.root / "fallback").exists())

    def test_partial_export_is_discarded_and_retried_on_restart(self):
        result = self.bootstrap("partial")
        self.assertEqual(result.returncode, 42, result.stderr)
        self.assert_aborted(result)
        for _ in range(2):
            result = self.bootstrap("complete")
            self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual((self.root / "exports").read_text(), "partial\ncomplete\n")
        self.assertEqual(self.seed.read_text(), "complete\n")
        self.assertEqual(self.seed.stat().st_mode & 0o077, 0)
        self.assertEqual((self.root / "imports").read_text(), "complete\n")
        self.assertTrue((self.state / "seed-imported").exists())

    def test_empty_success_is_not_a_seed(self):
        self.assert_aborted(self.bootstrap("empty"))

    def test_existing_seed_is_imported_without_export(self):
        self.state.mkdir(parents=True)
        self.seed.write_text("existing\n")
        result = self.bootstrap("partial")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertFalse((self.root / "exports").exists())
        self.assertEqual(self.seed.read_text(), "existing\n")
        self.assertEqual((self.root / "imports").read_text(), "existing\n")


if __name__ == "__main__":
    unittest.main()
