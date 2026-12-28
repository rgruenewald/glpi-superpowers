"""The complete matrix must run without standalone predecessor artifacts."""
from pathlib import Path
import os
import runpy
import unittest
from unittest import mock

ROOT = Path(__file__).resolve().parents[4]
MATRIX = runpy.run_path(str(ROOT / 'scripts/release/integration-matrix.py'))


class MatrixContractTest(unittest.TestCase):
    def test_all_triggers_keep_both_supplementary_suites_without_legacy_inputs(self):
        main = MATRIX['main']
        for trigger in ('publisher', 'pre-push', 'agent'):
            env = dict(SUPERPOWERS_CI_TRIGGER=trigger, RELEASE_E2E_ALL='1',
                       SUPERPOWERS_EVIDENCE_DIR='reports', GLPI_PRIMARY='12.0.3',
                       GLPI_PRIMARY_SHA256='fixture')
            matrix = mock.Mock(return_value=23)
            inventory = mock.Mock()
            with (self.subTest(trigger=trigger), mock.patch.dict(os.environ, env, clear=True),
                  mock.patch.dict(main.__globals__, run_matrix=matrix, verify_inventory=inventory,
                                  ci_resources=mock.Mock()),
                  mock.patch('subprocess.run', side_effect=AssertionError('unexpected preflight'))):
                self.assertEqual(main(), 23)
                inventory.assert_called_once()
                matrix.assert_called_once()
                self.assertEqual(matrix.call_args.kwargs['extras'], (
                    ('superpowers-integration', ['bash', 'scripts/integration/suite.sh', '--ci']),
                    ('workspace-smoke', ['bash', 'scripts/verify/workspace-smoke.sh']),
                ))
