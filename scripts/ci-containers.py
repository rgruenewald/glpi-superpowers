#!/usr/bin/env python3
"""Read local cgroup v2 counters before disposable Compose teardown."""
from pathlib import Path
import re
import subprocess
import sys

from ci_resources import record


def counters(identifier, pid):
    path = Path(f'/proc/{pid}/cgroup').read_text().strip().removeprefix('0::')
    group = Path('/sys/fs/cgroup') / path.lstrip('/')
    # Never attribute unrelated local PIDs (e.g. remote Docker) to this run.
    if '..' in group.parts or group.name not in (identifier, f'docker-{identifier}.scope'):
        return None
    cpu = dict(line.split() for line in (group / 'cpu.stat').read_text().splitlines())
    return {'cpu_seconds': int(cpu['usage_usec']) / 1_000_000,
            'memory_peak_bytes': int((group / 'memory.peak').read_text())}


def snapshot(step, context, project):
    docker = ['docker', '--context', context]
    def query(*args):
        return subprocess.check_output([*docker, *args], timeout=5, text=True,
                                       stderr=subprocess.DEVNULL).splitlines()
    result = {'step': step, 'running_count': None, 'services': {}}
    try:
        ids = query('ps', '--no-trunc', '--quiet', '--filter', 'label=com.docker.compose.project=' + project)
        if ids and all(re.fullmatch('[a-f0-9]{64}', key) for key in ids):
            result['running_count'] = len(ids)
            fields = '{{.Id}} {{.State.Pid}} {{index .Config.Labels "com.docker.compose.service"}}'
            for row in query('inspect', '--format', fields, *ids):
                identifier, pid, service = row.split()
                if identifier in ids and pid.isdecimal() and service in ('glpi', 'mailpit', 'db'):
                    try:
                        result['services'][service] = counters(identifier, pid)
                    except (OSError, KeyError, ValueError):
                        result['services'][service] = None
        elif not ids:
            result['running_count'] = 0
    except (OSError, ValueError, subprocess.SubprocessError):
        pass  # Unknown, never report a failed inspection as zero usage.
    record('containers', result)


if __name__ == '__main__':
    snapshot(*sys.argv[1:])
