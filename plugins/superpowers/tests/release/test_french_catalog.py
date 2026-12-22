"""Check the actual runtime catalog, not just the presence of the source file."""
import gettext
import re
import unittest
from pathlib import Path


LOCALES = Path(__file__).resolve().parents[2] / 'locales'


class FrenchCatalogTest(unittest.TestCase):
    def test_runtime_catalog(self):
        catalog = LOCALES / 'fr_FR.mo'
        self.assertEqual(catalog.read_bytes(), (LOCALES / 'superpowers.fr.mo').read_bytes())
        with catalog.open('rb') as stream:
            french = gettext.GNUTranslations(stream)
        with (LOCALES / 'en_GB.mo').open('rb') as stream:
            english = gettext.GNUTranslations(stream)
        self.assertEqual(english._catalog.keys(), french._catalog.keys())
        placeholders = re.compile(r'%(?:[0-9]+\$)?[sd]')
        for key, translation in french._catalog.items():
            if key:
                self.assertTrue(translation.strip(), key)
                self.assertCountEqual(placeholders.findall(english._catalog[key]),
                                      placeholders.findall(translation), key)
        self.assertEqual('Résolu', french.gettext('Solved'))
        for count, expected in [(0, 'Courriel envoyé'), (1, 'Courriel envoyé'), (2, 'Courriels envoyés')]:
            self.assertEqual(expected, french.ngettext('Sent email', 'Sent emails', count))
