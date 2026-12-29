#!/usr/bin/env python3
"""Monotonic step time, waited-for child usage and concurrent host pressure."""
import json
import sys
import time


def pressure():
    totals = {}
    for kind in ('cpu', 'memory', 'io'):
        try:
            with open(f'/proc/pressure/{kind}', encoding='ascii') as stream:
                line = stream.readline()
            totals[kind] = int(line.split('total=')[1])
        except (OSError, IndexError, ValueError):
            pass  # PSI is optional, not zero when unavailable.
    return totals


def build_cache(step):
    import re
    from ci_resources import record

    # Only RUN/COPY/ADD vertices. Metadata, pulls and exports aren't misses.
    layers = {}
    legacy = None
    for line in sys.stdin.buffer:
        sys.stdout.buffer.write(line)
        if line.startswith(b'Step '):
            legacy = re.match(rb'Step (\d+)/\d+ : (RUN|COPY|ADD) ', line)
            if legacy:
                layers[legacy[1]] = None
        elif legacy and re.match(rb'^ ---> (Using cache|[a-f0-9]{12,64})\s*$', line):
            layers[legacy[1]] = b'Using cache' in line
            legacy = None
        match = re.match(rb'^#(\d+) \[.*?\] (RUN|COPY|ADD) ', line)
        if match:
            layers[match[1]] = None
        result = re.match(rb'^#(\d+) (CACHED|DONE)\b', line)
        if result and result[1] in layers:
            layers[result[1]] = result[2] == b'CACHED'
    record('build_cache', {'step': step, 'hits': list(layers.values()).count(True),
                           'executed': list(layers.values()).count(False), 'vertices': len(layers)})


def main():
    if sys.argv[1] == 'build-cache':
        build_cache(sys.argv[2])
        return 0
    # Every timed command starts a separate clock probe. Only the EXIT
    # process needs resource accounting and the evidence writer's imports.
    if sys.argv[1:] == ['start']:
        print(json.dumps([time.monotonic_ns(), pressure()]))
        return 0

    import resource
    from ci_resources import record

    name, stamp, code = sys.argv[1:]
    started, before = json.loads(stamp)
    elapsed = (time.monotonic_ns() - started) / 1_000_000_000
    usage = resource.getrusage(resource.RUSAGE_CHILDREN)
    print(f'TIMING {name}: {elapsed:.3f}s (exit {code})', file=sys.stderr, flush=True)
    record('timings', {
        'step': name, 'started_monotonic_ns': started, 'duration_seconds': elapsed, 'exit_code': int(code),
        'child_user_seconds': usage.ru_utime, 'child_system_seconds': usage.ru_stime,
        'largest_child_rss_kib': usage.ru_maxrss if sys.platform.startswith('linux') else None,
        'host_psi_some_seconds': {kind: (total - before[kind]) / 1_000_000
                                  for kind, total in pressure().items() if kind in before},
    })
    return int(code)


if __name__ == '__main__':
    sys.exit(main())
