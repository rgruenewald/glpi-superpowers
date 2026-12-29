"""Share release discovery between two existing contract workers."""
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
# Archive builds use private output trees. Leave process/signal tests together.
ARCHIVE_MODULES = {'test_release', 'test_package_handoff'}


def cases(suite):
    for item in suite:
        if isinstance(item, unittest.TestSuite):
            yield from cases(item)
        else:
            yield item


def partition(suite):
    groups = {'archive': unittest.TestSuite(), 'release': unittest.TestSuite()}
    for case in cases(suite):
        group = 'archive' if type(case).__module__ in ARCHIVE_MODULES else 'release'
        groups[group].addTest(case)
    return groups


if __name__ == '__main__':
    loader = unittest.TestLoader()
    suite = loader.discover(str(ROOT / 'plugins/superpowers/tests/release'))
    if loader.errors:
        sys.exit('\n'.join(loader.errors))
    selected = partition(suite)[sys.argv[1]]
    if not selected.countTestCases():
        sys.exit('Empty release test partition')
    result = unittest.TextTestRunner(verbosity=2, durations=10).run(selected)
    sys.exit(not result.wasSuccessful())
