#!/usr/bin/env python3
"""Read private CI summaries only. Never reuse results as gate approval."""
import argparse
from collections import Counter, defaultdict
import json
import math
from pathlib import Path
from statistics import median


GROUP = ('source_sha256', 'toolchain_sha256', 'tools', 'host', 'mode',
         'gate_jobs', 'integration_jobs', 'integration_shards',
         'screenshots', 'custom_candidate', 'custom_chromium')


def stats(values):
    ordered = sorted(values)
    center = median(ordered)
    return {'n': len(values), 'median': center, 'p90': ordered[math.ceil(.9 * len(values)) - 1],
            'mad': median(abs(x - center) for x in ordered)}


# Old summaries include predecessor stacks. Keep their timings separate from
# current runs even though those stacks are no longer scheduled.
def stack_name(name):
    return name in ('superpowers-integration', 'workspace-smoke', 'upgrade-211', 'upgrade-211-defaults') or (
        name.startswith('integration-') and name[12:13].isdigit())


def measures(run):
    # Durations overlap. Only sum CPU counters from distinct service containers.
    result = {'wall': run['duration_seconds']}
    stacks = []
    for section in ('timings', 'phases'):
        for entry in run.get(section, []):
            label = entry['step']
            key = section + '/' + label
            result[key] = result.get(key, 0) + entry['duration_seconds']
            if label == 'integration-matrix':
                for resource, seconds in entry.get('host_psi_some_seconds', {}).items():
                    if seconds is not None:
                        result['matrix_psi/' + resource] = seconds
            if section == 'timings' and stack_name(label):
                stacks.append(entry)
    last = None
    expected = run.get('integration_shards', 0) + 2 + sum(s['step'].startswith('upgrade-211') for s in stacks)
    if len(stacks) == expected and all('started_monotonic_ns' in s for s in stacks):
        last = max(stacks, key=lambda s: s['started_monotonic_ns'] / 1e9 + s['duration_seconds'])['step']
    containers = run.get('containers', [])
    # A full upgrade restarts GLPI, so even a final snapshot would be incomplete.
    if 'upgrade-211' not in {s['step'] for s in stacks} and containers and len(containers) == len({item['step'] for item in containers}) == expected:
        # SMTP outage tests restart Mailpit and can reset its cgroup counters.
        services = [item['services'].get(name) for item in containers for name in ('db', 'glpi')]
        if all(service and service.get('cpu_seconds') is not None for service in services):
            result['glpi_db_cpu'] = sum(service['cpu_seconds'] for service in services)
        if all(service and service.get('memory_peak_bytes') is not None for service in services):
            result['largest_glpi_db_peak_bytes'] = max(service['memory_peak_bytes'] for service in services)
    if 'reservations' in run:
        waits = [item['queue_seconds'] for item in run['reservations'] if item['resource'] == 'stack']
        if waits:
            result['max_stack_queue'] = max(waits)
    if not all(math.isfinite(v) and v >= 0 for v in result.values()):
        raise ValueError('Invalid measurement')
    return result, last


def history(paths):
    groups = defaultdict(list)
    counts, failures, signatures = Counter(), Counter(), Counter()
    for path in sorted(set(paths)):
        try:
            run = json.loads(path.read_text())
            status = run['status']
            if status == 'passed' and run.get('source_unchanged') is True and run.get('exit_code') == 0:
                group = {key: run.get(key) for key in GROUP}
                group['upgrade_steps'] = sorted(t['step'] for t in run.get('timings', [])
                                                if t['step'].startswith('upgrade-211'))
                # Legacy metadata and external inputs cannot establish comparability.
                if (any(value is None for value in group.values())
                        or group['custom_candidate'] or group['custom_chromium']):
                    group['unmatched'] = path.parent.name + ':' + str(counts['passed'])
                sample = measures(run)
                groups[json.dumps(group, sort_keys=True)].append(sample)
            elif status == 'failed':
                failed = {t['step'] for t in run.get('timings', []) if t['exit_code'] != 0}
                signature = ' + '.join(sorted(failed)) or 'unknown'
                failures.update(failed or {'unknown'})
                signatures[signature] += 1
            else:
                status = 'incomplete'
            counts[status] += 1
        except (OSError, KeyError, TypeError, ValueError, AttributeError, OverflowError):
            counts['invalid'] += 1
    output = []
    for key, runs in groups.items():
        series = defaultdict(list)
        last = Counter()
        for values, tail in runs:
            for label, seconds in values.items():
                series[label].append(seconds)
            if tail:
                last[tail] += 1
        peaks = series.pop('largest_glpi_db_peak_bytes', [])
        summary = {'group': json.loads(key), 'seconds': {k: stats(v) for k, v in series.items()},
                   'last_stack': last}
        if peaks:
            summary['largest_glpi_db_peak_bytes'] = stats(peaks)
        output.append(summary)
    return {'runs': counts, 'failed_steps': failures, 'failure_signatures': signatures,
            'successful_groups': output}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directories', nargs='*', type=Path, default=[Path('.cache/ci')],
                        help='CI roots or individual run directories')
    args = parser.parse_args()
    paths = [path.resolve() for root in args.directories for path in
             ([root / 'summary.json'] if root.name.startswith('run-') else root.glob('run-*/summary.json'))]
    if not paths:
        parser.error('No CI summaries found')
    print(json.dumps(history(paths), indent=2, sort_keys=True))
