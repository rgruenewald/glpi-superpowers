import json
from pathlib import Path
import runpy
import tempfile
import unittest

report = runpy.run_path(str(Path(__file__).resolve().parents[4] / 'scripts/ci-history.py'))


class HistoryTest(unittest.TestCase):
    def test_comparability_and_failure_accounting(self):
        base = dict(status='passed', exit_code=0, source_unchanged=True, duration_seconds=10,
                    source_sha256='a', toolchain_sha256='b', tools={'node': '1'}, host={'cpus': 4},
                    mode='all', gate_jobs=3, integration_jobs=4, integration_shards=2,
                    screenshots=False, custom_candidate=False, custom_chromium=False)
        variants = [{}, {'duration_seconds': 14}, {'integration_shards': 4}, {'host': None},
                    {'host': None}, {'mode': 'integration'}, {'source_sha256': 'other'},
                    {'status': 'failed', 'timings': [{'step': 'security', 'exit_code': 1}]},
                    {'source_unchanged': False}, {'status': 'running'}, {'duration_seconds': -1}]
        with tempfile.TemporaryDirectory() as root:
            paths = []
            for i, changes in enumerate(variants):
                path = Path(root) / str(i) / 'summary.json'
                path.parent.mkdir()
                path.write_text(json.dumps(base | changes))
                paths.append(path)
            result = report['history'](paths + paths)
        self.assertEqual(result['runs'], {'passed': 7, 'failed': 1, 'incomplete': 2, 'invalid': 1})
        self.assertEqual(result['failed_steps'], {'security': 1})
        self.assertEqual(len(result['successful_groups']), 6)
        self.assertEqual(result['successful_groups'][0]['seconds']['wall'],
                         {'n': 2, 'median': 12, 'mad': 2, 'p90': 14})

    def test_screenshots_and_untracked_inputs_are_not_pooled(self):
        base = dict(status='passed', exit_code=0, source_unchanged=True, duration_seconds=10,
                    source_sha256='a', toolchain_sha256='b', tools={'node': '1'}, host={'cpus': 4},
                    mode='all', gate_jobs=3, integration_jobs=4, integration_shards=2)
        regular = base | dict(screenshots=False, custom_candidate=False, custom_chromium=False)
        variants = [regular, regular | {'screenshots': True}, base,
                    regular | {'custom_candidate': True}, regular | {'custom_chromium': True}]
        with tempfile.TemporaryDirectory() as root:
            paths = []
            for i, run in enumerate(variants * 2):
                path = Path(root) / str(i) / 'summary.json'
                path.parent.mkdir()
                path.write_text(json.dumps(run))
                paths.append(path)
            groups = report['history'](paths)['successful_groups']
        self.assertEqual(sorted(g['seconds']['wall']['n'] for g in groups), [1] * 6 + [2, 2])

    def test_last_finisher_not_longest_stack_and_no_nested_double_count(self):
        run = dict(duration_seconds=25, integration_shards=1, timings=[
            dict(step=name, started_monotonic_ns=start * 10**9, duration_seconds=duration)
            for name, start, duration in [('integration-12.0.3', 0, 20), ('workspace-smoke', 1, 5),
                                         ('superpowers-integration', 16, 7), ('integration-matrix', 0, 24)]],
            phases=[dict(step='suite/on/settings', duration_seconds=2)],
            containers=[{'step': str(i), 'services': {}} for i in range(3)])
        values, last = report['measures'](run)
        self.assertEqual(last, 'superpowers-integration')
        self.assertEqual(values['wall'], 25)
        self.assertNotIn('glpi_db_cpu', values)
        self.assertNotIn('largest_glpi_db_peak_bytes', values)
        self.assertEqual(values['phases/suite/on/settings'], 2)
        for stack in run['containers']:
            stack['services'] = {name: dict(cpu_seconds=2, memory_peak_bytes=10)
                                 for name in ('db', 'glpi', 'mailpit')}
        run['timings'][-1]['host_psi_some_seconds'] = {'cpu': 3}
        complete, _ = report['measures'](run)
        self.assertEqual(complete['matrix_psi/cpu'], 3)
        self.assertNotIn('container_cpu', complete)
        self.assertNotIn('largest_service_peak_bytes', complete)
        self.assertEqual(complete['glpi_db_cpu'], 12)
        self.assertEqual(complete['largest_glpi_db_peak_bytes'], 10)
        # Mailpit may have a new cgroup after SMTP outage tests.
        for snapshot in (None, dict(cpu_seconds=999, memory_peak_bytes=999)):
            run['containers'][0]['services']['mailpit'] = snapshot
            self.assertEqual(report['measures'](run)[0], complete)
        upgraded = run | {
            'timings': run['timings'] + [dict(step=name, started_monotonic_ns=20 * 10**9, duration_seconds=duration)
                                         for name, duration in [('upgrade-211', 5), ('upgrade-211-defaults', 2)]],
            'containers': run['containers'] + [dict(step=name, services=stack['services'])
                                               for name in ('upgrade-211', 'upgrade-211-defaults')],
        }
        values, last = report['measures'](upgraded)
        self.assertEqual(last, 'upgrade-211')
        self.assertNotIn('glpi_db_cpu', values)
        self.assertNotIn('largest_glpi_db_peak_bytes', values)
        run['containers'][1]['services']['db'] = None
        partial, _ = report['measures'](run)
        self.assertNotIn('glpi_db_cpu', partial)
        self.assertNotIn('largest_glpi_db_peak_bytes', partial)
