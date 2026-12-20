(() => {
    'use strict';

    function entityFilter(form) {
        const panel = form.closest('[data-mail-panel]');
        const input = form.elements.entity_search;
        const rows = panel.querySelector('[data-entity-rows]');
        const pages = form.querySelector('[data-pages]');
        const problem = document.createElement('span');
        problem.className = 'text-danger';
        problem.setAttribute('role', 'alert');
        form.append(problem);
        let timer, request, filtering = false;
        let page = Number(new URL(location.href).searchParams.get('entity_page')) || 1;
        const saving = () => rows.querySelector('[data-saving],[data-save-error]');
        function enhance() {
            for (const select of rows.querySelectorAll('select[name=notificationtemplates_id]')) {
                // Select2 scrolls to the assigned template, often hiding the first option.
                const reset = document.createElement('button');
                reset.type = 'button';
                reset.className = 'btn btn-sm btn-ghost-secondary mt-1 text-wrap';
                reset.innerHTML = '<i class="ti ti-arrow-back-up me-1" aria-hidden="true"></i>';
                reset.append(select.querySelector('option[value="0"]').textContent);
                select.after(reset);
                const sync = () => { reset.hidden = select.value === '0'; };
                if (window.jQuery?.fn.select2) {
                    window.jQuery(select).select2({width:'100%'}).on('change', sync);
                } else {
                    select.addEventListener('change', sync);
                }
                sync();
                reset.onclick = () => {
                    select.value = '0';
                    select.dispatchEvent(new Event('change', {bubbles:true}));
                    (select.parentElement.querySelector('.select2-selection') || select).focus({preventScroll:true});
                };
            }
        }
        enhance();
        function refresh(next, delay = 0, afterSave = false) {
            if (!afterSave) filtering = true;
            if (!filtering && panel.dataset.mailPanel === 'creation') return;
            page = next;
            clearTimeout(timer);
            request?.abort();
            problem.textContent = '';
            if (saving()) {
                rows.removeAttribute('aria-busy');
                return; // A successful retry will apply the latest filter.
            }
            const controller = request = new AbortController();
            const url = new URL(form.action);
            url.search = new URLSearchParams(new FormData(form));
            url.searchParams.set('entity_page', page);
            url.searchParams.set('entity_list', panel.dataset.mailPanel);
            rows.setAttribute('aria-busy', 'true');
            timer = setTimeout(async () => {
                try {
                    const response = await fetch(url, {signal: controller.signal, redirect:'error', cache:'no-store'});
                    if (!response.ok) throw new Error();
                    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
                    const fresh = doc.querySelector('[data-mail-panel="' + panel.dataset.mailPanel + '"]');
                    const items = fresh?.querySelector('[data-entity-rows]');
                    const controls = fresh?.querySelector('[data-pages]');
                    if (!items || !controls) throw new Error();
                    if (controller.signal.aborted || saving()) return;
                    if (!filtering) {
                        // Update inherited values too, without closing another open dropdown.
                        for (const row of rows.querySelectorAll('[data-template]')) {
                            const updated = items.querySelector('#' + row.id);
                            if (!updated) throw new Error();
                            row.dataset.template = updated.dataset.template;
                            row.querySelector('[data-effective]').replaceChildren(...updated.querySelector('[data-effective]').childNodes);
                        }
                        return;
                    }
                    filtering = false;
                    if (window.jQuery?.fn.select2) {
                        window.jQuery(rows).find('.select2-hidden-accessible').select2('destroy');
                    }
                    items.querySelectorAll('[data-fallback]').forEach(el => el.style.setProperty('display','none','important'));
                    rows.replaceChildren(...items.children);
                    pages.replaceChildren(...controls.children);
                    enhance();
                } catch {
                    if (!controller.signal.aborted) problem.textContent = form.dataset.error;
                } finally {
                    if (request === controller) rows.removeAttribute('aria-busy');
                }
            }, delay);
        }
        input.addEventListener('input', () => refresh(1, 180));
        form.addEventListener('submit', event => {
            event.preventDefault();
            refresh(1);
        });
        pages.addEventListener('click', event => {
            const link = event.target.closest('[data-page]');
            if (link) {
                event.preventDefault();
                refresh(Number(link.dataset.page));
                return;
            }
            if (!event.target.closest('[data-clear]')) return;
            event.preventDefault();
            input.value = '';
            input.focus();
            refresh(1);
        });
        rows.addEventListener('sp-entity-save', () => refresh(page, 0, true));
    }

    function init() {
        const settings = document.getElementById('superpowers-settings');
        if (!settings) return;
        settings.querySelectorAll('[data-entity-filter]').forEach(entityFilter);
        const tabs = document.getElementById('sp-mail-tabs');
        if (tabs) {
            function showPanel() {
                const hash = location.hash.slice(1);
                const key = hash === 'sp-creation' || hash.startsWith('creation') ? 'creation' : hash.startsWith('superpowers-assignment-')
                    || hash === 'templates' ? 'templates' : hash === 'actions' ? 'actions' : 'replies';
                for (const link of tabs.querySelectorAll('a')) {
                    const active = link.hash === '#' + key;
                    link.classList.toggle('active', active);
                    if (active) link.setAttribute('aria-current', 'page');
                    else link.removeAttribute('aria-current');
                }
                for (const panel of settings.querySelectorAll('[data-mail-panel]')) {
                    panel.hidden = !panel.dataset.mailPanel.split(' ').includes(key);
                }
                document.getElementById(hash)?.scrollIntoView();
            }
            tabs.hidden = false;
            showPanel();
            window.addEventListener('hashchange', showPanel);
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
