"""Negative controls for disposable stack and execution evidence."""
import io
import json
from pathlib import Path
import runpy
import tempfile
import unittest
import xml.etree.ElementTree as ET

VERIFY = Path(__file__).resolve().parents[4] / 'scripts/verify'
reports = runpy.run_path(str(VERIFY / 'e2e_report.py'))
describe = runpy.run_path(str(VERIFY / 'stack_failure.py'))['describe']


def report(cases):
    counts = dict(tests=str(len(cases)), skipped='0', errors='0', failures='0')
    root = ET.Element('testsuites', counts)
    suite = ET.SubElement(root, 'testsuite', counts)
    for filename, title in cases:
        ET.SubElement(suite, 'testcase', classname=filename, name=title)
    return root


class ExecutionTests(unittest.TestCase):
    def check_inventory(self, expected):
        def check(root):
            reports['verify'](io.BytesIO(ET.tostring(root)), expected)
        check(report(expected[::-1]))
        for cases in (expected[:-1], expected + [expected[0]], expected[:-1] + [expected[0]],
                      expected[:-1] + [('other.js', expected[-1][1])], []):
            with self.assertRaises(ValueError):
                check(report(cases))
        for tag in ('skipped', 'failure', 'error'):
            root = report(expected)
            ET.SubElement(root.find('./testsuite/testcase'), tag)
            with self.assertRaises(ValueError):
                check(root)
        for key in ('skipped', 'tests', 'failures', 'errors'):
            root = report(expected)
            root.set(key, '1')
            with self.assertRaises(ValueError):
                check(root)
        with self.assertRaises(ET.ParseError):
            reports['verify'](io.BytesIO(b'<testsuites>'), expected)

    def test_workspace_contract(self):
        expected = reports['expected_cases']()
        self.assertEqual(len(expected), 10)
        self.assertIn(('workspace-smoke.spec.js',
                       'Performance measures mounted controls and reuses only the current workspace preload'), expected)
        self.assertIn(('workspace-smoke.spec.js',
                       'Ticket grouping reaches the native first response after a search reset'), expected)
        self.assertIn(('workspace-smoke.spec.js',
                       'Compact worklist requires disabled queue tools and preserves ticket access'), expected)
        self.check_inventory(expected)

    def test_only_selected_shard_may_run(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'inventory.json'
            path.write_text(json.dumps({'shards': [['a'], ['b', 'c']], 'identities': {
                'a': ['a.js', 'one'], 'b': ['b.js', 'one'], 'c': ['b.js', 'two']}}))
            expected = reports['expected_cases'](path, '2')
            self.assertEqual(expected, [('b.js', 'one'), ('b.js', 'two')])
            self.check_inventory(expected)
            with self.assertRaises(ValueError):
                reports['expected_cases'](path, '0')

    def test_only_allowlisted_startup_evidence(self):
        rows = [dict(Service='glpi', State='running', Health='unhealthy', Command='private'),
                dict(Service='db', State='private', Health='private'),
                dict(Service='private', State='running', Health='healthy')]
        message = describe('private: unhealthy', '\n'.join(map(json.dumps, rows)))
        self.assertNotIn('private', message)
        self.assertIn('healthcheck', message)
        self.assertIn('glpi=running/unhealthy', message)
        self.assertIn('db=unknown/none', message)
        self.assertIn('mailpit=missing', message)
        self.assertIn('network-overlap', describe('Pool overlaps with other one', None))
        self.assertIn('glpi=unavailable', describe('private', None))

    def test_network_pool_exhaustion_is_not_a_subnet_collision(self):
        exhausted = describe(
            'private: could not find an available, non-overlapping IPv4 '
            'address pool among the defaults to assign to the network', None)
        self.assertIn('failed: network-pool;', exhausted)
        self.assertNotIn('private', exhausted)

    def test_proxy_timeout_is_distinct_without_exposing_log(self):
        proxy = describe('private: Timed out proxy starting the userland proxy', None)
        self.assertIn('failed: docker-proxy-timeout;', proxy)
        self.assertNotIn('private', proxy)
        self.assertIn('failed: timeout;', describe('operation timed out', None))
