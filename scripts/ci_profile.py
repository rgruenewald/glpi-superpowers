"""Conservative profiles for a single branch update. Never infer a previous PASS."""
import os
import re
import subprocess


HANDBOOK = re.compile(rb'(?:docs/(?:handbook|wiki)|plugins/superpowers/docs/wiki)/[A-Za-z0-9_-]+[.]md')
CATALOG = re.compile(rb'plugins/superpowers/locales/(?:superpowers[.][a-z]{2}[.](?:po|mo)|[a-z]{2}_[A-Z]{2}[.]mo)')
PHP_RUNTIME = re.compile(rb'plugins/superpowers/(?:src|inc|front|ajax)/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]+[.]php')
PHP_TEST = re.compile(rb'plugins/superpowers/tests/[A-Za-z0-9_]+Test[.]php')


# The isolated benchmark injects only ticket-timeline.js and superpowers.css
# into fixed HTML. Keep an explicit allowlist, not a generic extension rule.
# If benchmark inputs expand, review these lists before adding any paths.
NON_BENCHMARK = {
    'styles': re.compile(rb'plugins/superpowers/public/css/(?:brand-editor|branding|detail-settings|details|'
                         rb'header|knowledge|modules|navigation|overview|quick-actions|search-groups|tiles)[.]css'),
    # Keep workspace fixes and their regression tests in one impact group.
    # workspace/timeline.js is not the benchmark's public/js/ticket-timeline.js.
    'scripts': re.compile(
        rb'plugins/superpowers/(?:'
        rb'public/js/(?:locales/(?:de|es|fr|it|pt)|article-edit|autosave|brand-editor|branding|detail-settings|details|header|knowledge|'
        rb'logo|marketplace|menu-editor|modules|navigation|overview-sidebar|overview|search-groups|settings)|'
        rb'public/js/workspace/(?:compose|criteria|editor|entities|entity-picker|fields|filters|groups|menus|'
        rb'native-actions|previews|quick-actions|quick-write|results|search|timeline|toolbar|worklist)|'
        rb'tests/(?:compose-discard|compose-dock|compose-entry|compose-mailbox|detail-timeline|detail-unload|'
        rb'native-actions|quick-actions|worklist)[.]test|'
        rb'tests/e2e/(?:compose-accessibility|compose-dock|compose-preload|compose-toolbar-layout|compose|'
        rb'exclusive-creation|private-notifications|ticket-status-permissions|ticket-status|'
        rb'timeline-button-height|unified|workspace-smoke)[.]spec)[.]js'
    ),
}


def profile(base, tip):
    if not all(re.fullmatch(r'[0-9a-f]{40}(?:[0-9a-f]{24})?', oid) and oid.strip('0')
               for oid in (base, tip)):
        return 'all'
    try:
        # Only the actual commit graph is shared with the destination.
        # --no-replace-objects alone still honors local info/grafts.
        env = dict(os.environ, GIT_GRAFT_FILE=os.devnull)
        git = ['git', '--no-replace-objects', '-c', 'advice.graftFileDeprecated=false']
        subprocess.run([*git, 'merge-base', '--is-ancestor', base, tip], check=True,
                       env=env, stderr=subprocess.DEVNULL)
        raw = subprocess.check_output([*git, 'diff', '--raw', '-z', '--no-renames',
                                       '--ignore-submodules=none', '--no-ext-diff', base, tip, '--'], env=env)
    except subprocess.CalledProcessError:
        return 'all'
    # NUL delimiters keep arbitrary filenames intact. Only regular, existing
    # files may change: additions, deletions, renames and mode changes fall back.
    fields = raw.split(b'\0')
    if not raw or len(fields) % 2 != 1 or fields.pop():
        return 'all'
    if any(not entry.startswith(b':100644 100644 ') or not entry.endswith(b' M')
           for entry in fields[::2]):
        return 'all'
    paths = fields[1::2]
    if all(HANDBOOK.fullmatch(path) for path in paths):
        return 'handbook'
    for name, pattern in NON_BENCHMARK.items():
        if all(pattern.fullmatch(path) for path in paths):
            return name
    if all(CATALOG.fullmatch(path) for path in paths):
        return 'catalogs'
    if all(PHP_RUNTIME.fullmatch(path) for path in paths):
        return 'php-runtime'
    if all(PHP_TEST.fullmatch(path) for path in paths):
        return 'php-tests'
    return 'all'


if __name__ == '__main__':
    print(profile(os.environ.get('SP_PUSH_BASE', ''), os.environ.get('SP_PUSH_HEAD', '')))
