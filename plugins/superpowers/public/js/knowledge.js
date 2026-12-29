// Enhance the GLPI 12 reader only. The native tree, editor and article remain in place.
function initKnowledgeReader() {
    'use strict';
    const meta = document.querySelector('meta[name="superpowers-knowledge"]');
    const article = document.querySelector('[data-glpi-knowbase-article]');
    const body = article?.querySelector('[data-glpi-kb-content]');
    const tree = document.querySelector('[data-glpi-kb-aside-tree]');
    const id = article?.dataset.glpiKbItemId;
    if (!meta || document.querySelector('.sp-kb')) return;
    const language = window.SuperpowersLocale || meta.dataset.locale || 'en';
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
    const { labels, scope, options = {} } = JSON.parse(meta.content);
    const enhancedSearch = options.search !== false;
    const remember = enhancedSearch && options.remember !== false;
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
    function iconButton(label, icon, action) {
        const control = button('', action, 'btn btn-icon btn-ghost-secondary');
        control.title = label;
        control.setAttribute('aria-label', label);
        control.append(element('i', 'ti ti-' + icon));
        return control;
    }
    const close = iconButton(labels.close, 'x', clear);
    const collapse = document.querySelector('[data-glpi-kb-aside-collapse]');
    const expand = document.querySelector('[data-glpi-kb-aside-expand]');
    const toggle = button(labels.tree, () => {
        (collapse.getAttribute('aria-expanded') === 'true' ? collapse : expand).click();
    });
    if (home && enhancedSearch) panel.append(element('h2', 'mb-3', labels.help));
    const back = button(labels.back, () => {
        input.value = previous.query;
        input.focus();
        search();
    }, 'btn btn-link px-0');
    function forget(name) {
        try { sessionStorage.removeItem(key + name); } catch { /* Storage may be blocked. */ }
    }
    if (!remember) {
        forget(':return');
        if (history.state?.spKnowledge) history.replaceState({ ...history.state, spKnowledge: null }, '');
    }
    const previous = remember ? read(':return') : null;
    back.hidden = previous?.id !== id || !previous?.query;
    const query = element('div', 'sp-kb-query');
    if (enhancedSearch) {
        const submit = button('', () => {
            input.focus();
            search();
        }, 'btn btn-primary');
        submit.setAttribute('aria-label', labels.search);
        submit.title = labels.search;
        submit.append(element('i', 'ti ti-search'), element('span', '', labels.search));
        query.append(input, close, submit);
        bar.append(back, query);
    }
    if (options.tree !== false && collapse && expand) {
        const updateToggle = () => toggle.setAttribute('aria-expanded', collapse.getAttribute('aria-expanded'));
        updateToggle();
        new MutationObserver(updateToggle).observe(collapse, { attributeFilter: ['aria-expanded'] });
        bar.prepend(toggle);
    }
    const shortcuts = element('div', 'sp-kb-shortcuts');
    const results = element('div', 'sp-kb-results');
    const status = element('div', 'small text-muted');
    status.setAttribute('role', 'status');
    const list = element('div', 'sp-kb-list');
    const preview = element('div', 'sp-kb-preview');
    const more = button(labels.more, () => search(next, 0));
    results.append(status, list, preview, more);
    // Keep the native header links and entity controls, and reuse the reader bar on FAQ pages.
    const header = document.querySelector('#navigationheader > .main-header');
    const nativeSearch = document.querySelector('[data-glpi-kb-aside-search-input]');
    if (enhancedSearch && nativeSearch?.value) {
        // Clear any restored sidebar filter before hiding it; otherwise GLPI hides the tree.
        input.value = nativeSearch.value;
        nativeSearch.value = '';
        nativeSearch.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (header || bar.childElementCount) {
        if (header) {
            header.querySelector(':scope > .sp-kb-bar')?.remove();
            const root = header.parentElement.querySelector('.pagination-left a[href*="/front/knowbaseitem.php"]');
            if (root) {
                const all = element('a', 'btn btn-ghost-secondary sp-kb-all', labels.allArticles);
                all.href = root.href;
                all.prepend(element('i', 'ti ti-list-search me-1'));
                all.onclick = event => {
                    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
                    forget(':filters');
                    forget(':return');
                };
                if (toggle.parentElement) toggle.after(all);
                else bar.prepend(all);
            }
            // Reuse native controls (including their handlers) after an article reload.
            const menu = header.querySelector(':scope > .sp-kb-options') || element('div', 'sp-kb-options');
            menu.append(...header.querySelectorAll(':scope > .entity-name, :scope > .is_recursive-toggle, :scope > .btn-group'));
            const management = header.querySelector('.sp-article-links a[href$="knowbaseitem.php?list=1"]');
            if (management) {
                management.querySelector('span').textContent = labels.manage;
                menu.prepend(management);
            } else if (!menu.querySelector('a[href$="knowbaseitem.php?list=1"]')) {
                // Navigation is optional. Only offer a shortcut if GLPI supplied the action.
                const nativeList = document.querySelector('.page > .secondary-bar > .container-fluid > ul.navbar-nav > li > a[href$="/front/knowbaseitem.php?list=1"]');
                if (nativeList && nativeList.origin === location.origin) {
                    const shortcut = element('a', 'sp-header-link');
                    shortcut.href = nativeList.getAttribute('href');
                    shortcut.append(element('i', 'ti ti-list-search'), element('span', '', labels.manage));
                    menu.prepend(shortcut);
                }
            }
            header.append(bar);
            if (menu.childElementCount) {
                // GLPI delegates clicks to #single-ma-action-menu [data-action]. Keep that ancestry intact.
                const native = menu.querySelector('.btn-group > #single-ma-action-menu');
                const manage = menu.querySelector('a[href$="knowbaseitem.php?list=1"]');
                const entity = menu.querySelector('.entity-name, .is_recursive-toggle');
                const group = native?.parentElement;
                if (!menu.querySelector('.sp-kb-section')) {
                    if (group || manage) {
                        menu.prepend(element('h3', 'sp-kb-section', labels.actionGroup), group || manage);
                    }
                    if (entity) entity.before(element('h3', 'sp-kb-section', labels.visibility));
                }
                const actions = iconButton(labels.actions, 'dots', null);
                actions.classList.add('sp-kb-actions');
                actions.setAttribute('aria-expanded', 'false');
                menu.id = 'sp-kb-options';
                actions.setAttribute('aria-controls', menu.id);
                menu.popover = 'auto';
                actions.popoverTargetElement = menu;
                menu.onkeydown = event => {
                    if (event.key !== 'Escape' || menu.querySelector('.dropdown-menu.show')) return;
                    event.preventDefault();
                    event.stopPropagation();
                    menu.hidePopover();
                    actions.focus();
                };
                menu.onbeforetoggle = event => {
                    const open = event.newState === 'open';
                    actions.setAttribute('aria-expanded', String(open));
                    if (!open && group && manage) group.before(manage);
                    if (open) {
                        if (native) {
                            if (manage) native.append(manage);
                            const collator = new Intl.Collator(language, { sensitivity: 'base' });
                            const items = [...native.children];
                            native.append(...items.sort((a, b) => collator.compare(a.textContent.trim(), b.textContent.trim())));
                        }
                        const rect = actions.getBoundingClientRect();
                        menu.style.maxHeight = Math.max(100, innerHeight - rect.bottom - 12) + 'px';
                        menu.style.top = rect.bottom + 4 + 'px';
                        menu.style.right = Math.max(8, innerWidth - rect.right) + 'px';
                    }
                };
                menu.onclick = event => {
                    if (event.target.closest('#single-ma-action-menu [data-action]')) menu.hidePopover();
                };
                bar.append(actions);
                header.append(menu);
            }
        } else {
            panel.append(bar);
        }
    }
    if (enhancedSearch) {
        input.classList.add('sp-kb-search');
        input.setAttribute('aria-controls', 'sp-kb-results');
        results.id = 'sp-kb-results';
    }
    if (toggle.parentElement) {
        toggle.prepend(element('i', 'ti ti-layout-sidebar me-1'));
        toggle.classList.add('sp-kb-tree');
    }
    const chips = element('div', 'sp-kb-chips');
    const notice = element('div', 'small text-muted');
    notice.setAttribute('role', 'status');
    const favorites = document.querySelector('[data-glpi-kb-aside-favorites]');
    let matches = () => true;
    if (enhancedSearch && labels.filter) {
        const filters = element('section', 'sp-kb-filters');
        filters.setAttribute('role', 'group');
        filters.setAttribute('aria-label', labels.filter);
        query.before(filters);
        panel.append(chips, notice);
        let data, pendingIndex;
        const endpoint = window.CFG_GLPI.root_doc + '/plugins/superpowers/ajax/knowledge_filters.php';
        async function fetchFilters(queryString) {
            const response = await fetch(endpoint + queryString, { redirect: 'error' });
            if (!response.ok) throw new Error();
            return response.json();
        }
        const defaults = { type: 'all', entity: '', children: true, favorite: false };
        const state = { ...defaults };
        const needsIndex = filter => ['internal', 'faq'].includes(filter?.type) || Boolean(filter?.entity);
        const hasFilters = () => needsIndex(state) || state.favorite;
        const types = element('fieldset', 'm-0 p-0 border-0');
        types.append(element('legend', 'visually-hidden', labels.kind));
        const segments = element('div', 'btn-group w-100');
        types.append(segments);
        for (const value of ['all', 'internal', 'faq']) {
            const radio = element('input', 'btn-check');
            radio.type = 'radio';
            radio.name = 'sp-kb-kind';
            radio.id = 'sp-kb-kind-' + value;
            radio.value = value;
            const label = element('label', 'btn', labels[value]);
            label.htmlFor = radio.id;
            segments.append(radio, label);
        }
        const entity = button('', null, 'btn sp-kb-entity');
        const caption = element('span', 'text-truncate', labels.anyEntity);
        entity.append(element('i', 'ti ti-stack'), caption, element('i', 'ti ti-chevron-down'));
        const picker = element('div', 'sp-kb-options sp-kb-picker');
        picker.popover = 'auto';
        entity.popoverTargetElement = picker;
        const find = element('input', 'form-control');
        find.placeholder = labels.findEntity;
        find.setAttribute('aria-label', labels.findEntity);
        find.autocomplete = 'off';
        find.autofocus = true;
        const choices = element('div', 'sp-kb-choices');
        const noEntities = element('div', 'text-muted p-2', labels.noResults);
        const children = element('input', 'form-check-input me-2');
        children.type = 'checkbox';
        const recursive = element('label', 'sp-kb-check', labels.children);
        recursive.prepend(children);
        picker.append(find, choices, noEntities, recursive);
        const favorite = iconButton(labels.onlyFavorites, 'star', () => {
            state.favorite = !state.favorite;
            apply();
        });
        const names = new Map([['', labels.anyEntity]]);
        function buildChoices(entities) {
            const byId = new Map(entities.map(item => [item.id, item]));
            const alphabet = new Intl.Collator(language, { numeric: true });
            function choice(id, name, depth, icon) {
                const row = button('', () => {
                    state.entity = id;
                    picker.hidePopover();
                    entity.focus();
                    apply();
                }, 'dropdown-item');
                row.value = id;
                row.title = name;
                row.style.paddingInlineStart = (.5 + depth * 1.1) + 'rem';
                row.append(element('i', 'ti ti-' + icon), element('span', 'text-truncate', name.split(' > ').pop()),
                    element('i', 'ti ti-check ms-auto'));
                choices.append(row);
            }
            choice('', labels.anyEntity, 0, 'stack');
            const sorted = [...entities].sort((a, b) => alphabet.compare(a.name, b.name));
            for (const item of sorted) {
                const seen = new Set([item.id]);
                let parent = item.parent;
                while (byId.has(parent) && !seen.has(parent)) {
                    seen.add(parent);
                    parent = byId.get(parent).parent;
                }
                choice(item.id, item.name, seen.size - 1, 'building');
            }
        }
        find.oninput = () => {
            const term = find.value.trim().toLocaleLowerCase();
            for (const row of choices.children) row.hidden = !row.title.toLocaleLowerCase().includes(term);
            noEntities.hidden = !!choices.querySelector('button:not([hidden])');
        };
        picker.onbeforetoggle = event => {
            if (event.newState !== 'open') return;
            if (!choices.firstChild) {
                buildChoices(data.entities);
                syncControls();
            }
            find.value = '';
            find.oninput();
            const rect = entity.getBoundingClientRect();
            picker.style.right = Math.max(8, Math.min(innerWidth - 328, innerWidth - rect.right)) + 'px';
            picker.style.top = rect.bottom + 4 + 'px';
            picker.style.maxHeight = Math.max(120, innerHeight - rect.bottom - 12) + 'px';
        };
        picker.onkeydown = event => {
            if (event.target === children) return;
            const rows = [...choices.querySelectorAll('button:not([hidden])')];
            if (event.key === 'Enter' && event.target === find) {
                event.preventDefault();
                rows[0]?.click();
            } else if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
                event.preventDefault();
                const index = rows.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1);
                (rows[index] || find).focus();
            }
        };
        function syncControls() {
            for (const radio of types.elements) radio.checked = radio.value === state.type;
            const name = names.get(state.entity);
            caption.textContent = name.split(' > ').pop();
            entity.title = labels.entity + ': ' + name;
            entity.setAttribute('aria-label', entity.title);
            for (const row of choices.children) row.setAttribute('aria-pressed', String(row.value === state.entity));
            children.checked = state.children;
            children.disabled = !state.entity;
            favorite.setAttribute('aria-pressed', String(state.favorite));
            favorite.firstChild.className = state.favorite ? 'ti ti-star-filled' : 'ti ti-star';
        }
        const resetFilters = button('', () => {
            Object.assign(state, defaults);
            apply();
            input.focus();
        }, 'btn btn-icon btn-ghost-secondary');
        resetFilters.append(element('i', 'ti ti-filter-off'));
        resetFilters.title = labels.reset;
        resetFilters.setAttribute('aria-label', labels.reset);
        const descendants = new Map();
        let pinned = new Set();
        const favoriteIds = () => new Set(favorites ? entries(favorites).map(item => item.id) : []);
        const articleRow = 'li[data-glpi-kb-article-id]';
        function filterRow(row) {
            row.classList.toggle('sp-kb-excluded', !matches(row.dataset.glpiKbArticleId));
        }
        function filterRows(root) {
            if (root.matches(articleRow)) filterRow(root);
            root.querySelectorAll(articleRow).forEach(filterRow);
        }
        function updateNotice() {
            notice.textContent = hasFilters() && !tree.querySelector(articleRow + ':not(.sp-kb-excluded), [data-glpi-kb-children-unloaded]')
                ? labels.noMatch : '';
        }
        async function apply(initial = false) {
            let indexFailed = false;
            if (!data.articles && needsIndex(state)) {
                // The first caller applies the latest shared state when the index arrives.
                if (pendingIndex) return;
                try {
                    pendingIndex = fetchFilters('?index=1');
                    data.articles = (await pendingIndex).articles;
                } catch {
                    pendingIndex = null;
                    indexFailed = true;
                    Object.assign(state, defaults, { favorite: state.favorite });
                }
            }
            syncControls();
            chips.replaceChildren();
            function chip(text, name) {
                const remove = button(text, () => {
                    state[name] = defaults[name];
                    apply();
                    input.focus();
                }, 'btn btn-sm btn-outline-secondary');
                remove.setAttribute('aria-label', labels.remove + ': ' + text);
                remove.append(element('i', 'ti ti-x ms-1'));
                chips.append(remove);
            }
            if (state.entity) chip(names.get(state.entity) + (state.children ? ' + ' + labels.children : ''), 'entity');
            if (state.favorite) chip(labels.onlyFavorites, 'favorite');
            resetFilters.hidden = !hasFilters();
            if (hasFilters()) save(':filters', state);
            else forget(':filters');
            const allowed = new Set([state.entity]);
            if (state.entity && state.children) {
                for (const parent of allowed) for (const child of descendants.get(parent) || []) allowed.add(child);
            }
            if (state.favorite) pinned = favoriteIds();
            matches = value => {
                const info = data.articles?.[value];
                return (state.type === 'all' || info?.type === state.type)
                    && (!state.entity || allowed.has(info?.entity)) && (!state.favorite || pinned.has(value));
            };
            filterRows(tree);
            if (favorites) filterRows(favorites);
            updateNotice();
            if (indexFailed) notice.textContent = labels.filterError;
            if (home) refresh();
            // The restored first page will use the new matches predicate when it arrives.
            if (initial && pending && pending === restoredRequest && !pending.signal.aborted
                && input.value.trim() === restored.query.trim()) return;
            if (input.value.trim()) search();
        }
        async function load(initial = false) {
            if (data) return;
            filters.textContent = '…';
            try {
                const stored = read(':filters');
                const index = await fetchFilters(needsIndex(stored) ? '' : '?choices=1');
                filters.replaceChildren();
                if (index.entities.length > 1) {
                    for (const { id, name } of index.entities) names.set(id, name);
                    filters.append(entity, picker);
                }
                if (index.types) filters.append(types);
                filters.append(resetFilters);
                query.after(favorite);
                if (index.types && ['internal', 'faq'].includes(stored?.type)) state.type = stored.type;
                if (index.entities.some(entry => entry.id === stored?.entity)) state.entity = stored.entity;
                state.children = stored?.children !== false;
                state.favorite = stored?.favorite === true;
                data = index;
                for (const { id, parent } of data.entities) {
                    if (!descendants.has(parent)) descendants.set(parent, []);
                    descendants.get(parent).push(id);
                }
                filters.onchange = () => {
                    state.type = types.querySelector(':checked').value;
                    state.children = children.checked;
                    apply();
                };
                // GLPI materializes collapsed branches only when the user expands them.
                new MutationObserver(records => {
                    if (!hasFilters()) return;
                    for (const record of records) {
                        for (const node of record.addedNodes) {
                            if (node.nodeType === Node.ELEMENT_NODE) filterRows(node);
                        }
                    }
                    updateNotice();
                    if (home) refresh();
                    // Preserve the first-page retry contract, never reset existing results or pagination.
                    if (pending && !pending.signal.aborted && pendingFirstQuery && input.value.trim()) search();
                }).observe(tree, {
                    childList: true, subtree: true, attributeFilter: ['data-glpi-kb-children-unloaded'],
                });
                if (favorites) new MutationObserver(() => {
                    if (!hasFilters()) return;
                    if (state.favorite) {
                        const current = favoriteIds();
                        if (current.size !== pinned.size || [...current].some(id => !pinned.has(id))) {
                            apply();
                            return;
                        }
                    }
                    filterRows(favorites);
                }).observe(favorites, {
                    childList: true, subtree: true, attributeFilter: ['data-glpi-kb-favorite-current'],
                });
                syncControls();
                resetFilters.hidden = true;
                if (stored) apply(initial);
            } catch {
                filters.replaceChildren(button(labels.filterError, () => load()));
            }
        }
        load(true);
    }
    if (home) panel.append(shortcuts);
    if (enhancedSearch) panel.append(results);
    article.before(panel);

    if (options.recent === false) forget(':recent');
    const recent = options.recent === false ? null : read(':recent');
    const ids = Array.isArray(recent) ? recent : [];
    if (options.recent !== false && !home && !editing()) save(':recent', [id, ...ids.filter(value => value !== id)].slice(0, 6));
    function group(title, items, icon) {
        if (!items.length) return;
        const section = element('section', '');
        const heading = element('h3', 'h4', title);
        heading.prepend(element('i', 'ti ti-' + icon + ' me-2'));
        section.append(heading);
        for (const item of items) section.append(link(item, 'sp-kb-link'));
        shortcuts.append(section);
    }
    let shortcutsDirty = false;
    function refresh() {
        shortcutsDirty = shortcuts.hidden;
        if (shortcutsDirty) return;
        const items = entries(tree.querySelector('.kb-tree') || tree).filter(item => item.id !== id && matches(item.id));
        shortcuts.replaceChildren();
        const pinned = options.favorites !== false && favorites ? entries(favorites).filter(item => matches(item.id)).slice(0, 6) : [];
        const viewed = ids.map(value => items.find(item => item.id === value)).filter(Boolean);
        const used = new Set([...pinned, ...viewed].map(item => item.id));
        group(labels.favorites, pinned, 'star');
        group(labels.recent, viewed, 'history');
        if (options.browse !== false) group(labels.browse, items.filter(item => !used.has(item.id)).slice(0, 6), 'book');
    }
    if (home) {
        refresh();
        if (options.favorites !== false && favorites) new MutationObserver(refresh).observe(favorites, {
            childList: true, subtree: true, attributeFilter: ['data-glpi-kb-favorite-current'],
        });
    }

    let timer, pending, pendingFirstQuery, restoredRequest, next, userSelected;
    function reset() {
        clearTimeout(timer);
        pending?.abort();
        next = null;
        userSelected = false;
        more.hidden = true;
        list.replaceChildren();
        preview.replaceChildren();
        status.textContent = '';
        const active = Boolean(input.value.trim());
        close.hidden = results.hidden = !active;
        shortcuts.hidden = !home || active;
        if (!shortcuts.hidden && shortcutsDirty) refresh();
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
        const select = event => {
            if (event) userSelected = true;
            list.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed', 'false');
            row.setAttribute('aria-pressed', 'true');
            const open = link(item, 'btn btn-primary');
            open.textContent = labels.open;
            open.onclick = () => {
                if (!remember) return;
                save(':return', { id: item.id, query: input.value });
                // Restore this search on browser Back without exposing the query in the URL.
                history.replaceState({ ...history.state, spKnowledge: { key, query: input.value } }, '');
            };
            preview.replaceChildren(element('small', 'text-muted', labels.preview),
                element('h3', 'mt-2', item.title), element('p', '', item.excerpt), open);
            return open;
        };
        const row = button(item.title, select, 'sp-kb-hit');
        row.setAttribute('aria-pressed', 'false');
        row.onfocus = select;
        row.onkeydown = event => {
            if (event.key === 'Enter') {
                event.preventDefault();
                if (list.contains(row)) select(event).click();
            }
        };
        list.append(row);
        if (list.firstChild === row || (!userSelected && item.id === previous?.id && input.value === previous.query)) select();
    }
    async function search(offset = null, skip = 0) {
        if (offset === null) reset();
        const term = input.value.trim();
        if (!term) return;
        const request = new AbortController();
        pending = request;
        pendingFirstQuery = offset === null ? term : null;
        more.hidden = true;
        status.textContent = labels.search + ' …';
        const params = new URLSearchParams({ contains: term, current_id: id });
        if (offset !== null) params.set('offset', offset);
        try {
            const response = await fetch(window.CFG_GLPI.root_doc + '/Knowbase/Aside/Search?' + params,
                { signal: request.signal, redirect: 'error' });
            if (!response.ok) throw new Error();
            const template = document.createElement('template');
            template.innerHTML = await response.text();
            if (request.signal.aborted) return;
            const before = list.childElementCount;
            entries(template.content).filter(item => matches(item.id)).forEach(addResult);
            next = template.content.querySelector('[data-glpi-kb-aside-search-next-offset]')?.dataset.glpiKbAsideSearchNextOffset;
            // Skip empty filtered pages, but bound automatic requests for large knowledge bases.
            if (next && Number(next) > Number(offset) && list.childElementCount === before && skip < 3) {
                return search(next, skip + 1);
            }
            more.hidden = !next;
            status.textContent = list.childElementCount ? labels.results + ': ' + list.childElementCount + (next ? '+' : '') : next ? labels.more : labels.empty;
        } catch {
            if (request.signal.aborted) return;
            status.textContent = labels.error;
            more.hidden = !offset;
        } finally {
            if (pending === request) pending = null;
        }
    }
    input.oninput = () => {
        reset();
        if (input.value.trim()) timer = setTimeout(search, 300);
    };
    function keyboard(event) {
        if (event.isComposing) return;
        if (event.target.closest('.sp-kb-filters')) return;
        if (event.key === 'Escape' && enhancedSearch && input.value) clear();
        else if (event.target === input && event.key === 'Enter') {
            event.preventDefault();
            if (list.firstChild) list.firstChild.focus();
            else if (!pending || pending.signal.aborted || pendingFirstQuery !== input.value.trim()) search();
        } else if (['ArrowDown', 'ArrowUp'].includes(event.key) && (event.target === input || list.contains(event.target))) {
            event.preventDefault();
            const down = event.key === 'ArrowDown';
            const target = event.target === input ? (down ? list.firstChild : list.lastChild)
                : (down ? event.target.nextElementSibling : event.target.previousElementSibling);
            target?.focus();
        }
    }
    panel.onkeydown = keyboard;
    if (header) bar.onkeydown = keyboard;
    reset();
    const restored = history.state?.spKnowledge;
    const fromHistory = remember && restored?.key === key && typeof restored.query === 'string';
    if (fromHistory) input.value = restored.query;
    if (input.value.trim()) {
        search();
        if (fromHistory) restoredRequest = pending;
    }

    const footer = article.querySelector('.kb-documents-footer');
    const tabs = footer?.querySelectorAll('#kb-documents-tab-btn, #kb-items-tab-btn');
    if (options.files !== false && tabs?.length && !footer.querySelector('#kb-children-tab-btn')
        && [...tabs].every(tab => tab.querySelector('.badge')?.textContent.trim() === '0')) {
        const files = button(labels.files, () => {
            footer.hidden = !footer.hidden;
            files.setAttribute('aria-expanded', String(!footer.hidden));
        }, 'btn btn-link px-0 mt-3 align-self-start sp-kb-files');
        footer.before(files);
        footer.hidden = true;
        files.setAttribute('aria-expanded', 'false');
    }
    // A blank landing article still owns native edit, share and attachment actions.
    const subject = article.querySelector('[data-glpi-kb-subject]');
    const titleRow = subject?.parentElement;
    if (titleRow && !titleRow.classList.contains('sp-kb-heading')) {
        titleRow.classList.add('sp-kb-heading');
        const dots = titleRow.querySelector('[data-glpi-kb-dots]');
        const menu = dots?.parentElement.querySelector('ul.dropdown-menu');
        if (menu) {
            // Move GLPI's own nodes: the article controller owns permissions, counters and toggle requests.
            const groups = new Map([[labels.activity, []], [labels.publishing, []], [labels.management, []]]);
            for (const row of [...menu.children]) {
                const action = row.querySelector('[data-glpi-kb-action]');
                if (!action) continue;
                const kind = action.dataset.glpiKbAction;
                if (kind === 'TOGGLE_FAVORITE' && action.querySelector('input[type=checkbox]')) {
                    action.classList.remove('dropdown-item');
                    action.classList.add('sp-kb-pin');
                    action.title = labels.favorite;
                    action.setAttribute('aria-label', labels.favorite);
                    const checkbox = action.querySelector('input');
                    const syncPin = () => {
                        action.setAttribute('aria-pressed', String(checkbox.checked));
                        const icon = action.querySelector('i');
                        icon?.classList.toggle('ti-star', !checkbox.checked);
                        icon?.classList.toggle('ti-star-filled', checkbox.checked);
                    };
                    syncPin();
                    action.addEventListener('click', () => queueMicrotask(syncPin));
                    if (favorites) new MutationObserver(syncPin).observe(favorites, {
                        subtree: true, attributeFilter: ['data-glpi-kb-favorite-current'],
                    });
                    dots.parentElement.parentElement.prepend(action);
                    row.remove();
                    continue;
                }
                const group = kind === 'DELETE_ARTICLE' || action.classList.contains('text-danger')
                    ? labels.management : kind === 'LOAD_SIDE_PANEL' ? labels.activity : labels.publishing;
                row.classList.remove('border-top');
                groups.get(group).push(row);
            }
            const alphabet = new Intl.Collator(language, { sensitivity: 'base' });
            for (const [label, rows] of groups) {
                if (!rows.length) continue;
                rows.sort((a, b) => alphabet.compare(a.textContent.trim(), b.textContent.trim()));
                menu.append(element('li', 'dropdown-header', label), ...rows);
            }
            if (!menu.childElementCount) dots.parentElement.hidden = true;
            menu.classList.add('sp-kb-commands');
        }
    }
    let homeDetails;
    if (home && subject && !location.hash && !body.textContent.trim() && !body.children.length
        && !article.querySelector('#kb-children-tab-btn, .kb-documents-footer:not([hidden]), .kb-illustration-preview img[src]')
        && (enhancedSearch || shortcuts.childElementCount)) {
        homeDetails = button(labels.homeDetails || subject.textContent.trim(), () => {
            const open = homeDetails.getAttribute('aria-expanded') !== 'true';
            homeDetails.setAttribute('aria-expanded', String(open));
            article.classList.toggle('sp-kb-folded', !open);
        }, 'btn btn-sm btn-ghost-secondary sp-kb-home');
        homeDetails.prepend(element('i', 'ti ti-chevron-right me-1'));
        homeDetails.setAttribute('aria-expanded', 'false');
        panel.append(homeDetails);
        article.classList.add('sp-kb-folded');
    }
    function syncMode() {
        panel.hidden = Boolean(editing());
        bar.hidden = panel.hidden;
        const optionsMenu = header?.querySelector(':scope > .sp-kb-options');
        if (optionsMenu && panel.hidden && optionsMenu.hasAttribute('popover')) {
            optionsMenu.removeAttribute('popover');
        } else if (optionsMenu && !panel.hidden && !optionsMenu.hasAttribute('popover')) {
            optionsMenu.popover = 'auto';
        }
        if (homeDetails && panel.hidden) {
            article.classList.remove('sp-kb-folded');
            homeDetails.setAttribute('aria-expanded', 'true');
        }
        if (panel.hidden) {
            input.value = '';
            reset();
            if (article.querySelector('.sp-kb-files')) footer.hidden = false;
            article.querySelector('.sp-kb-files')?.remove();
        }
    }
    new MutationObserver(syncMode).observe(article, { attributes: true, subtree: true, attributeFilter: ['class', 'contenteditable'] });
    syncMode();

    if (options.zoom === false) return;
    article.classList.add('sp-kb-zoom-enabled');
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
