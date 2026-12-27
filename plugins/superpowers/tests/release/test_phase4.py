from pathlib import Path
import os
import runpy
import subprocess
import tempfile
import unittest
from unittest import mock

ROOT = Path(__file__).resolve().parents[4]
MATRIX = runpy.run_path(str(ROOT / 'scripts/release/integration-matrix.py'))


class UpgradeContractTest(unittest.TestCase):
    def test_release_and_migration_run_both_disposable_variants(self):
        select = MATRIX['extra_stacks']
        with tempfile.TemporaryDirectory() as temp:
            repo = Path(temp)

            def git(*args):
                return subprocess.check_output(['git', *args], cwd=repo, text=True).strip()

            git('init', '-q')
            git('config', 'user.name', 'Upgrade Test')
            git('config', 'user.email', 'upgrade@example.test')
            fixtures = (
                'scripts/release/legacy-schema.sql', 'scripts/release/schema-3.0.0.sql',
                'scripts/integration/legacy.php', 'plugins/superpowers/src/Spam/Ledger.php',
                'plugins/superpowers/src/Spam/Retention.php',
            )
            for name in fixtures:
                path = repo / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text('original')
            (repo / 'ui.js').write_text('v1')
            git('add', '.')
            git('commit', '-qm', 'base')
            base = git('rev-parse', 'HEAD')
            git('update-ref', 'refs/remotes/origin/main', base)
            (repo / 'ui.js').write_text('v2')
            normal = MATRIX['EXTRA_STACKS']
            self.assertEqual(select({}, repo), normal)

            def both(env):
                stacks = select(env, repo)
                self.assertEqual(stacks[:len(normal)], normal)
                self.assertEqual([name for name, _ in stacks[len(normal):]], ['upgrade-211', 'upgrade-211-defaults'])
                self.assertEqual(stacks[-1][1], [*stacks[-2][1], '--defaults'])

            both({'SUPERPOWERS_CI_TRIGGER': 'publisher'})
            both({'SUPERPOWERS_CI_TRIGGER': 'pre-push', 'SP_PUSH_BASE': '0' * 40})
            (repo / 'ui.js').write_text('v1')
            for name in fixtures:
                path = repo / name
                path.write_text('changed')
                for env in ({}, {'SUPERPOWERS_CI_TRIGGER': 'pre-push', 'SP_PUSH_BASE': base}):
                    with self.subTest(path=name, trigger=env.get('SUPERPOWERS_CI_TRIGGER', 'local')):
                        both(env)
                path.write_text('original')
            self.assertEqual(select({}, repo), normal)
            source = repo / 'plugins/superpowers/src/LegacyMigration.php'
            source.write_text('migration')
            both({})
            git('add', '.')
            git('commit', '-qm', 'migration')
            git('commit', '--allow-empty', '-qm', 'unrelated')
            both({'SUPERPOWERS_CI_TRIGGER': 'pre-push', 'SP_PUSH_BASE': base})
            git('update-ref', 'refs/remotes/origin/main', git('rev-parse', 'HEAD'))
            self.assertEqual(select({}, repo), normal)
            source.unlink()
            both({})
            git('add', '-u')
            both({})
            git('commit', '-qm', 'deleted importer')
            both({'SUPERPOWERS_CI_TRIGGER': 'pre-push', 'SP_PUSH_BASE': git('rev-parse', 'HEAD^')})

    def run_preflight(self, archive, matrix, **overrides):
        env = dict(os.environ, SUPERPOWERS_CI_TRIGGER='publisher', RELEASE_E2E_ALL='1',
                   SUPERPOWERS_EVIDENCE_DIR='reports', GLPI_PRIMARY='12', GLPI_PRIMARY_SHA256='digest',
                   SUPERPOWERS_TICKETMAILER_211_ARCHIVE=str(archive))
        main = MATRIX['main']
        with mock.patch.dict(os.environ, env), mock.patch.dict(
                main.__globals__, run_matrix=matrix, verify_inventory=mock.Mock(),
                ci_resources=mock.Mock(), **overrides):
            return main()

    def test_missing_or_invalid_archive_stops_before_matrix(self):
        with tempfile.TemporaryDirectory() as temp:
            archive = Path(temp) / 'predecessor.tar.gz'
            for missing in (True, False):
                with self.subTest(missing=missing):
                    if not missing:
                        archive.write_bytes(b'wrong version')
                    matrix = mock.Mock(return_value=0)
                    self.assertEqual(self.run_preflight(archive, matrix), 1)
                    matrix.assert_not_called()

    def test_successful_check_keeps_both_upgrade_variants(self):
        command = ['bash', 'scripts/integration/upgrade-211.sh', 'custom archive.tar.gz']
        matrix = mock.Mock(return_value=0)
        with mock.patch.object(subprocess, 'run', return_value=subprocess.CompletedProcess([], 0)) as check:
            self.assertEqual(self.run_preflight(command[-1], matrix), 0)
        check.assert_called_once_with([*command, '--check-only'], cwd=ROOT, env=mock.ANY)
        self.assertEqual(matrix.call_args.kwargs['extras'], MATRIX['EXTRA_STACKS'] + (
            ('upgrade-211', command), ('upgrade-211-defaults', [*command, '--defaults'])))

    def test_unaffected_matrix_needs_no_archive(self):
        select = mock.Mock(return_value=MATRIX['EXTRA_STACKS'])
        matrix = mock.Mock(return_value=0)
        with mock.patch.object(subprocess, 'run') as check:
            self.assertEqual(self.run_preflight('missing', matrix, extra_stacks=select), 0)
        select.assert_called_once()
        check.assert_not_called()
        self.assertEqual(matrix.call_args.kwargs['extras'], MATRIX['EXTRA_STACKS'])

    def test_bad_predecessor_cannot_reach_docker(self):
        with tempfile.TemporaryDirectory() as temp:
            archive = Path(temp) / 'fake.tar.gz'
            archive.write_bytes(b'wrong version')
            result = subprocess.run(['bash', 'scripts/integration/upgrade-211.sh', archive],
                                    cwd=ROOT, capture_output=True, text=True, timeout=10)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('Ticketmailer 2.11.0 archive', result.stderr)
