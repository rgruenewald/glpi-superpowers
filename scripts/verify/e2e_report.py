"""Match Playwright JUnit cases to the discovery shard or fixed smoke contract."""
import json
from pathlib import Path
import sys
import xml.etree.ElementTree as ET

SMOKE = [
    'Performance measures mounted controls and reuses only the current workspace preload',
    'Ticket grouping reaches the native first response after a search reset',
    'Compact worklist requires disabled queue tools and preserves ticket access',
    'Group-only ticket is unassigned in both overview and worklist',
    'Private search switches to its saved entity and limits results',
    'Readable ticket does not grant worklist access: other profile',
    'Readable ticket does not grant worklist access: workspace disabled',
    'Transfer warns about lost access and removes the ticket from recent items',
    'Transfer preserves eligible actors and status, rechecking rights after preview',
    'Native private note creates no mail or audit; accepted email survives a timeline failure',
]


def expected_cases(inventory=None, shard=None):
    if inventory is None:
        return [('workspace-smoke.spec.js', title) for title in SMOKE]
    data = json.loads(Path(inventory).read_text())
    if not 1 <= int(shard) <= len(data['shards']):
        raise ValueError('Invalid shard number')
    return [tuple(data['identities'][key]) for key in data['shards'][int(shard) - 1]]


def verify(report, expected):
    root = ET.parse(report).getroot()
    if root.tag != 'testsuites' or not expected or len(set(expected)) != len(expected):
        raise ValueError('Invalid report root or ambiguous inventory')
    if any(node.tag in ('failure', 'error', 'skipped') for node in root.iter()):
        raise ValueError('Failed or skipped Playwright case')
    cases = root.findall('./testsuite/testcase')
    if len(cases) != len(list(root.iter('testcase'))):
        raise ValueError('Unexpected Playwright report structure')
    for suite in [root, *root.findall('testsuite')]:
        if (int(suite.get('tests', '-1')) != len(list(suite.iter('testcase')))
                or any(suite.get(key) != '0' for key in ('failures', 'errors', 'skipped'))):
            raise ValueError('Inconsistent JUnit counters')
    actual = [(case.get('classname'), case.get('name')) for case in cases]
    if len(actual) != len(set(actual)) or set(actual) != set(expected):
        raise ValueError(f'JUnit inventory mismatch: expected {len(expected)}, got {len(actual)}, '
                         f'missing {len(set(expected) - set(actual))}, unexpected {len(set(actual) - set(expected))}')
    print(f'Verified {len(actual)} distinct Playwright cases')


if __name__ == '__main__':
    verify(sys.argv[1], expected_cases(*sys.argv[2:]))
