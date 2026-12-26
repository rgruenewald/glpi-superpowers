"""Emit only bounded, allowlisted Compose state before disposable cleanup."""
import json
from pathlib import Path
import subprocess
import sys


def describe(log, output):
    reason = 'unknown'
    for term, label in [('could not find an available, non-overlapping ipv4 address pool', 'network-pool'),
                        ('address pools', 'network-pool'), ('overlap', 'network-overlap'),
                        ('port is already allocated', 'port-conflict'), ('no space left', 'storage'),
                        ('timed out proxy starting the userland proxy', 'docker-proxy-timeout'),
                        ('unhealthy', 'healthcheck'), ('timeout', 'timeout'), ('timed out', 'timeout'),
                        ('failed to build', 'build'), ('pull access denied', 'image-pull')]:
        if term in log.lower():
            reason = label
            break
    services = dict.fromkeys(('db', 'glpi', 'mailpit'), 'missing')
    if output is None:
        services = dict.fromkeys(services, 'unavailable')
    else:
        for line in output.splitlines():
            row = json.loads(line)
            if row['Service'] not in services:
                continue
            state = row['State']
            health = row['Health']
            if state not in ('running', 'exited', 'dead', 'created', 'paused', 'restarting', 'removing'):
                state = 'unknown'
            if health not in ('healthy', 'unhealthy', 'starting'):
                health = 'none'
            services[row['Service']] = state + '/' + health
    return 'Disposable stack startup failed: ' + reason + '; ' + ', '.join(
        name + '=' + value for name, value in services.items())


def main(logfile, context, project):
    log = Path(logfile).read_text(errors='replace')
    try:
        result = subprocess.run(['docker', '--context', context, 'compose', '-p', project,
                                 'ps', '--all', '--format', 'json'], check=True, timeout=10,
                                capture_output=True, text=True)
        message = describe(log, result.stdout)
    except (OSError, subprocess.SubprocessError, ValueError, KeyError, TypeError):
        message = describe(log, None)
    print(message, file=sys.stderr)


if __name__ == '__main__':
    main(*sys.argv[1:])
