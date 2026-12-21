// Enhance the GLPI 12 reader only. The native tree, editor and article remain in place.
function initKnowledgeReader() {
    'use strict';
    const meta = document.querySelector('meta[name="superpowers-knowledge"]');
    const article = document.querySelector('[data-glpi-knowbase-article]');
    const body = article?.querySelector('[data-glpi-kb-content]');
    const tree = document.querySelector('[data-glpi-kb-aside-tree]');
    const id = article?.dataset.glpiKbItemId;
    if (!meta || document.querySelector('.sp-kb')) return;
    if (!tree || !body) {
        // GLPI loads the main aside asynchronously.
        const observer = new MutationObserver(() => {
            if (!document.querySelector('[data-glpi-kb-aside-tree]') || !document.querySelector('[data-glpi-kb-content]')) return;
            observer.disconnect();
            initKnowledgeReader();
        });
        observer.observe(document.body, { childList: true, subtree: true });
        setTimeout(() => observer.disconnect(), 15000);
        return;
    }

    if (!(Number(id) > 0)) return;
    const { labels, scope } = JSON.parse(meta.content);
    const home = tree.dataset.glpiKbRootId === id;
    const key = 'sp-kb:' + location.pathname + ':' + scope;
    const editing = () => article.querySelector('[contenteditable="true"], [data-action="save"]:not(.d-none), [data-glpi-kb-translation-alert]:not(.d-none)');
    function element(tag, classes, text) {
        const node = document.createElement(tag);
        node.className = classes;
        if (text) node.textContent = text;
        return node;
    }
    function button(label, action, classes = 'btn btn-outline-secondary') {
        const node = element('button', classes, label);
        node.type = 'button';
        node.onclick = action;
        return node;
    }
    function read(name) {
        try { return JSON.parse(sessionStorage.getItem(key + name)); } catch { return null; }
    }
    function save(name, value) {
        try { sessionStorage.setItem(key + name, JSON.stringify(value)); } catch { /* Optional tab history. */ }
    }
    // Only use links and titles currently returned by GLPI. Never persist article text.
    function entries(root) {
        return Array.from(root.querySelectorAll('li[data-glpi-kb-article-id]'), row => {
            if (row.dataset.glpiKbFavoriteCurrent === 'pending') return null;
            const title = row.querySelector('[data-glpi-kb-article-title]');
            const href = title?.closest('a')?.getAttribute('href');
            if (!href) return null;
            const url = new URL(href, location.href);
            if (url.origin !== location.origin) return null;
            const excerpt = row.querySelector('[data-glpi-kb-search-result-excerpt]');
            return { id: row.dataset.glpiKbArticleId, title: title.textContent.trim(), href: url.href,
                excerpt: excerpt?.textContent.trim() || '' };
        }).filter(Boolean);
    }
    function link(item, classes) {
        const a = element('a', classes, item.title);
        a.href = item.href;
        return a;
    }

    const panel = element('section', 'sp-kb');
    const bar = element('div', 'sp-kb-bar');
    const input = element('input', 'form-control');
    input.type = 'search';
    input.autocomplete = 'off';
    input.placeholder = labels.placeholder;
    input.setAttribute('aria-label', labels.placeholder);
    const close = button(labels.close, clear);
    const collapse = document.querySelector('[data-glpi-kb-aside-collapse]');
    const expand = document.querySelector('[data-glpi-kb-aside-expand]');
    const toggle = button(labels.tree, () => {
        (collapse.getAttribute('aria-expanded') === 'true' ? collapse : expand).click();
    });
    if (home) panel.append(element('h2', 'mb-3', labels.help));
    const back = button(labels.back, () => {
        input.value = previous.query;
        input.focus();
        search();
    }, 'btn btn-link px-0');
    const previous = read(':return');
    back.hidden = previous?.id !== id || !previous?.query;
    bar.append(back, input, close);
    if (collapse && expand) {
        const updateToggle = () => toggle.setAttribute('aria-expanded', collapse.getAttribute('aria-expanded'));
        updateToggle();
        new MutationObserver(updateToggle).observe(collapse, { attributeFilter: ['aria-expanded'] });
        bar.append(toggle);
    }
    const shortcuts = element('div', 'sp-kb-shortcuts');
    const results = element('div', 'sp-kb-results');
    const status = element('div', 'small text-muted');
    status.setAttribute('role', 'status');
    const list = element('div', 'sp-kb-list');
    const preview = element('div', 'sp-kb-preview');
    const more = button(labels.more, () => search(next));
    results.append(status, list, preview, more);
    panel.append(bar, shortcuts, results);
    article.before(panel);

    const recent = read(':recent');
    const ids = Array.isArray(recent) ? recent : [];
    if (!home && !editing()) save(':recent', [id, ...ids.filter(value => value !== id)].slice(0, 6));
    function group(title, items, icon) {
        if (!items.length) return;
        const section = element('section', '');
        const heading = element('h3', 'h4', title);
        heading.prepend(element('i', 'ti ti-' + icon + ' me-2'));
        section.append(heading);
        for (const item of items) section.append(link(item, 'sp-kb-link'));
        shortcuts.append(section);
    }
    function refresh() {
        const items = entries(tree.querySelector('.kb-tree') || tree).filter(item => item.id !== id);
        const favorites = document.querySelector('[data-glpi-kb-aside-favorites]');
        shortcuts.replaceChildren();
        const pinned = favorites ? entries(favorites).slice(0, 6) : [];
        const viewed = ids.map(value => items.find(item => item.id === value)).filter(Boolean);
        const used = new Set([...pinned, ...viewed].map(item => item.id));
        group(labels.favorites, pinned, 'star');
        group(labels.recent, viewed, 'history');
        group(labels.browse, items.filter(item => !used.has(item.id)).slice(0, 6), 'book');
    }
    if (home) {
        refresh();
        const favorites = document.querySelector('[data-glpi-kb-aside-favorites]');
        if (favorites) new MutationObserver(refresh).observe(favorites, {
            childList: true, subtree: true, attributeFilter: ['data-glpi-kb-favorite-current'],
        });
    }

    let timer, pending, next;
    function reset() {
        clearTimeout(timer);
        pending?.abort();
        next = null;
        more.hidden = true;
        list.replaceChildren();
        preview.replaceChildren();
        status.textContent = '';
        const active = Boolean(input.value.trim());
        close.hidden = results.hidden = !active;
        shortcuts.hidden = !home || active;
        back.hidden = active || previous?.id !== id || !previous?.query;
        article.classList.toggle('sp-kb-searching', active);
    }
    function clear() {
        input.value = '';
        if (history.state?.spKnowledge) history.replaceState({ ...history.state, spKnowledge: null }, '');
        reset();
        input.focus();
    }
    function addResult(item) {
        const select = () => {
            list.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed', 'false');
            row.setAttribute('aria-pressed', 'true');
            const open = link(item, 'btn btn-primary');
            open.textContent = labels.open;
            open.onclick = () => {
                save(':return', { id: item.id, query: input.value });
                // Restore this search on browser Back without exposing the query in the URL.
                history.replaceState({ ...history.state, spKnowledge: { key, query: input.value } }, '');
            };
            preview.replaceChildren(element('small', 'text-muted', labels.preview),
                element('h3', 'mt-2', item.title), element('p', '', item.excerpt), open);
        };
        const row = button(item.title, select, 'sp-kb-hit');
        row.setAttribute('aria-pressed', 'false');
        row.onfocus = select;
        row.onkeydown = event => {
            if (event.key === 'Enter') {
                event.preventDefault();
                preview.querySelector('a').click();
            }
        };
        list.append(row);
        if (list.firstChild === row || (item.id === previous?.id && input.value === previous.query)) select();
    }
    async function search(offset = null) {
        if (offset === null) reset();
        if (!input.value.trim()) return;
        const request = new AbortController();
        pending = request;
        more.hidden = true;
        status.textContent = labels.search + ' …';
        const params = new URLSearchParams({ contains: input.value.trim(), current_id: id });
        if (offset !== null) params.set('offset', offset);
        try {
            const response = await fetch(window.CFG_GLPI.root_doc + '/Knowbase/Aside/Search?' + params,
                { signal: request.signal, redirect: 'error' });
            if (!response.ok) throw new Error();
            const template = document.createElement('template');
            template.innerHTML = await response.text();
            if (request.signal.aborted) return;
            entries(template.content).forEach(addResult);
            next = template.content.querySelector('[data-glpi-kb-aside-search-next-offset]')?.dataset.glpiKbAsideSearchNextOffset;
            more.hidden = !next;
            status.textContent = list.childElementCount ? labels.results + ': ' + list.childElementCount + (next ? '+' : '') : labels.empty;
        } catch {
            if (request.signal.aborted) return;
            status.textContent = labels.error;
            more.hidden = !offset;
        }
    }
    input.oninput = () => {
        reset();
        if (input.value.trim()) timer = setTimeout(search, 300);
    };
    panel.onkeydown = event => {
        if (event.isComposing) return;
        if (event.key === 'Escape') clear();
        else if (event.target === input && event.key === 'Enter') {
            event.preventDefault();
            if (list.firstChild) list.firstChild.focus();
            else search();
        } else if (['ArrowDown', 'ArrowUp'].includes(event.key) && (event.target === input || list.contains(event.target))) {
            event.preventDefault();
            const down = event.key === 'ArrowDown';
            const target = event.target === input ? (down ? list.firstChild : list.lastChild)
                : (down ? event.target.nextElementSibling : event.target.previousElementSibling);
            target?.focus();
        }
    };
    reset();
    const restored = history.state?.spKnowledge;
    if (restored?.key === key && typeof restored.query === 'string') {
        input.value = restored.query;
        search();
    }

    const footer = article.querySelector('.kb-documents-footer');
    const tabs = footer?.querySelectorAll('#kb-documents-tab-btn, #kb-items-tab-btn');
    if (tabs?.length && !footer.querySelector('#kb-children-tab-btn')
        && [...tabs].every(tab => tab.querySelector('.badge')?.textContent.trim() === '0')) {
        const files = button(labels.files, () => {
            footer.hidden = !footer.hidden;
            files.setAttribute('aria-expanded', String(!footer.hidden));
        }, 'btn btn-link px-0 mt-3 align-self-start sp-kb-files');
        footer.before(files);
        footer.hidden = true;
        files.setAttribute('aria-expanded', 'false');
    }
    if (home && !body.textContent.trim() && !body.children.length) article.classList.add('sp-kb-empty');
    function syncMode() {
        panel.hidden = Boolean(editing());
        if (panel.hidden) {
            input.value = '';
            reset();
            if (footer) footer.hidden = false;
            article.querySelector('.sp-kb-files')?.remove();
        }
    }
    new MutationObserver(syncMode).observe(article, { attributes: true, subtree: true, attributeFilter: ['class', 'contenteditable'] });
    syncMode();

    // Keep image controls outside the rich text so they cannot enter the editor.
    function enlarge(img) {
        const dialog = element('dialog', 'sp-kb-image');
        const image = new Image();
        image.alt = img.alt;
        image.src = img.currentSrc || img.src;
        dialog.setAttribute('aria-label', img.alt || labels.zoom);
        dialog.append(button(labels.close, () => dialog.close(), 'btn btn-secondary'), image);
        dialog.onclose = () => dialog.remove();
        dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
        document.body.append(dialog);
        dialog.showModal();
    }
    body.addEventListener('click', event => {
        if (!editing() && event.target.matches('img') && !event.target.closest('a,button')) enlarge(event.target);
    });
    for (const img of body.querySelectorAll('img:not(a img, button img)')) {
        const action = button(labels.zoom + (img.alt ? ': ' + img.alt : ''), () => enlarge(img), 'btn btn-link sp-kb-zoom');
        body.after(action);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initKnowledgeReader, { once: true });
} else {
    initKnowledgeReader();
}
