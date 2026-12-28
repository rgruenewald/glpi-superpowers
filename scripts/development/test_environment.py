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

    def test_settle_respects_each_user_and_replacement(self):
        args = ["--expect-id", self.stack["id"]]
        with (
            patch.object(dev, "configure"),
            patch.object(dev, "identity", return_value="worktree"),
            patch.object(dev, "run", return_value="name=rootless"),
            patch.object(dev, "verify"),
            patch.object(dev, "compose") as compose,
            contextlib.redirect_stdout(io.StringIO()),
        ):
            for user in ("agent", "manual", "agent"):
                dev.main(["worktree", "hold", *args, "--holder", user])
            dev.main(["worktree", "release", *args, "--holder", "agent"])
            dev.main(["worktree", "settle"])
            dev.main(["worktree", "settle", *args])
            with self.assertRaisesRegex(RuntimeError, "Unknown settle holder"):
                dev.main(["worktree", "release", *args, "--holder", "other"])
            self.assertEqual(dev.records()[0]["settle_holds"], ["manual"])
            dev.main(["worktree", "release", *args, "--holder", "manual"])
            with self.assertRaisesRegex(RuntimeError, "stack changed"):
                dev.main(["worktree", "settle", "--expect-id", "gsp-" + "b" * 16])
            compose.assert_not_called()
            dev.main(["worktree", "settle", *args])
            compose.assert_called_once_with(dev.records()[0], "stop")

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

    def test_doctor_validates_one_snapshot_for_compatibility_and_counts(self):
        path = self.snaps / "v1"
        path.mkdir()
        for name in ("catalog.json", "database.sql", "data.tar.gz"):
            (path / name).write_text("fixture")
        manifest = {"hashes": {p.name: dev.digest(p) for p in path.iterdir()}, "counts": {"users": 9}}
        dev.write(path / "manifest.json", manifest)
        dev.write(self.current, path.name)
        with (
            patch.object(dev.shutil, "which", return_value="available"),
            patch.object(dev, "run"), patch.object(dev, "load_model"),
            patch.object(dev, "identity"), patch.object(dev, "version"),
            patch.object(dev, "verified_records", return_value=[]),
            patch.object(dev, "digest", wraps=dev.digest) as digest,
            patch.object(dev, "compatible") as compatible,
            contextlib.redirect_stdout(io.StringIO()) as output,
        ):
            dev.system("doctor", dev.ROOT)
            compatible.assert_called_once_with(dev.ROOT, manifest)
            self.assertIn("Default: v1 {'users': 9}", output.getvalue())
            self.assertEqual(digest.call_count, 3)
            (path / "database.sql").write_text("corrupt")
            with self.assertRaisesRegex(RuntimeError, "checksum"):
                dev.system("doctor", dev.ROOT)
            self.current.unlink()
            dev.system("doctor", dev.ROOT)
            compatible.assert_called_once()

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

    def test_cache_identity_and_corruption(self):
        snap = self.snaps / "v1"
        snap.mkdir()
        manifest = snap / "manifest.json"
        dev.write(manifest, {"version": "1"})
        db = {"image": "mariadb@sha256:" + "a" * 64}
        dev.write(self.model, {"services": {"db": db}})
        key = dev.cache_key(self.stack, snap)
        self.assertTrue(key)
        pending = dev.folder(self.stack) / "pending.tar.gz"
        pending.write_bytes(b"first")
        dev.publish_cache(pending, key)
        with dev.cached_database(key) as f:
            pending.write_bytes(b"second")
            dev.publish_cache(pending, key)
            self.assertEqual(f.read(), b"first")
        dev.write(manifest, {"version": "2"})
        self.assertNotEqual(dev.cache_key(self.stack, snap), key)
        dev.write(manifest, {"version": "1"})
        db["image"] = "mariadb@sha256:" + "b" * 64
        dev.write(self.model, {"services": {"db": db}})
        with dev.cached_database(dev.cache_key(self.stack, snap)) as f:
            self.assertIsNone(f)
        (self.state / "database.tar.gz").write_bytes(b"broken")
        with dev.cached_database(key) as f:
            self.assertIsNone(f)
        (self.state / "database.json").write_text("{")
        with dev.cached_database(key) as f:
            self.assertIsNone(f)

    def test_failed_cache_restore_retries_sql_on_fresh_volumes(self):
        second = self.stack | {"id": "gsp-" + "b" * 16}
        dev.folder(second).mkdir()
        with (
            patch.object(dev, "ensure_image"),
            patch.object(dev, "allocate", side_effect=[self.stack, second]),
            patch.object(dev, "cache_key", return_value="key"),
            patch.object(
                dev, "cached_database",
                return_value=contextlib.nullcontext(io.BytesIO(b"archive")),
            ),
            patch.object(dev, "boot") as boot,
            patch.object(dev, "validate", side_effect=[RuntimeError("mismatch"), None]),
            patch.object(dev, "destroy") as destroy,
            contextlib.redirect_stderr(io.StringIO()),
        ):
            self.assertEqual(dev.create("wt-one", dev.ROOT, self.snaps), second)
            destroy.assert_called_once_with(self.stack)
            self.assertEqual(boot.call_count, 2)
            self.assertIsNone(boot.call_args.kwargs["archive"])

    def test_unclean_shutdown_never_archives_database(self):
        pending = self.base / "pending.tar.gz"
        with (
            patch.object(dev, "compose", return_value="container"),
            patch.object(dev, "run", return_value="137"),
            patch.object(dev, "database_tar") as tar,
            patch.object(dev, "up") as up,
            contextlib.redirect_stderr(io.StringIO()),
        ):
            dev.capture_database(self.stack, pending)
            tar.assert_not_called()
            self.assertFalse(pending.exists())
            up.assert_called_once_with(self.stack, "db")

    def test_probe_and_template_always_use_sql(self):
        with (
            patch.object(dev, "ensure_image"),
            patch.object(dev, "allocate", return_value=self.stack),
            patch.object(dev, "cache_key") as cache_key,
            patch.object(dev, "boot") as boot,
            patch.object(dev, "validate") as validate,
        ):
            for key in ("probe", "golden"):
                boot.reset_mock()
                validate.reset_mock()
                dev.create(key, dev.ROOT, self.snaps)
                boot.assert_called_once_with(self.stack, self.snaps, archive=None, pending=None)
                validate.assert_called_once_with(self.stack, self.snaps)
            cache_key.assert_not_called()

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

    def test_interrupted_replacement_retries_retirement_without_removal(self):
        save = dev.save

        def fail_retirement(stack):
            if stack["phase"] == "retired":
                raise OSError("interrupted")
            save(stack)

        for section, action, key in (
            ("worktree", "reset", "worktree"),
            ("snapshot", "restore", "golden"),
        ):
            with self.subTest(section=section):
                old = dict(self.stack, key=key)
                if key == "golden":
                    old["id"] = "gsp-" + "f" * 16
                    dev.folder(old).mkdir()
                    path = dev.folder(old) / "compose.json"
                    dev.write(path, {"name": old["id"]})
                    old["config"] = dev.digest(path)
                save(old)
                fresh = dict(
                    old, id="gsp-" + ("b" if key == "golden" else "c") * 16,
                    phase="building", owner="new",
                )
                dev.folder(fresh).mkdir()
                path = dev.folder(fresh) / "compose.json"
                dev.write(path, {"name": fresh["id"]})
                fresh["config"] = dev.digest(path)
                save(fresh)
                status = ["fixtures" if key == "golden" else section, "status"]
                with (
                    patch.multiple(
                        dev,
                        configure=lambda: None,
                        identity=lambda root: key,
                        current=lambda: self.snaps,
                        run=lambda *a, **kw: "name=rootless" if "info" in a else "",
                    ),
                    patch("builtins.input", return_value="delete"),
                    patch.object(dev, "destroy") as destroy,
                    patch.object(dev, "create", return_value=fresh) as create,
                    patch.object(dev, "info") as info,
                    contextlib.redirect_stdout(io.StringIO()),
                ):
                    with patch.object(dev, "save", side_effect=fail_retirement):
                        for command in ([section, action], status):
                            with self.assertRaisesRegex(OSError, "interrupted"):
                                dev.main(command)
                    dev.write(path, {"name": "foreign"})
                    with self.assertRaisesRegex(RuntimeError, "Invalid Compose association"):
                        dev.main(status)
                    self.assertIn(old, dev.records())
                    dev.write(path, {"name": fresh["id"]})
                    dev.main(status)
                    dev.main(status)
                    create.assert_called_once()
                    destroy.assert_not_called()
                    self.assertEqual([call.args[0] for call in info.call_args_list], [fresh, fresh])
                    self.assertIn(dict(old, phase="retired"), dev.records())

    def test_unrelated_ready_stacks_remain_ambiguous(self):
        other = dict(self.stack, id="gsp-" + "b" * 16)
        dev.folder(other).mkdir()
        for marker in ({}, {"replaces": {"id": self.stack["id"], "owner": "foreign"}}):
            dev.save(dict(other, **marker))
            with (
                patch.object(dev, "run", return_value="name=rootless"),
                patch.object(dev, "save") as save,
                self.assertRaisesRegex(RuntimeError, "Ambiguous mapping"),
            ):
                dev.dispatch(dev.parse(["worktree", "status"]), "worktree")
            save.assert_not_called()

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
