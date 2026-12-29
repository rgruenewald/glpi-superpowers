"""Offline contract tests for the release tooling (stdlib only)."""
import hashlib
from functools import cached_property
import importlib.util
import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
import tempfile
import unittest
from contextlib import chdir
from unittest.mock import call, patch

ROOT = Path(__file__).resolve().parents[4]
spec = importlib.util.spec_from_file_location("release", ROOT / "scripts/release/release.py")
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)


class LocalReleasePublisherTest(unittest.TestCase):
    def test_publish_script_exists_and_defaults_to_dry_run(self):
        pub_path = ROOT / "scripts/release/publish.py"
        self.assertTrue(pub_path.is_file())
        self.assertTrue(os.access(pub_path, os.X_OK))

        spec_pub = importlib.util.spec_from_file_location("publish", pub_path)
        if spec_pub is None or spec_pub.loader is None:
            self.fail("Could not load publish.py")
        publish_mod = importlib.util.module_from_spec(spec_pub)
        spec_pub.loader.exec_module(publish_mod)

        notes = publish_mod.extract_notes("2.6.2", ROOT / release.PLUGIN / "CHANGELOG.md")
        self.assertIn("Bug Fixes", notes)

        # Dry run with skip-ci and allow-dirty returns verified assets without publishing
        with tempfile.TemporaryDirectory() as tmp, patch.object(publish_mod, "check_gh_auth", return_value=(False, "offline")):
            res = publish_mod.plan_or_publish(
                root=ROOT,
                out=Path(tmp),
                publish=False,
                skip_ci=True,
                allow_dirty=True,
            )
        self.assertFalse(res["published"])
        version = (ROOT / release.PLUGIN / "VERSION").read_text().strip()
        self.assertEqual(res["version"], version)
        self.assertIn(f"superpowers-{version}.tar.gz", res["assets"])
        self.assertIn("superpowers.xml", res["assets"])
        self.assertIn("SHA256SUMS", res["assets"])

    def test_no_github_actions_workflows_exist(self):
        self.assertFalse((ROOT / ".github/workflows").exists())


