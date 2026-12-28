"""Standalone offline probe fixtures, not part of unittest gate discovery."""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[4]


def check(source, status, expected):
    result = subprocess.run([
        'docker', 'run', '--rm', '--pull=never', '--network=none', '--read-only',
        '-i', '-v', f'{ROOT}:/repo:ro', '-w', '/repo', 'superpowers/test-php:8.3',
        'php', 'scripts/security/php-calls.php', '-',
    ], input=source, text=True, capture_output=True, timeout=30, check=False)
    if (result.returncode, result.stdout.splitlines()) != (status, expected):
        raise AssertionError(result)


if __name__ == '__main__':
    check(r'''<?php
use function system as run;
run($cmd); \ExEc /* comment */ ($cmd);
eval($code); `$cmd`;
unserialize($bytes);
''', 1, [
        '-:3 system', '-:3 exec', '-:4 eval', '-:4 backticks', '-:5 unserialize',
    ])
    check(r'''<?php
// system($cmd);
$message = 'eval($data)';
function exec() {}
$obj->exec(); Example::system(); Other\system();
$callback = shell_exec(...);
''', 0, [])
    check('<?php exec(', 2, [])
    print('PHP call probe: 3 fixtures passed')
