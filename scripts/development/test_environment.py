"""Exercise the local control plane without a Docker daemon or personal data."""

import contextlib
import io
import json
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from unittest.mock import patch

import environment as dev


class EnvironmentTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.base = Path(temp.name)
        self.state = self.base / "instances"
        self.snaps = self.base / "snapshots"
        self.state.mkdir()
        self.snaps.mkdir()
        self.current = self.base / "current"
        config = patch.multiple(
            dev,
            create=True,
            STATE=self.state,
            SNAPS=self.snaps,
            ACTIVE=self.current,
            IMAGE="test",
        )
        config.start()
        self.addCleanup(config.stop)
        self.stack = {
            "key": "worktree",
            "root": str(dev.ROOT),
            "id": "gsp-" + "a" * 16,
            "owner": "private",
            "phase": "ready",
            "ports": [8100, 8200],
            "version": "3.0.0",
            "snapshot": "seed",
        }
        dev.folder(self.stack).mkdir()
        self.model = dev.folder(self.stack) / "compose.json"
        dev.write(self.model, {"name": self.stack["id"]})
        self.stack["config"] = dev.digest(self.model)
        dev.save(self.stack)

    def test_independent_starts_overlap_but_keep_maintenance_exclusive(self):
        barrier = threading.Barrier(2, timeout=4)

        def start(args, key):
            barrier.wait()
            for name in ("lock", key + ".lock"):
                with (
                    self.assertRaises(BlockingIOError),
                    dev.locked(name, dev.fcntl.LOCK_EX | dev.fcntl.LOCK_NB),
                ):
                    self.fail("lock not held")
            barrier.wait()
            return key

        with (
            patch.object(dev, "configure"),
            patch.object(dev, "identity", side_effect=["wt-a", "wt-b"]),
            patch.object(dev, "dispatch", side_effect=start),
            ThreadPoolExecutor(max_workers=2) as pool,
        ):
            self.assertEqual(
                set(pool.map(dev.main, [["worktree", "start"]] * 2)), {"wt-a", "wt-b"}
            )

    def test_overview_checks_overlap_and_preserve_order(self):
        stacks = [self.stack, self.stack | {"id": "gsp-" + "b" * 16}]
        barrier = threading.Barrier(2, timeout=2)
        with (
            patch.object(dev, "records", return_value=stacks),
            patch.object(dev, "verify", side_effect=lambda e: barrier.wait()),
            patch.object(dev, "orphan", return_value=True),
            patch.object(dev, "run", return_value=""),
            contextlib.redirect_stdout(io.StringIO()) as output,
        ):
            dev.system("overview", dev.ROOT)
            lines = output.getvalue().splitlines()
            for line, stack in zip(lines[:2], stacks, strict=True):
                self.assertIn(stack["id"], line)

    def test_overview_propagates_ownership_errors_before_compose(self):
        with (
            patch.object(dev, "verify", side_effect=RuntimeError("foreign")),
            patch.object(dev, "compose") as compose,
            self.assertRaisesRegex(RuntimeError, "foreign"),
        ):
            dev.system("overview", dev.ROOT)
        compose.assert_not_called()

    def test_settle_does_not_create_or_remove_stacks(self):
        with (
            patch.object(dev, "configure"),
            patch.object(dev, "identity", side_effect=["wt-absent", "worktree"]),
            patch.object(dev, "run", return_value="name=rootless") as run,
            patch.object(dev, "verify"),
            patch.object(dev, "compose") as compose,
            contextlib.redirect_stdout(io.StringIO()),
        ):
            dev.main(["worktree", "settle"])
            run.assert_not_called()
            dev.main(["worktree", "settle"])
            compose.assert_called_once_with(self.stack, "stop")
            self.assertEqual(dev.records(), [self.stack])

    def test_old_urls_and_new_labels(self):
        self.assertIn(self.stack["id"] + ".localhost", dev.urls(self.stack)[0])
        with patch.object(dev, "git", return_value="Feature/Example_2" * 8):
            self.assertTrue(dev.label("wt-test", dev.ROOT).startswith("dev-Feature/"))
            self.assertEqual(dev.label("golden", dev.ROOT), "golden")
        with self.assertRaisesRegex(RuntimeError, "hostname"):
            dev.urls(self.stack | {"host": "outside.invalid/"})

    def test_start_repairs_legacy_base_url_without_rewriting_title(self):
        stack = self.stack | {"host": "dev-example-aaaaaaaaaaaaaaaa"}
        legacy = "url_base\t" + dev.urls(self.stack)[0]
        title = "app_name\t[dev-example · aaaaaa] GLPI"
        with (
            patch.object(dev, "git", return_value="example"),
            patch.object(dev, "sql", return_value=legacy + "\n" + title),
            patch.object(dev, "php") as php,
        ):
            dev.sync_identity(stack)
            php.assert_called_once_with(
                stack,
                "bin/console",
                "config:set",
                "url_base",
                dev.urls(stack)[0],
                "-c",
                "core",
                "--no-interaction",
            )

    def test_fast_start_only_on_supported_docker(self):
        for engine, compose, enabled in (
            ("26.0.0", "2.25.0", True),
            ("24.0.0", "2.25.0", False),
            ("26.0.0", "v2.19.0", False),
            ("26.0.0", "unknown", False),
        ):
            with self.subTest(engine=engine, compose=compose), patch.object(
                dev, "run", side_effect=[compose, engine]
            ):
                self.assertEqual(dev.fast_start_supported(), enabled)

    def test_isolated_compose_projects(self):
        model = {
            "services": {
                "glpi": {
                    "build": ".",
                    "volumes": ["./plugin:/plugin:ro"],
                    "healthcheck": {"interval": "10s", "start_period": "60s"},
                },
                "db": {"healthcheck": {"interval": "5s"}},
                "mailpit": {},
                "test": {},
            },
            "volumes": {},
        }
        with (
            patch.object(
                dev, "load_model", side_effect=lambda: json.loads(json.dumps(model))
            ),
            patch.object(dev, "run", return_value=""),
            patch.object(dev, "fast_start_supported", return_value=True),
        ):
            with patch.object(dev, "git", return_value="Feat/A_b" * 20):
                a = dev.allocate("one", self.base / "one")
            self.assertRegex(a["host"], "^dev-feat-a-b[a-z0-9-]+$")
            self.assertLessEqual(len(a["host"]), 63)
            b = dev.allocate("two", self.base / "two")
        self.assertNotEqual(a["id"], b["id"])
        self.assertTrue(set(a["ports"]).isdisjoint(b["ports"]))
        self.assertNotEqual(dev.urls(a)[0].split(":")[1], dev.urls(b)[0].split(":")[1])
        for stack in (a, b):
            saved = dev.read(dev.folder(stack) / "compose.json")
            self.assertEqual(set(saved["volumes"]), set(dev.VOLUMES))
            self.assertEqual(saved["name"], stack["id"])
            for name in ("glpi", "db"):
                health = saved["services"][name]["healthcheck"]
                self.assertEqual(health["start_interval"], "1s")
                self.assertEqual(
                    health["interval"], model["services"][name]["healthcheck"]["interval"]
                )
            self.assertEqual(
                saved["services"]["glpi"]["healthcheck"]["start_period"], "60s"
            )
            self.assertEqual(
                saved["services"]["glpi"]["volumes"],
                [stack["root"] + "/plugin:/plugin:ro"],
            )
            for service in ("glpi", "mailpit"):
                self.assertTrue(
                    saved["services"][service]["ports"][0].startswith("127.0.0.1:")
                )
                self.assertEqual(
                    saved["services"][service]["labels"]["local.glpi.owner"],
                    stack["owner"],
                )

    def test_foreign_volume_blocks_removal_even_without_project_label(self):
        with (
            patch.object(
                dev, "run", side_effect=["", "", self.stack["id"] + "_db_data"]
            ),
            patch.object(dev, "compose") as compose,
        ):
            with self.assertRaisesRegex(RuntimeError, "Foreign"):
                dev.destroy(self.stack)
            compose.assert_not_called()
        self.assertTrue(self.model.exists())

    def test_foreign_container_blocks_removal(self):
        with (
            patch.object(dev, "run", side_effect=["container-id", "other-owner"]),
            patch.object(dev, "compose") as compose,
        ):
            with self.assertRaisesRegex(RuntimeError, "owner"):
                dev.destroy(self.stack)
            compose.assert_not_called()

    def test_changed_compose_or_project_id_is_rejected(self):
        self.model.write_text("{}")
        with self.assertRaises(RuntimeError):
            dev.verify(self.stack)
        with self.assertRaises(RuntimeError):
            dev.folder({"id": "../production"})

    def test_snapshot_is_local_and_checked(self):
        path = self.snaps / "v1"
        path.mkdir()
        for name in ["catalog.json", "database.sql", "data.tar.gz"]:
            (path / name).write_text("fixture")
        dev.write(
            path / "manifest.json",
            {"hashes": {p.name: dev.digest(p) for p in path.iterdir()}},
        )
        dev.write(self.current, path.name)
        self.assertEqual(dev.current(), path)
        (path / "database.sql").write_text("changed")
        with self.assertRaisesRegex(RuntimeError, "checksum"):
            dev.current()
        with self.assertRaisesRegex(RuntimeError, "snapshot ID"):
            dev.snapshot("../v1")

    def test_failed_probe_does_not_promote_snapshot(self):
        dev.write(self.current, "v1")
        stack = self.stack | {"schema": "same"}
        (dev.folder(stack) / "catalog.json").write_text("{}")
        with (
            patch.multiple(
                dev,
                health=lambda e: None,
                metadata=lambda root: {"schema": "same"},
                compose=lambda *a: None,
                dump=lambda *a: None,
                counts=lambda e: {},
                checkfiles=lambda e: "hash",
                git=lambda *a: "rev",
            ),
            patch.object(dev, "up") as up,
            patch.object(dev, "create", side_effect=RuntimeError("probe")),
        ):
            with self.assertRaisesRegex(RuntimeError, "probe"):
                dev.publish(stack)
            up.assert_called_once_with(stack, "glpi")
        self.assertEqual(dev.read(self.current), "v1")
        self.assertEqual(list(self.snaps.iterdir()), [])

    def test_failed_reset_keeps_current_data(self):
        with (
            patch.multiple(
                dev,
                configure=lambda: None,
                run=lambda *a, **kw: "name=rootless",
                identity=lambda root: "worktree",
                verify=lambda e: None,
            ),
            patch("builtins.input", return_value="delete"),
            patch.object(dev, "destroy") as destroy,
            patch.object(dev, "create", side_effect=RuntimeError("import")),
            contextlib.redirect_stdout(io.StringIO()),
        ):
            with self.assertRaisesRegex(RuntimeError, "import"):
                dev.main(["worktree", "reset"])
            destroy.assert_not_called()
        self.assertEqual(dev.records(), [self.stack])

    def test_reject_downgrade_and_changed_migration(self):
        meta = {"runtime": "test", "version": "100.0.0", "migrations": {}}
        with self.assertRaisesRegex(RuntimeError, "downgrade"):
            dev.compatible(dev.ROOT, meta)
        meta.update(version="1.0.0", migrations={"update-2.3.0.sql": "changed"})
        with self.assertRaisesRegex(RuntimeError, "migration"):
            dev.compatible(dev.ROOT, meta)

    def test_no_implicit_confirmation(self):
        with (
            patch("builtins.input", return_value=""),
            contextlib.redirect_stdout(io.StringIO()),
            self.assertRaises(RuntimeError),
        ):
            dev.confirm(self.stack)