class ReleaseTest(unittest.TestCase):
    def test_release_please_updates_canonical_version_file(self):
        config = json.loads((ROOT / "release-please-config.json").read_text())
        self.assertEqual(list(config["packages"]), [release.PLUGIN])
        package = config["packages"][release.PLUGIN]
        self.assertEqual(package["release-type"], "simple")
        self.assertEqual(package["version-file"], "VERSION")
        self.assertTrue((ROOT / release.PLUGIN / package["version-file"]).is_file())
        self.assertEqual(package["component"], "superpowers")
        self.assertFalse(package["include-component-in-tag"])
        self.assertTrue(package["include-v-in-tag"])
        self.assertIn("setup.php", package["extra-files"])
        self.assertIn("x-release-please-version", (ROOT / release.PLUGIN / "setup.php").read_text())

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.out = Path(self.tmp.name) / "out"

    @property
    def plugin(self):
        return self.root / release.PLUGIN

    @cached_property
    def root(self):
        # Pure CLI and compatibility tests never need a package tree.
        root = Path(self.tmp.name) / "source"
        plugin = root / release.PLUGIN
        plugin.mkdir(parents=True)
        for name in release.PACKAGE_PATHS + ("VERSION", "CHANGELOG.md"):
            src = ROOT / release.PLUGIN / name
            if src.is_dir():
                shutil.copytree(src, plugin / name)
            else:
                (plugin / name).parent.mkdir(exist_ok=True)
                shutil.copyfile(src, plugin / name)
        for name in release.SHARED_PATHS + ("composer.json", ".release-please-manifest.json", "release-please-config.json"):
            shutil.copyfile(ROOT / name, root / name)
        return root

    def tearDown(self):
        self.tmp.cleanup()

    @classmethod
    def setUpClass(cls):
        cls.fixture_dir = Path(cls.enterClassContext(tempfile.TemporaryDirectory()))
        cls.fixture_archive = None

    def copy_package(self, destination):
        # Only consumers of an unchanged package share preparation. Build tests
        # still call build directly, including both reproducibility passes.
        cls = type(self)
        if cls.fixture_archive is None:
            cls.fixture_archive = release.build(ROOT, cls.fixture_dir, 1700000000)
        shutil.copytree(cls.fixture_dir, destination)
        release.verify(self.root, destination)
        return destination / cls.fixture_archive.name

    def make_run(self):
        run = Path(tempfile.mkdtemp(dir=self.tmp.name))
        package = run / 'package'
        self.copy_package(package)
        hashes = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in package.iterdir()}
        (run / 'summary.json').write_text(json.dumps({
            'mode': 'all', 'status': 'passed', 'release_assets': hashes,
        }))
        return run

    def test_publisher_cli_modes(self):
        spec = importlib.util.spec_from_file_location('publish', ROOT / 'scripts/release/publish.py')
        publisher = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(publisher)
        for flags, publish in [([], False), (['--dry-run'], False), (['--publish'], True)]:
            with patch.object(sys, 'argv', ['publish', *flags]), patch.object(publisher, 'plan_or_publish') as plan:
                publisher.main()
                self.assertEqual(plan.call_args.kwargs['publish'], publish)
        for flags in [['--publish', '--dry-run'], ['--p'], ['--pub']]:
            with (self.subTest(flags=flags), patch.object(sys, 'argv', ['publish', *flags]),
                  patch.object(publisher, 'plan_or_publish') as plan):
                with self.assertRaises(SystemExit) as error:
                    publisher.main()
                self.assertEqual(error.exception.code, 2)
                plan.assert_not_called()

    def test_publish_targets_verified_commit(self):
        spec = importlib.util.spec_from_file_location('publish', ROOT / 'scripts/release/publish.py')
        publisher = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(publisher)
        run = self.make_run()
        head = 'a' * 40
        version = (self.plugin / 'VERSION').read_text().strip()
        tag = 'v' + version
        ref = 'refs/tags/' + tag
        other = 'b' * 40
        with (patch.object(publisher, 'git_head', return_value=head),
              patch.object(publisher, 'check_git_status', return_value=(True, 'clean')),
              patch.object(publisher, 'check_gh_auth', return_value=(True, 'ok')),
              patch.object(publisher, 'run_local_ci', return_value=run),
              patch.object(publisher.subprocess, 'check_output') as lookup,
              patch.object(publisher.subprocess, 'run') as invoke):
            read_tag = call(['git', 'ls-remote', '--tags', release.REPOSITORY,
                             ref, ref + '^{}'], cwd=self.root, text=True)
            create_tag = call(['gh', 'api', '--hostname', 'github.com', '--method', 'POST',
                               'repos/rgruenewald/glpi-superpowers/git/refs', '-f', 'ref=' + ref,
                               '-f', 'sha=' + head, '--silent'], cwd=self.root, check=True)
            matching = f'{head}\t{ref}'
            for refs in ['', matching, f'{other}\t{ref}\n{head}\t{ref}^{{}}']:
                lookup.side_effect = [refs, refs or matching]
                # Run outside the repository. Even relative --out must point gh
                # to the absolute paths that the publisher actually verified.
                with chdir(self.out.parent):
                    result = publisher.plan_or_publish(self.root, Path('out'), publish=True)
                self.assertEqual(lookup.call_args_list, [read_tag, read_tag])
                publish = call(['gh', 'release', 'create', tag,
                    *(str(self.out / name) for name in result['assets']), '--repo', release.REPOSITORY,
                    '--verify-tag', '--target', head, '--title', tag, '--notes-file', str(self.out / f'RELEASE_NOTES_{version}.tmp')],
                    cwd=self.root, check=True)
                self.assertEqual(invoke.call_args_list, [publish] if refs else [create_tag, publish])
                lookup.reset_mock()
                invoke.reset_mock()
            for refs in [[f'{other}\t{ref}'], [matching, f'{other}\t{ref}'], [matching, '']]:
                lookup.side_effect = refs
                with self.assertRaisesRegex(ValueError, 'different commit|missing'):
                    publisher.plan_or_publish(self.root, self.out, publish=True)
                invoke.assert_not_called()
            for after in ['', f'{other}\t{ref}']:
                lookup.side_effect = ['', after]
                with self.assertRaisesRegex(ValueError, 'different commit|missing'):
                    publisher.plan_or_publish(self.root, self.out, publish=True)
                self.assertEqual(invoke.call_args_list, [create_tag])
                invoke.reset_mock()
            # Someone won the race to create the tag: never overwrite or retry.
            lookup.side_effect = ['']
            invoke.side_effect = subprocess.CalledProcessError(1, 'gh api')
            with self.assertRaises(subprocess.CalledProcessError):
                publisher.plan_or_publish(self.root, self.out, publish=True)
            self.assertEqual(invoke.call_args_list, [create_tag])

    def test_publisher_checks_destination_before_and_after_ci(self):
        spec = importlib.util.spec_from_file_location('publish', ROOT / 'scripts/release/publish.py')
        publisher = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(publisher)
        run = self.make_run()
        self.out.mkdir()
        foreign = self.out / 'foreign.txt'
        foreign.write_text('keep')
        with (patch.object(publisher, 'check_gh_auth', return_value=(False, 'offline')),
              patch.object(publisher, 'run_local_ci', return_value=run) as ci):
            with self.assertRaisesRegex(ValueError, 'Output directory'):
                publisher.plan_or_publish(self.root, self.out, allow_dirty=True)
            ci.assert_not_called()
            foreign.unlink()

            def concurrent_write(mode, root):
                foreign.write_text('keep')
                return run

            ci.side_effect = concurrent_write
            with self.assertRaisesRegex(ValueError, 'Output directory'):
                publisher.plan_or_publish(self.root, self.out, allow_dirty=True)
            ci.assert_called_once()
            self.assertEqual(list(self.out.iterdir()), [foreign])
            self.assertEqual(foreign.read_text(), 'keep')

    def test_publisher_stages_only_current_verified_bytes(self):
        spec = importlib.util.spec_from_file_location('publish', ROOT / 'scripts/release/publish.py')
        publisher = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(publisher)
        run = self.make_run()
        with (patch.object(publisher, 'run_local_ci', return_value=run),
              patch.object(publisher, 'check_gh_auth', return_value=(False, 'offline')),
              patch.object(publisher.release, 'build', side_effect=AssertionError('unexpected rebuild'))):
            publisher.plan_or_publish(self.root, self.out, allow_dirty=True)
            self.assertEqual({p.name: p.read_bytes() for p in self.out.iterdir()},
                             {p.name: p.read_bytes() for p in (run / 'package').iterdir()})
            # Even a valid, re-checksummed package built with another epoch is not the tested one.
            release.build(self.root, run / 'package', 1700000001)
            with self.assertRaisesRegex(ValueError, 'CI asset changed'):
                publisher.plan_or_publish(self.root, self.out, allow_dirty=True)

    def test_checked_in_versions_agree(self):
        meta = release.check(self.root)
        self.assertEqual(meta["version"], (ROOT / release.PLUGIN / "VERSION").read_text().strip())
        self.assertEqual(meta["min_glpi"], "12.0.0")
        self.assertEqual(meta["max_glpi"], "12.0.99")
        self.assertEqual(meta["compatibility"], "~12.0.0")

    def test_directory_compatibility_is_one_scalar_line_range(self):
        # Whole patch, minor and major lines, from the historical setup.php bounds.
        for min_glpi, max_glpi, expected in (("11.0.0", "11.0.99", "~11.0.0"),
                                             ("11.0.0", "11.99.99", "~11.0"),
                                             ("11.0.0", "12.0.99", "~11.0.0 || ~12.0.0"),
                                             ("11.0.0", "12.99.99", "~11.0.0 || ~12.0")):
            with self.subTest(min_glpi=min_glpi, max_glpi=max_glpi):
                text = release.directory_compatibility(min_glpi, max_glpi)
                self.assertEqual(text, expected)
                # Never the nested min/max shape the directory imports as empty text.
                self.assertNotIn("<", text)
                self.assertEqual(release.compatibility_text(text), text)

    def test_directory_compatibility_rejects_inexpressible_or_invalid_ranges(self):
        for min_glpi, max_glpi in (("12.0.0", "11.0.0"), ("11.0.0", "12.0.50"),
                                   ("11.0.0", "11.1.50"), ("11.0.5", "11.99.99"),
                                   ("11.0.0", "11.99.50"), ("11.0.0", "11.99.0"),
                                   ("11.0.5", "12.0.99"), ("11.99.0", "12.0.99"),
                                   ("eleven", "12.0.99")):
            with self.subTest(min_glpi=min_glpi, max_glpi=max_glpi):
                with self.assertRaises(ValueError):
                    release.directory_compatibility(min_glpi, max_glpi)
        for text in (">=11.0.0", "~11", "~11.0.0 ||", "~11.0.0 || ~11.0.0", ""):
            with self.subTest(text=text):
                with self.assertRaises(ValueError):
                    release.compatibility_text(text)

    def test_rejects_version_drift_and_wrong_tag(self):
        (self.plugin / "VERSION").write_text("9.9.9\n")
        with self.assertRaises(ValueError):
            release.check(self.root)
        shutil.copyfile(ROOT / release.PLUGIN / "VERSION", self.plugin / "VERSION")
        with self.assertRaises(ValueError):
            release.check(self.root, "v0.0.1")

    def test_manifest_contains_only_superpowers(self):
        path = self.root / ".release-please-manifest.json"
        manifest = json.loads(path.read_text())
        for invalid in ({}, {**manifest, "plugins/other": "9.9.9"}, {release.PLUGIN: "9.9.9"}):
            path.write_text(json.dumps(invalid))
            with self.assertRaisesRegex(ValueError, "manifest"):
                release.check(self.root)

    def test_runtime_directory_cannot_escape_through_symlink(self):
        (self.plugin / 'src').rename(self.root / 'elsewhere')
        (self.plugin / 'src').symlink_to(self.root / 'elsewhere')
        with self.assertRaises(ValueError):
            release.check(self.root)

    def test_build_is_byte_reproducible_and_validates(self):
        first = release.build(self.root, self.out, 1700000000)
        before = {p.name: p.read_bytes() for p in self.out.iterdir()}
        second = release.build(self.root, self.out, 1700000000)
        self.assertEqual(before, {p.name: p.read_bytes() for p in self.out.iterdir()})
        self.assertEqual(first, second)
        release.verify(self.root, self.out)
        with tarfile.open(first) as archive:
            names = archive.getnames()
            self.assertIn("superpowers/setup.php", names)
            self.assertEqual(archive.extractfile("superpowers/logo.png").read(8), bytes.fromhex("89504e470d0a1a0a"))
            self.assertIn("superpowers/LICENSE", names)
            self.assertTrue(any(n.startswith("superpowers/src/") for n in names))
            self.assertNotIn("superpowers/bin/migrate.php", names)
            self.assertNotIn("superpowers/src/LegacyMigration.php", names)
            for path in ("hook.php", "public/css/superpowers.css",
                         "locales/superpowers.pot", "locales/superpowers.de.po", "locales/superpowers.en.po",
                         "locales/superpowers.de.mo", "locales/superpowers.en.mo", "locales/superpowers.fr.po",
                         "locales/superpowers.fr.mo", "locales/fr_FR.mo", "locales/de_DE.mo", "locales/en_GB.mo"):
                self.assertIn("superpowers/" + path, names)
            metadata = json.load(archive.extractfile("superpowers/composer.json"))
            self.assertEqual("superpowers/superpowers", metadata["name"])
            self.assertNotIn("require-dev", metadata)
            self.assertTrue(all(n.startswith("superpowers/") for n in names))
            self.assertFalse(any("tests/" in n or "vendor/" in n or "/.git" in n for n in names))
            self.assertTrue(all(m.uid == m.gid == 0 and m.mode == 0o644 for m in archive.getmembers()))

    def test_required_module_and_translation_files_cannot_be_omitted(self):
        for name in ("src/Modules.php", "locales/superpowers.de.mo", "locales/fr_FR.mo",
                     "locales/es_ES.mo", "locales/it_IT.mo", "locales/pt_BR.mo", "public/js/locales/pt.js"):
            with self.subTest(path=name):
                (self.plugin / name).unlink()
                with self.assertRaisesRegex(ValueError, "Missing runtime files"):
                    release.check(self.root)
                shutil.copyfile(ROOT / release.PLUGIN / name, self.plugin / name)

    def test_rejects_symlink_and_missing_runtime_file(self):
        target = self.plugin / "inc/unsafe.php"
        target.symlink_to("/etc/passwd")
        with self.assertRaises(ValueError):
            release.build(self.root, self.out, 1700000000)
        target.unlink()
        (self.plugin / "hook.php").unlink()
        with self.assertRaises(ValueError):
            release.build(self.root, self.out, 1700000000)

    def test_sbom_namespace_changes_with_document_timestamp(self):
        meta = release.check(self.root)
        first = json.loads(release.sbom(self.root, meta, 1700000000))
        second = json.loads(release.sbom(self.root, meta, 1700000001))
        self.assertNotEqual(first["documentNamespace"], second["documentNamespace"])

    def test_sbom_inventory_and_tampering(self):
        self.copy_package(self.out)
        path = self.out / "superpowers.spdx.json"
        document = json.loads(path.read_text())
        self.assertEqual(document["spdxVersion"], "SPDX-2.3")
        self.assertEqual({item["fileName"] for item in document["files"]},
                         {"./superpowers/" + name for name in release.package_files(self.root)})
        document["files"][0]["checksums"][0]["checksumValue"] = "0" * 64
        path.write_text(json.dumps(document))
        release.write_checksums(self.out)
        with self.assertRaisesRegex(ValueError, "SBOM differs"):
            release.verify(self.root, self.out)

    def test_verify_reads_archive_forward_only(self):
        archive = release.build(self.root, self.out, 1700000000)
        with tarfile.open(archive, 'r|gz') as stream, patch.object(release.tarfile, 'open', return_value=stream):
            release.verify(self.root, self.out)

    def test_archive_rejects_wrong_order_count_and_content(self):
        source = Path(self.tmp.name) / 'source.txt'
        source.write_bytes(b'expected')
        expected = {'a': source, 'b': source}
        for names in ('', 'a', 'ba', 'aa', 'abb', 'ab'):
            with self.subTest(names=names):
                data = io.BytesIO()
                with tarfile.open(fileobj=data, mode='w') as stream:
                    for name in names:
                        member = tarfile.TarInfo(name)
                        payload = b'modified' if names == 'ab' else source.read_bytes()
                        member.size = len(payload)
                        stream.addfile(member, io.BytesIO(payload))
                data.seek(0)
                error = 'Archive content differs' if names == 'ab' else 'Unexpected.*archive members'
                with tarfile.open(fileobj=data) as stream, self.assertRaisesRegex(ValueError, error):
                    release.check_archive(stream, expected)

    def test_rejects_changed_archive(self):
        archive = self.copy_package(self.out)
        with archive.open("ab") as stream:
            stream.write(b"changed")
        with self.assertRaises(ValueError):
            release.verify(self.root, self.out)

    def test_rejects_unexpected_archive_member_even_with_new_checksum(self):
        archive = self.copy_package(self.out)
        with tarfile.open(archive, "w:gz") as stream:
            member = tarfile.TarInfo("../unsafe")
            member.mtime = 1700000000
            member.size = 4
            stream.addfile(member, io.BytesIO(b"test"))
        release.write_checksums(self.out)
        with self.assertRaisesRegex(ValueError, "Unexpected.*archive members"):
            release.verify(self.root, self.out)

    def test_catalog_contains_exact_version_and_download(self):
        self.copy_package(self.out)
        import xml.etree.ElementTree as ET
        catalog = ET.parse(self.out / "superpowers.xml").getroot()
        self.assertEqual(catalog.findtext("name"), "GLPI Superpowers")
        self.assertEqual(catalog.findtext("key"), "superpowers")
        for field in ("short", "long"):
            node = catalog.find("description/" + field)
            self.assertTrue(node.findtext("en"))
            self.assertNotIn("lang", node.attrib)
        self.assertEqual(catalog.findtext("license"), "GPL v3+")
        self.assertTrue(catalog.findall("tags/en/tag"))
        version = catalog.find("versions/version")
        self.assertEqual([child.tag for child in version],
                         ["num", "compatibility", "download_url"])
        self.assertEqual(version.findtext("num"), release.check(ROOT)["version"])
        self.assertTrue(version.findtext("download_url").endswith("/v" + release.check(ROOT)["version"] + "/superpowers-" + release.check(ROOT)["version"] + ".tar.gz"))
        compatibility = version.find("compatibility")
        self.assertEqual(list(compatibility), [])
        self.assertEqual(compatibility.text, "~12.0.0")
        self.assertEqual(compatibility.text, release.compatibility_text(compatibility.text))

    def test_publish_rechecks_candidate_after_ci_and_before_network(self):
        spec_pub = importlib.util.spec_from_file_location('publisher_drift', ROOT / 'scripts/release/publish.py')
        publisher = importlib.util.module_from_spec(spec_pub)
        spec_pub.loader.exec_module(publisher)
        subprocess.run(['git', 'init', '-q'], cwd=self.root, check=True)
        subprocess.run(['git', 'config', 'user.name', 'Test'], cwd=self.root, check=True)
        subprocess.run(['git', 'config', 'user.email', 'test@example.com'], cwd=self.root, check=True)
        subprocess.run(['git', 'add', '.'], cwd=self.root, check=True)
        subprocess.run(['git', 'commit', '-qm', 'initial'], cwd=self.root, check=True)
        original_run = subprocess.run
        original_notes = publisher.extract_notes

        def no_network(cmd, *args, **kwargs):
            if cmd[0] == 'gh':
                self.fail('Publication reached GitHub with changed candidate')
            return original_run(cmd, *args, **kwargs)

        for stage in ('after_ci', 'before_create'):
            for mutation in ('untracked', 'tracked', 'head'):
                with self.subTest(stage=stage, mutation=mutation):
                    def change():
                        if mutation == 'untracked':
                            (self.root / 'new.py').write_text('unverified')
                        elif mutation == 'tracked':
                            with (self.plugin / 'hook.php').open('a') as handle:
                                handle.write('\n// unverified change\n')
                        else:
                            original_run(['git', 'commit', '--allow-empty', '-qm', 'concurrent'],
                                         cwd=self.root, check=True)

                    def ci(*args):
                        run = self.make_run()
                        if stage == 'after_ci': change()
                        return run

                    def notes(*args):
                        result = original_notes(*args)
                        if stage == 'before_create': change()
                        return result

                    with patch.object(publisher, 'check_gh_auth', return_value=(True, 'test')):
                        with patch.object(publisher, 'run_local_ci', side_effect=ci):
                            with patch.object(publisher, 'extract_notes', side_effect=notes):
                                with patch.object(publisher.subprocess, 'run', side_effect=no_network):
                                    with self.assertRaisesRegex(ValueError, 'candidate changed'):
                                        publisher.plan_or_publish(self.root, self.out, publish=True)
                    if (self.root / 'new.py').exists(): (self.root / 'new.py').unlink()
                    original_run(['git', 'restore', release.PLUGIN + '/hook.php'], cwd=self.root, check=True)

    def test_publish_rejects_dirty_working_tree_and_skip_ci(self):
        spec_pub = importlib.util.spec_from_file_location("publish", ROOT / "scripts/release/publish.py")
        if spec_pub is None or spec_pub.loader is None:
            self.fail("Could not load publish.py")
        publish_mod = importlib.util.module_from_spec(spec_pub)
        spec_pub.loader.exec_module(publish_mod)

        subprocess.run(["git", "init", "-q"], cwd=self.root, check=True)
        subprocess.run(["git", "config", "user.name", "Test"], cwd=self.root, check=True)
        subprocess.run(["git", "config", "user.email", "test@example.com"], cwd=self.root, check=True)
        subprocess.run(["git", "add", "."], cwd=self.root, check=True)
        subprocess.run(["git", "commit", "-qm", "initial"], cwd=self.root, check=True)

        is_clean, _ = publish_mod.check_git_status(self.root)
        self.assertTrue(is_clean)
        (self.root / "untracked.txt").write_text("untracked")
        is_clean_dirty, _ = publish_mod.check_git_status(self.root)
        self.assertFalse(is_clean_dirty)
        with (patch.object(publish_mod, 'check_gh_auth') as auth,
              self.assertRaisesRegex(ValueError, 'not clean')):
            publish_mod.plan_or_publish(self.root, publish=True, allow_dirty=True)
        auth.assert_not_called()

        (self.root / "untracked.txt").unlink()
        with self.assertRaisesRegex(ValueError, "--skip-ci"):
            publish_mod.plan_or_publish(self.root, publish=True, skip_ci=True)


if __name__ == "__main__":
    unittest.main()
