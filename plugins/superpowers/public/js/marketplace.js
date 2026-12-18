// GLPI 12 populates this footer from its remote catalog, not plugin_version_*.
(() => {
    const tabs = document.querySelector('#page .tab-content') || document.querySelector('#page');
    if (!tabs) return;
    const repository = 'https://github.com/rgruenewald/glpi-superpowers';
    const german = /^de(?:[-_]|$)/i.test(document.documentElement.lang);
    const links = [
        ['home-2', repository, german ? 'Projektseite' : 'Project page'],
        ['bug', repository + '/issues', 'Issue Tracker'],
        ['book', repository + '/wiki', german ? 'Dokumentation' : 'Documentation'],
    ];
    function fillMissingLinks() {
        const footer = tabs.querySelector('.marketplace.installed li.plugin[data-key="superpowers"] .footer .links');
        if (!footer) return;
        for (const [icon, href, label] of links) {
            if (footer.querySelector('a .ti-' + icon)) continue;
            const anchor = document.createElement('a');
            anchor.href = href;
            anchor.target = '_blank';
            anchor.rel = 'noopener noreferrer';
            anchor.className = 'add_tooltip';
            anchor.title = label;
            anchor.setAttribute('aria-label', label);
            const glyph = document.createElement('i');
            glyph.className = 'ti ti-' + icon;
            glyph.setAttribute('aria-hidden', 'true');
            anchor.append(glyph);
            footer.append(anchor, ' ');
        }
    }
    // Switching tabs and refreshing the installed list replaces the cards via AJAX.
    new MutationObserver(fillMissingLinks).observe(tabs, {childList: true, subtree: true});
    fillMissingLinks();
})();
