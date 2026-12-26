#!/usr/bin/env python3
"""Seed a private per-run PHPStan workspace, never reuse a gate result."""
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import tempfile


INPUTS = ('composer.json', 'composer.lock', 'phpstan.neon', 'phpstan-baseline.neon',
          'scripts/toolchain.env', 'plugins/superpowers/tests/static/glpi.stub',
          'plugins/superpowers/tests/static/frontend.stub')


def cache_key():
    digest = hashlib.sha256()
    for name in INPUTS:
        digest.update(hashlib.sha256(Path(name).read_bytes()).digest())
    return digest.hexdigest().encode()


def cache_directory():
    # The Git dir is worktree-specific, unlike the common CI slot directory.
    git = subprocess.check_output(['git', 'rev-parse', '--absolute-git-dir'], text=True, timeout=10).strip()
    directory = Path(git) / 'superpowers-phpstan'
    directory.mkdir(mode=0o700, exist_ok=True)
    info = directory.lstat()
    if directory.is_symlink() or info.st_uid != os.getuid() or info.st_mode & 0o077:
        raise PermissionError('Private PHPStan cache directory required')
    return directory


def restore(cache, result, key):
    if not cache.is_file() or cache.is_symlink():
        return False
    data = cache.read_bytes()
    if data[:64] != key or data[64:96] != hashlib.sha256(data[96:]).digest():
        return False
    result.write_bytes(data[96:])
    return True


def publish(cache, result, key):
    # One atomic file includes both metadata and content. Concurrent readers
    # see only complete snapshots; nobody writes another run's scratch space.
    data = result.read_bytes()
    with tempfile.NamedTemporaryFile(dir=cache.parent, delete=False) as tmp:
        try:
            tmp.write(key + hashlib.sha256(data).digest() + data)
            tmp.flush()
            os.replace(tmp.name, cache)
        finally:
            Path(tmp.name).unlink(missing_ok=True)


def analyse(directory, scratch, command):
    cache = directory / 'snapshot'
    result = scratch / 'resultCache.php'
    key = cache_key()
    seeded = restore(cache, result, key)
    print('PHPStan result cache: ' + ('seeded' if seeded else 'cold'), file=sys.stderr)
    status = subprocess.run(command).returncode
    if status == 0 and result.is_file() and not result.is_symlink() and key == cache_key():
        publish(cache, result, key)
    return status


if __name__ == '__main__':
    sys.exit(analyse(cache_directory(), Path(sys.argv[1]), sys.argv[2:]))
