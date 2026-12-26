#!/usr/bin/env python3
"""Bind the matrix image to all inputs of this run, not a mutable Docker tag."""
import hashlib
import json
from pathlib import Path
import re
import sys


def key(version, checksum, directory=Path('docker/glpi')):
    if not re.fullmatch(r'12[.]0[.]\d+', version) or not re.fullmatch('[a-f0-9]{64}', checksum):
        raise ValueError('Invalid GLPI build arguments')
    inputs = {'GLPI_VERSION': version, 'GLPI_SHA256': checksum}
    files = {}
    for path in sorted(directory.rglob('*')):
        if path.is_symlink() or not (path.is_dir() or path.is_file()):
            raise ValueError('Unexpected GLPI context entry')
        if path.is_file():
            files[str(path.relative_to(directory))] = (path.stat().st_mode, hashlib.sha256(path.read_bytes()).hexdigest())
    if 'Dockerfile' not in files:
        raise ValueError('GLPI Dockerfile required')
    return hashlib.sha256(json.dumps([inputs, files], sort_keys=True).encode()).hexdigest()


if __name__ == '__main__':
    print(key(*sys.argv[1:]))
