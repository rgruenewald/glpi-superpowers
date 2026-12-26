from pathlib import Path
import runpy
import subprocess
import tempfile
import unittest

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

    def test_bad_predecessor_cannot_reach_docker(self):
        with tempfile.TemporaryDirectory() as temp:
            archive = Path(temp) / 'fake.tar.gz'
            archive.write_bytes(b'wrong version')
            result = subprocess.run(['bash', 'scripts/integration/upgrade-211.sh', archive],
                                    cwd=ROOT, capture_output=True, text=True, timeout=10)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('Ticketmailer 2.11.0 archive', result.stderr)
