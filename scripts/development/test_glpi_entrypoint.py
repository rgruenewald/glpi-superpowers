"""Exercise the entrypoint's migration branch without starting a database."""
import subprocess
import unittest
from pathlib import Path


class DatabaseUpdateTest(unittest.TestCase):
    def test_only_success_allows_startup_with_an_existing_schema(self):
        entrypoint = Path(__file__).resolve().parents[2] / 'docker/glpi/docker-entrypoint.sh'
        source = entrypoint.read_text()
        # Use the actual shell options and migration block. No host setup or services.
        options = next(line for line in source.splitlines() if line.startswith('set -'))
        migration = source[source.index('if [ "${glpi_schema_exists}" != "0" ]; then'):
                           source.index('# Configure GLPI core SMTP')]
        probe = options + '''
php() {
    echo "$2"
    return "$status"
}
''' + migration + '\necho started\n'
        for schema, status in [('0', 5), *(('1', code) for code in (0, 1, 2, 3, 4, 5, 127))]:
            with self.subTest(schema=schema, status=status):
                result = subprocess.run(['/bin/bash', '-s'], input=probe, text=True, timeout=5,
                                        env={'glpi_schema_exists': schema, 'status': str(status)},
                                        capture_output=True)
                expected = status if schema == '1' else 0
                self.assertEqual(result.returncode, expected, result.stderr)
                events = ['db:update'] if schema == '1' else []
                if expected == 0:
                    events.append('started')
                self.assertEqual(result.stdout.splitlines(), events)
