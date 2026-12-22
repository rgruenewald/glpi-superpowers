"""Check every shipped language with only Python's standard library."""
import ast
import gettext
from pathlib import Path
import re
import sys
import unittest

ROOT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(ROOT / 'scripts/verify'))
import translations as i18n


def messages(path):
    """Read our plain msgid/msgstr blocks, including multiline and plural forms."""
    result = {}
    fields = re.compile(r'^(msgid|msgid_plural|msgstr(?:\[\d+\])?) (".*"(?:\n".*")*)$', re.M)
    for block in re.split(r'\n\s*\n', path.read_text()):
        entry = {key: ''.join(ast.literal_eval(s) for s in value.splitlines()) for key, value in fields.findall(block)}
        if not entry.get('msgid'):
            continue
        key = entry['msgid']
        if key in result or 'fuzzy' in block.split('msgid ', 1)[0]:
            raise ValueError(f'{path}: duplicate or fuzzy key: {key}')
        result[key] = entry
    return result


class TranslationsTest(unittest.TestCase):
    def test_missing_count_placeholder_is_detected(self):
        expected = i18n.PLACEHOLDER.findall('%count hidden recipient(s)')
        self.assertEqual(expected, ['%count'])
        self.assertNotEqual(expected, i18n.PLACEHOLDER.findall('Versteckte Empfänger'))

    def test_browser_subsets_and_runtime_aliases(self):
        i18n.verify()

    def test_every_string_and_plural_is_compiled_with_its_placeholders(self):
        template = messages(i18n.LOCALES / 'superpowers.pot')
        for locale in i18n.LANGUAGES:
            with self.subTest(locale=locale):
                source = messages(i18n.LOCALES / f'superpowers.{locale[:2]}.po')
                self.assertEqual(template.keys(), source.keys())
                with (i18n.LOCALES / f'{locale}.mo').open('rb') as stream:
                    compiled = gettext.GNUTranslations(stream)
                self.assertEqual(compiled.plural(0), int(locale not in ('fr_FR', 'pt_BR')))
                self.assertEqual((compiled.plural(1), compiled.plural(2)), (0, 1))
                for key, entry in template.items():
                    plural = entry.get('msgid_plural')
                    self.assertEqual(plural, source[key].get('msgid_plural'), key)
                    for i, original in enumerate([key, plural] if plural else [key]):
                        text = source[key][f'msgstr[{i}]' if plural else 'msgstr']
                        self.assertTrue(text.strip(), key)
                        self.assertEqual(text, compiled._catalog.get((key, i) if plural else key), key)
                        self.assertCountEqual(i18n.PLACEHOLDER.findall(original), i18n.PLACEHOLDER.findall(text), key)

    def test_php_and_twig_literals_have_catalog_entries(self):
        template = messages(i18n.LOCALES / 'superpowers.pot')
        literal = re.compile(r"(?:__|_n)\(\s*'((?:[^'\\]|\\.)*)'\s*,(?:\s*'[^']+'\s*,[^,]+,)?\s*'superpowers'")
        for folder in ('src', 'front', 'ajax', 'inc', 'templates'):
            for path in (i18n.PLUGIN / folder).rglob('*'):
                if path.suffix in ('.php', '.twig'):
                    for key in literal.findall(path.read_text()):
                        self.assertIn(key.replace("\\'", "'"), template, str(path))

    def test_handbook_topics_and_language_switches(self):
        wiki = i18n.PLUGIN / 'docs/wiki'
        german = {'User-Guide': 'Benutzerhandbuch', 'Administrator-Guide': 'Administratorhandbuch',
                  'Troubleshooting': 'Fehlerbehebung', 'Version-Notes': 'Versionshinweise'}
        indexes = [(ROOT / 'docs/handbook' / name).read_text() for name in ('Home.md', '_Sidebar.md')]
        topics = {page.stem[:-3] for page in wiki.glob('*-EN.md')}
        self.assertTrue(topics)
        for topic in topics:
            slugs = {(german.get(topic, topic) if code == 'DE' else topic) + '-' + code
                     for code in ('EN', 'DE', 'FR', 'IT', 'ES', 'PT-BR')}
            for slug in slugs:
                with self.subTest(page=slug):
                    page = (wiki / (slug + '.md')).read_text()
                    for index in indexes:
                        self.assertIn('/wiki/' + slug + ')', index)
                    for other in slugs - {slug}:
                        self.assertIn('/wiki/' + other + ')', page)
                    self.assertRegex(page, r'(?m)^##? .+')
