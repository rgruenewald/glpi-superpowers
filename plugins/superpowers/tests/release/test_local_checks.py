"""Exercise the real pre-push hook in a disposable Git repository."""
from pathlib import Path
import shutil
import os
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[4]


class PushHookTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        local_vars = subprocess.run(['git', 'rev-parse', '--local-env-vars'],
                                    text=True, capture_output=True, check=True).stdout.split()
        self.env = {key: value for key, value in os.environ.items() if key not in local_vars}
        self.git('init', '-q')
        self.git('config', 'user.name', 'Hook Test')
        self.git('config', 'user.email', 'hook@example.test')
        (self.root / 'scripts').mkdir()
        (self.root / 'scripts/check-local').write_text('echo checked >> checks.log\nexit 0\n')
        (self.root / '.gitignore').write_text('checks.log\n')
        self.git('add', '.')
        self.git('commit', '-qm', 'fixture')
        self.sha = self.git('rev-parse', 'HEAD').stdout.strip()

    def git(self, *args):
        return subprocess.run(['git', *args], cwd=self.root, env=self.env, text=True, capture_output=True, check=True)

    def hook(self, sha=None):
        line = f'refs/heads/test {sha or self.sha} refs/heads/test {"0" * 40}\n'
        return subprocess.run(['bash', str(ROOT / '.githooks/pre-push')], cwd=self.root, env=self.env, input=line, text=True, capture_output=True)

    def test_profile_comparison_uses_remote_ref_or_fails_closed_for_multiple_refs(self):
        (self.root / 'scripts/check-local').write_text('echo "base=$SP_PUSH_BASE" >> checks.log\n')
        self.git('add', '.')
        self.git('commit', '-qm', 'candidate')
        candidate = self.git('rev-parse', 'HEAD').stdout.strip()
        line = f'refs/heads/test {candidate} refs/heads/test {self.sha}\n'
        for refs in (line, line + line.replace('heads/test', 'heads/other')):
            subprocess.run(['bash', str(ROOT / '.githooks/pre-push')], cwd=self.root, env=self.env,
                           input=refs, text=True, capture_output=True, check=True)
        self.assertEqual((self.root / 'checks.log').read_text().splitlines(), [f'base={self.sha}', 'base='])

    def test_only_single_branch_updates_are_eligible(self):
        (self.root / 'scripts/check-local').write_text('echo "$SP_SINGLE_BRANCH" >> checks.log\n')
        self.git('commit', '-qam', 'candidate')
        tip = self.git('rev-parse', 'HEAD').stdout.strip()
        branch = f'refs/heads/test {tip} refs/heads/test {self.sha}\n'
        deletion = f'(delete) {"0" * 40} refs/heads/old {self.sha}\n'
        for refs in (branch, branch.replace('heads/', 'tags/'), branch + deletion, deletion + branch, branch * 2):
            subprocess.run(['bash', str(ROOT / '.githooks/pre-push')], cwd=self.root, env=self.env,
                           input=refs, text=True, capture_output=True, check=True)
        self.assertEqual((self.root / 'checks.log').read_text().splitlines(), ['1', '0', '0', '0', '0'])

    def test_push_profiles_use_complete_diff_and_fail_closed(self):
        script = ROOT / 'scripts/ci_profile.py'
        def classify(base):
            env = dict(self.env, SP_PUSH_BASE=base, SP_PUSH_HEAD=self.git('rev-parse', 'HEAD').stdout.strip())
            env.pop('GIT_NO_REPLACE_OBJECTS', None)
            return subprocess.check_output([sys.executable, str(script)], cwd=self.root,
                                           env=env, text=True).strip()

        page = self.root / 'docs/handbook/Home.md'
        catalog = self.root / 'plugins/superpowers/locales/superpowers.de.po'
        for path in (page, catalog):
            path.parent.mkdir(parents=True)
            path.write_text('initial')
        self.git('add', '.')
        self.git('commit', '-qm', 'add files')
        base = self.git('rev-parse', 'HEAD').stdout.strip()
        for invalid in ('', '0' * 40, '1' * 40, 'HEAD', base, self.sha):
            self.assertEqual(classify(invalid), 'all')
        catalog.write_text('translated')
        self.git('commit', '-qam', 'catalog')
        self.assertEqual(classify(base), 'catalogs')
        previous = self.git('rev-parse', 'HEAD').stdout.strip()
        page.write_text('changed')
        self.git('commit', '-qam', 'page')
        self.assertEqual(classify(previous), 'handbook')
        self.assertEqual(classify(base), 'all')
        # A local replacement omits the catalog delta from a normal Git diff.
        replacement = self.git('commit-tree', previous + '^{tree}', '-m', 'local view').stdout.strip()
        self.git('replace', base, replacement)
        self.assertEqual(classify(base), 'all')
        self.git('replace', '-d', base)
        # Same tree delta as the handbook case, but an unrelated history.
        self.assertEqual(classify(replacement), 'all')
        tip = self.git('rev-parse', 'HEAD').stdout.strip()
        grafts = self.root / '.git/info/grafts'
        grafts.parent.mkdir(exist_ok=True)
        grafts.write_text(f'{tip} {replacement}\n')
        self.assertEqual(classify(replacement), 'all')
        grafts.unlink()
        self.git('mv', str(page), str(page.with_name('Other.md')))
        self.git('commit', '-qm', 'rename')
        self.assertEqual(classify(previous), 'all')
        self.git('rm', '-q', str(page.with_name('Other.md')))
        self.git('commit', '-qm', 'delete')
        self.assertEqual(classify(previous), 'all')

    def test_only_known_php_changes_reduce_push_scope(self):
        files = {
            'src/Spam/Ledger.php': 'php-runtime', 'inc/config.class.php': 'php-runtime',
            'tests/HistoryTest.php': 'php-tests', 'tests/queue.php': 'all',
            'tests/e2e/example.spec.js': 'all', 'src/Spam/change.py': 'all',
            'src/Spam/change.php.js': 'all', 'sql/install.sql': 'all',
            '../../scripts/security/scan.py': 'all', '../../composer.lock': 'all',
        }
        plugin = self.root / 'plugins/superpowers'
        for name in files:
            path = plugin / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text('initial')
        self.git('add', '.')
        self.git('commit', '-qm', 'inputs')
        for name, profile in files.items():
            with self.subTest(name=name):
                base = self.git('rev-parse', 'HEAD').stdout.strip()
                (plugin / name).write_text('changed')
                self.git('commit', '-qam', 'change')
                tip = self.git('rev-parse', 'HEAD').stdout.strip()
                result = subprocess.check_output([sys.executable, str(ROOT / 'scripts/ci_profile.py')],
                                                 cwd=self.root, text=True,
                                                 env=dict(self.env, SP_PUSH_BASE=base, SP_PUSH_HEAD=tip))
                self.assertEqual(result.strip(), profile)

    def test_only_known_non_benchmark_files_get_runtime_profiles(self):
        plugin = 'plugins/superpowers/'
        inputs = {
            'public/css/branding.css': 'styles', 'public/css/header.css': 'styles',
            'public/js/branding.js': 'scripts', 'public/js/navigation.js': 'scripts',
            'public/js/locales/de.js': 'scripts', 'locales/superpowers.de.po': 'catalogs',
            'src/Branding.php': 'php-runtime', 'src/QuickSettings.php': 'php-runtime',
            'inc/mailer.class.php': 'php-runtime', 'tests/MailerTest.php': 'php-tests',
            'inc/sendservice.class.php': 'php-runtime', 'tests/SendserviceTest.php': 'php-tests',
            'inc/unknown.class.php': 'php-runtime', 'tests/UnknownTest.php': 'php-tests',
            'src/Modules.php': 'php-runtime', 'src/LegacyMigration.php': 'php-runtime',
            'public/js/ticket-timeline.js': 'all', 'public/css/superpowers.css': 'all',
            'public/css/unknown.css': 'all', 'public/js/unknown.js': 'all',
            'tests/performance/run.cjs': 'all', 'setup.php': 'all',
            'public/js/workspace/timeline.js': 'scripts', 'tests/detail-timeline.test.js': 'scripts',
            'public/js/workspace/compose.js': 'scripts', 'tests/e2e/compose-dock.spec.js': 'scripts',
            'public/js/workspace/unknown.js': 'all', 'tests/e2e/unknown.spec.js': 'all',
            'tests/performance/reference-timeline.js': 'all', 'tests/ticket-timeline.test.js': 'all',
        }
        for name in inputs:
            path = self.root / plugin / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text('initial')
        self.git('add', '.')
        self.git('commit', '-qm', 'inputs')
        base = self.git('rev-parse', 'HEAD').stdout.strip()
        for names, expected in [*(([path], value) for path, value in inputs.items()),
                                (['public/css/header.css', 'public/css/branding.css'], 'styles'),
                                (['public/css/header.css', 'public/css/superpowers.css'], 'all'),
                                (['public/js/branding.js', 'src/Branding.php'], 'all'),
                                (['inc/mailer.class.php', 'tests/MailerTest.php'], 'all'),
                                (['inc/sendservice.class.php', 'public/js/ticket-timeline.js'], 'all'),
                                (['tests/MailerTest.php', 'tests/performance/run.cjs'], 'all'),
                                (['inc/mailer.class.php', 'public/js/branding.js'], 'all'),
                                (['public/js/workspace/timeline.js', 'tests/detail-timeline.test.js'], 'scripts'),
                                (['public/js/workspace/compose.js', 'tests/e2e/compose-dock.spec.js'], 'scripts'),
                                (['public/js/ticket-timeline.js', 'tests/detail-timeline.test.js'], 'all'),
                                (['public/js/workspace/timeline.js', 'tests/performance/reference-timeline.js'], 'all'),
                                (['public/js/locales/de.js', 'locales/superpowers.de.po'], 'all')]:
            with self.subTest(paths=names):
                self.git('restore', '--source', base, '--staged', '--worktree', plugin)
                for name in names:
                    (self.root / plugin / name).write_text('changed')
                self.git('commit', '-qam', 'candidate')
                env = dict(self.env, SP_PUSH_BASE=base, SP_PUSH_HEAD=self.git('rev-parse', 'HEAD').stdout.strip())
                actual = subprocess.check_output([sys.executable, str(ROOT / 'scripts/ci_profile.py')],
                                                 cwd=self.root, env=env, text=True).strip()
                self.assertEqual(actual, expected)

    def test_success_runs_checks(self):
        result = self.hook()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual((self.root / 'checks.log').read_text(), 'checked\n')

    def test_hook_clears_git_repository_environment(self):
        (self.root / 'scripts/check-local').write_text('test -z "${GIT_DIR:-}"\n')
        self.git('add', '.')
        self.git('commit', '-qm', 'environment fixture')
        sha = self.git('rev-parse', 'HEAD').stdout.strip()
        line = f'refs/heads/test {sha} refs/heads/test {"0" * 40}\n'
        result = subprocess.run(['bash', str(ROOT / '.githooks/pre-push')],
                                cwd=self.root, input=line, text=True, capture_output=True,
                                env={**self.env, 'GIT_DIR': str(self.root / '.git')})
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_failure_blocks_push(self):
        (self.root / 'scripts/check-local').write_text('exit 23\n')
        self.git('add', '.')
        self.git('commit', '-qm', 'fail fixture')
        self.sha = self.git('rev-parse', 'HEAD').stdout.strip()
        self.assertEqual(self.hook().returncode, 23)

    def test_dirty_tracked_files_block_push(self):
        (self.root / 'scripts/check-local').write_text('exit 0\n')
        self.assertNotEqual(self.hook().returncode, 0)
        self.assertFalse((self.root / 'checks.log').exists())

    def test_untracked_source_blocks_push(self):
        (self.root / 'new-source.js').write_text('uncommitted')
        self.assertNotEqual(self.hook().returncode, 0)

    def test_failed_inventory_blocks_push_before_and_after_checks(self):
        wrapper = self.root / '.git/git'
        wrapper.write_text('''#!/bin/bash
if [[ $1 == ls-files ]] && { [[ $FAIL_STAGE == before ]] || [[ -f checks.log ]]; }; then
    exit 128
fi
exec "$REAL_GIT" "$@"
''')
        wrapper.chmod(0o700)
        self.env.update(REAL_GIT=shutil.which('git'), PATH=str(wrapper.parent) + os.pathsep + self.env['PATH'])
        for stage in ('before', 'after'):
            with self.subTest(stage=stage):
                self.env['FAIL_STAGE'] = stage
                result = self.hook()
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual((self.root / 'checks.log').exists(), stage == 'after')

    def test_head_switch_during_initial_inventory_blocks_checks(self):
        wrapper = self.root / '.git/git'
        wrapper.write_text('''#!/bin/bash
if [[ $1 == ls-files && ! -f .git/switched ]]; then
    touch .git/switched
    "$REAL_GIT" commit --allow-empty -qm switched || exit 128
fi
exec "$REAL_GIT" "$@"
''')
        wrapper.chmod(0o700)
        self.env.update(REAL_GIT=shutil.which('git'), PATH=str(wrapper.parent) + os.pathsep + self.env['PATH'])
        result = self.hook()
        self.assertNotEqual(self.git('rev-parse', 'HEAD').stdout.strip(), self.sha)
        self.assertNotEqual(result.returncode, 0)
        self.assertFalse((self.root / 'checks.log').exists())

    def test_changes_during_checks_block_push(self):
        (self.root / 'scripts/check-local').write_text('echo changed >> .gitignore\n')
        self.git('add', '.')
        self.git('commit', '-qm', 'mutating fixture')
        self.sha = self.git('rev-parse', 'HEAD').stdout.strip()
        self.assertNotEqual(self.hook().returncode, 0)

    def test_local_ci_preserves_all_gates_without_github_actions(self):
        ci_path = ROOT / 'scripts/ci'
        self.assertTrue(ci_path.is_file())
        self.assertTrue(os.access(ci_path, os.X_OK))
        ci = ci_path.read_text()
        for ver in ('"8.3"', '"8.4"', '"8.5"', '"8.6"'):
            self.assertIn(ver, ci)
        self.assertIn('composer_cmd audit', ci)
        self.assertIn('npm audit --audit-level=moderate', ci)
        self.assertIn('npm run test:performance', ci)
        self.assertIn('scripts/verify/score.sh', ci)
        self.assertIn('scripts/release/integration-matrix.py', ci)
        self.assertIn('scripts/release/integration.sh', (ROOT / 'scripts/release/integration-matrix.py').read_text())
        self.assertFalse((ROOT / '.github/workflows').exists())

    def test_non_head_commit_blocks_push(self):
        self.git('commit', '--allow-empty', '-qm', 'second')
        self.assertNotEqual(self.hook().returncode, 0)

    def test_deletion_does_not_run_checks(self):
        self.assertEqual(self.hook('0' * 40).returncode, 0)
        self.assertFalse((self.root / 'checks.log').exists())

    def test_installer_is_idempotent_and_preserves_existing_hooks(self):
        shutil.copy(ROOT / 'scripts/install-hooks', self.root / 'scripts/install-hooks')
        for _ in range(2):
            subprocess.run(['bash', 'scripts/install-hooks'], cwd=self.root, env=self.env, check=True, capture_output=True)
        self.assertEqual(self.git('config', '--get', 'core.hooksPath').stdout.strip(), '.githooks')
        self.git('config', 'core.hooksPath', 'custom-hooks')
        result = subprocess.run(['bash', 'scripts/install-hooks'], cwd=self.root, env=self.env, capture_output=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(self.git('config', '--get', 'core.hooksPath').stdout.strip(), 'custom-hooks')
