"""Exercise the real package handoff, with no Docker, browser or network."""
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[4]
SHARD = 'scripts/release/integration.sh'
SUITE = 'scripts/integration/suite.sh'


class HandoffTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.work = Path(tmp.name)
        self.log = self.work / 'commands'
        self.hashes = self.work / 'archives.sha256'
        self.env = dict(PATH=str(self.work) + os.pathsep + os.environ['PATH'],
                        SOURCE_DATE_EPOCH='1700000000', RELEASE_DEPS_READY='1',
                        RELEASE_ARCHIVE_HASHES=str(self.hashes), COMMANDS=str(self.log),
                        PYTHON=sys.executable, RELEASE_GLPI_VERSION='12.0.3',
                        RELEASE_ASSET_DIR=str(self.work / 'package'))
        for name in ('docker', 'node', 'npx', 'npm', 'python3', 'curl'):
            stub = self.work / name
            stub.write_text(r'''#!/bin/bash
printf '%s %s\n' "${0##*/}" "$*" >> "$COMMANDS"
case "${0##*/}:$*" in
    python3:*) exec "$PYTHON" "$@" ;;
    curl:*'/api/v1/messages?limit=1') echo '{"total":0}' ;;
    node:'-p '*'.total') read -r response && [[ $response == '{"total":0}' ]] && echo 0 ;;
    docker:*'compose down '*) exit "${DOWN_STATUS:-0}" ;;
    npx:*) exit 39 ;;
    node:'node_modules/@playwright/test/cli.js test'*)
        [[ $SP_E2E_GLPI_ID == "$(printf '%064d' 1)" && $SP_E2E_DB_ID == "$(printf '%064d' 2)" ]] || exit 38
        exit "${PLAYWRIGHT_STATUS:-0}" ;;
    docker:*'ps -q glpi') printf '%064d\n' 1 ;;
    docker:*'ps -q db') printf '%064d\n' 2 ;;
    docker:*'mktemp -d /tmp/spam.XXXXXXXX') echo /tmp/spam.12345678 ;;
    docker:*'timeout 40 php '*'/policy.php') echo 'OK rollback clean' ;;
    docker:*'timeout 40 php '*'/mark.php') echo 'OK mark audit' ;;
    docker:*'timeout 40 php '*'/transport.php') echo 'OK Laminas' ;;
    docker:*'timeout 40 php '*'/collector.php') echo 'OK native attachment' ;;
    docker:*'timeout 40 php '*'/inbound.php') echo 'OK disable guard'; echo 'OK purge source while disabled' ;;
    docker:*'compose up '* )
        if [[ -n $RELEASE_PLUGIN_DIR ]]; then
            [[ $RELEASE_PLUGIN_DIR == */superpowers && -r $RELEASE_PLUGIN_DIR/setup.php ]] || exit 1
            echo 'mounted extracted package' >> "$COMMANDS"
        fi ;;
    docker:*'bin/console --version') echo 'GLPI CLI 12.0.3' ;;
esac
''')
            stub.chmod(0o755)

    def integration(self, *args, success=True):
        result = subprocess.run(['bash', *args], cwd=ROOT, env=self.env, text=True,
                                capture_output=True, timeout=30)
        self.assertEqual(result.returncode == 0, success, result.stdout + result.stderr)
        return result.stdout + result.stderr

    def test_shards_and_module_suite_use_the_same_verified_package(self):
        out = Path(self.env['RELEASE_ASSET_DIR'])
        subprocess.run([sys.executable, 'scripts/release/release.py', 'build', '--out', out],
                       cwd=ROOT, env=self.env, check=True, timeout=30)
        archive, = out.glob('*.tar.gz')
        digest = hashlib.sha256(archive.read_bytes()).hexdigest()
        for args in ((SHARD,), (SUITE, '--ci')):
            with self.subTest(script=args[0]):
                self.log.write_text('')
                self.hashes.write_text(f'{digest}  {archive}\n')
                self.assertIn(f'{digest}  {archive}', self.integration(*args))
                commands = self.log.read_text()
                self.assertNotIn('.py build ', commands)
                self.assertEqual(commands.count('ps -q glpi'), 1)
                self.assertIn('exec -i --user www-data ' + '1'.zfill(64) + ' php', commands)
                self.assertNotIn(' exec -T ', commands)
                if args == (SHARD,):
                    self.assertIn('mounted extracted package', commands)
                    cli = 'node node_modules/@playwright/test/cli.js '
                    self.assertIn(cli + 'test plugins/superpowers/tests/e2e/compose.spec.js '
                                  'plugins/superpowers/tests/e2e/exclusive-creation.spec.js', commands)
                    self.env.update(RELEASE_E2E_ALL='1', RELEASE_E2E_SHARDS='2', PLAYWRIGHT_STATUS='41')
                    self.integration(SHARD, success=False)
                    self.assertIn(cli + 'test --fully-parallel --workers=1 --shard=1/2', self.log.read_text())
                    for key in ('RELEASE_E2E_ALL', 'RELEASE_E2E_SHARDS', 'PLAYWRIGHT_STATUS'):
                        del self.env[key]
                    self.assertEqual(commands.count('ps -q db'), 1)
                    self.env['DOWN_STATUS'] = '42'
                    self.assertIn('Stack cleanup failed', self.integration(SHARD, success=False))
                    del self.env['DOWN_STATUS']
                    self.assertIn('exec -i ' + '2'.zfill(64) + ' mariadb', commands)
                self.assertIn('release.py verify --out ' + str(out), commands)
                for action in ('install', 'activate', 'deactivate', 'uninstall'):
                    self.assertIn(f'plugin:{action} superpowers', commands)
                self.hashes.write_text('0' * 64 + f'  {archive}\n')
                self.assertIn('Archive differs', self.integration(*args, success=False))

    def test_standalone_suite_builds_once_in_its_own_workspace(self):
        self.integration(SUITE)
        commands = self.log.read_text()
        self.assertEqual(commands.count('release.py build --out '), 1)
        self.assertIn('release.py verify --out ', commands)
        self.assertFalse(Path(self.env['RELEASE_ASSET_DIR']).exists())
        self.assertEqual(commands.count('/api/v1/messages?limit=1'), 2)
        self.assertEqual(commands.count('timeout 40 php '), 5)
        self.assertIn('ui.cjs spam-switches', commands)
        self.assertEqual([line.split('ui.cjs ')[1] for line in commands.splitlines()
                          if line.startswith('node scripts/integration/ui.cjs ')],
                         ['fresh', 'on', 'both fallback', 'both fallback disable',
                          'preferences', 'off', 'spam-switches'])
