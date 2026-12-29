(() => {
    'use strict';
    const t = window.SuperpowersTranslate || (text => text);
    const pending = new Map();
    const failed = new Map();
    const setup = new Set();
    let busy = false;
    let reload = false;
    let timer;
    let manual = false;
    let savedGroups;
    let standards;
    let savedStandards;
    const groupsChanged = () => raw && (raw.value !== savedGroups || standards?.value !== savedStandards);
    let raw;
    const notice = document.createElement('div');
    notice.className = 'position-fixed bottom-0 end-0 m-2 p-3 rounded shadow text-break';
    notice.style.cssText = 'z-index:1050;max-width:min(28rem,94vw)';
    notice.setAttribute('role', 'status');
    notice.id = 'sp-save-status';
    notice.hidden = true;


    function updateStatus() {
        clearTimeout(timer);
        notice.hidden = false;
        notice.classList.remove('bg-danger','bg-success','text-white','bg-warning','text-dark');
        if (failed.size) {
            const [key, job] = failed.entries().next().value;
            notice.classList.add('bg-danger','text-white');
            notice.textContent = job.error || t("Save failed.");
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.className = 'btn btn-sm ms-2';
            retry.textContent = t("Retry");
            retry.onclick = () => schedule(job.form, key, job.preference);
            notice.append(retry);
        } else if (setup.size && !busy) {
            notice.hidden = true; // The open profile selector shows what is missing.
        } else if (busy || pending.size || groupsChanged()) {
            notice.classList.add('bg-warning','text-dark');
            notice.textContent = busy || pending.size ? t("Saving…")
                : manual ? t("Unsaved changes") : t("Complete the search group.");
        } else {
            notice.classList.add('bg-success','text-white');
            notice.textContent = t("✓ Saved");
            timer = setTimeout(() => { notice.hidden = true; }, 2100);
        }
    }

    function count(panel) {
        if (!panel) return;
        const checks = panel.querySelectorAll('input[type=checkbox]');
        const counter = panel.querySelector('[data-profile-count]');
        const selected = [...checks].filter(c => c.checked).length;
        const missing = !selected;
        counter.classList.toggle('sp-profile-warning', missing);
        counter.textContent = (missing ? t("Select a profile") + ' · ' : '') + selected + ' / ' + checks.length;
    }

    function confirmDisable({message, confirmTitle, confirmAction}) {
        const dialog = document.createElement('dialog');
        dialog.className = 'rounded border-0 shadow p-4 bg-body text-body';
        dialog.style.width = 'min(28rem, 94vw)';
        dialog.setAttribute('aria-labelledby', 'sp-disable-title');
        dialog.setAttribute('aria-describedby', 'sp-disable-message');
        dialog.innerHTML = '<h3 id="sp-disable-title"></h3><p id="sp-disable-message"></p>' +
            '<form method="dialog" class="d-flex justify-content-end flex-wrap gap-2">' +
            '<button class="btn" autofocus value="cancel"></button>' +
            '<button class="btn btn-warning" value="disable"></button></form>';
        dialog.querySelector('h3').textContent = confirmTitle || t("Disable module?");
        dialog.querySelector('p').textContent = message;
        dialog.querySelector('[value=cancel]').textContent = t("Cancel");
        dialog.querySelector('[value=disable]').textContent = confirmAction || t("Save and disable");
        document.body.append(dialog);
        return new Promise(resolve => {
            dialog.onclose = () => {
                dialog.remove();
                resolve(dialog.returnValue === 'disable');
            };
            dialog.showModal();
        });
    }

    // Keep the last accepted switches, including inputs owned by hidden profile forms.
    const accepted = new WeakMap();
    const switches = form => [...form.elements].filter(el => ['radio', 'checkbox'].includes(el.type));
    const snapshot = form => [
        ...switches(form).map(el => [el, el.checked]),
        ...[...form.querySelectorAll('select[data-agent-template]')].map(el => [el, el.value]),
    ];
    function updateTemplateLink(input) {
        const link = input.parentElement.querySelector('[data-edit-template]');
        link.hidden = !input.value;
        link.href = link.dataset.editTemplate + encodeURIComponent(input.value);
    }
    function restore(form) {
        for (const [el, value] of accepted.get(form) || []) {
            if (el.hasAttribute('data-agent-template')) {
                el.value = value;
                updateTemplateLink(el);
                window.jQuery?.(el).trigger('change.select2');
                continue;
            }
            if (el.checked === value) continue;
            el.checked = value;
            count(el.closest('.sp-profiles'));
        }
        form.dispatchEvent(new Event('sp-restored'));
    }

    // Profile forms are separate. A pending draft may defer the reload after a reset.
    function applyReset(owner) {
        const panel = switches(owner)[0]?.closest('.sp-profiles');
        const form = panel?.closest('form');
        const name = panel?.dataset.depends;
        if (!form || !name) return;
        const standard = {menu_source:'standard', logo:'default'}[name] || '0';
        const sync = controls => {
            for (const entry of controls) {
                if (entry[0].name === name) entry[1] = entry[0].value === standard;
            }
        };
        form.elements.namedItem(name).value = standard;
        sync(accepted.get(form));
        for (const job of pending.values()) {
            if (job.form !== form) continue;
            job.data.set(name, standard);
            sync(job.controls);
        }
        form.dispatchEvent(new Event('sp-restored'));
    }

    function preparePreferences(form) {
        form.querySelector('[data-fallback]')?.remove();
    }

    // Serialize writes, including those from independent forms. Never submit the raw
    // editor as a side effect of changing a switch or another profile selection.
    function schedule(form, key = form, preference = null, reloadLayout = false) {
        const row = preference?.closest('tr');
        const data = new FormData(form);
        const panels = [...setup].filter(panel => panel.closest('form') === form);
        for (const panel of panels) {
            const selected = panel.querySelectorAll('input:checked');
            if (!selected.length) {
                panel.open = true;
                updateStatus();
                return;
            }
            for (const input of selected) data.append('setup_profiles[' + panel.dataset.feature + '][]', input.value);
        }
        if (key === raw) {
            if (!raw.reportValidity() || !form.reportValidity() || !data.has('searches')) return;
        } else {
            // Standard and custom groups can exchange searches only in one transaction.
            data.delete('searches');
            data.delete('standards');
        }
        if (row) {
            const names = new Set([...row.querySelectorAll('[name]')].map(input => input.name));
            for (const name of [...data.keys()]) if (name.startsWith('prefs[') && !names.has(name)) data.delete(name);
            if (data.has('original')) {
                const prefix = row.dataset.entity + ':';
                data.set('original', data.get('original').split(',').find(value => value.startsWith(prefix)) || '');
            }
            // A failed response may hide a commit. Keep explicit edits until the
            // server returns a fresh baseline, even if a switch is toggled back.
            const previous = failed.get(key)?.data;
            for (const input of row.querySelectorAll('input[type="checkbox"][name]')) {
                const marker = input.name.replace(/\[([^\]]+)\]$/, '[edited][$1]');
                if (marker !== input.name && (input === preference || previous?.has(marker))) data.set(marker, '1');
            }
            form.inert = true;
        }
        data.set('inline_save', '1');
        const needsReload = reloadLayout || panels.some(panel => panel.dataset.feature === 'navigation')
            || pending.get(key)?.reload || failed.get(key)?.reload;
        // Inert clears keyboard focus while the first profile selection is saved.
        const focus = panels.length && form.contains(document.activeElement) ? document.activeElement : null;
        if (panels.length) form.inert = true;
        failed.delete(key);
        pending.set(key, {form, data, row, preference, panels, focus, controls: snapshot(form), reload: needsReload});
        form.dataset.saving = 'true';
        updateStatus();
        if (!busy) void flush();
    }

    async function flush() {
        busy = true;
        let cancelled = false;
        while (pending.size) {
            const [key, job] = pending.entries().next().value;
            const {form, data, row} = job;
            pending.delete(key);
            const settings = document.getElementById('superpowers-settings');
            const ownRevision = form.hasAttribute('data-own-revision') && form.elements.namedItem('revision');
            if (ownRevision) {
                data.set('revision', ownRevision.value);
            } else if (settings?.dataset.revision) {
                data.set('revision', settings.dataset.revision);
            }
            const original = form.elements.original_default;
            if (original) data.set('original_default', original.value);
            try {
                const send = async () => {
                    // PHP may truncate POST fields. Keep the sentinel after setup profiles and confirmations.
                    const complete = data.get('complete');
                    if (complete !== null) {
                        data.delete('complete');
                        data.append('complete', complete);
                    }
                    const response = await fetch(form.action, {method: 'POST', body: data, redirect: 'error'});
                    if (!response.ok) throw new Error();
                    return response.json();
                };
                let result = await send();
                if (result.confirmDisable) {
                    if (pending.has(key)) continue;
                    notice.hidden = true;
                    if (!await confirmDisable(result)) {
                        for (const panel of job.panels) {
                            restore(panel.querySelector('input').form);
                            setup.delete(panel);
                        }
                        restore(form);
                        cancelled = true;
                        continue;
                    }
                    updateStatus();
                    data.set('confirm_disable', result.confirmDisable);
                    result = await send();
                }
                if (result.saved !== true || (ownRevision && !result.formRevision)) {
                    job.error = result.message;
                    throw new Error();
                }
                for (const panel of job.panels) {
                    const owner = panel.querySelector('input').form;
                    accepted.set(owner, snapshot(owner));
                    setup.delete(panel);
                }
                accepted.set(form, job.controls);
                if (data.has('confirm_disable') && data.has('feature')) applyReset(form);
                reload ||= job.reload || result.confirmedShutdown || data.get('confirm_disable')?.startsWith('feature:');
                if (result.branding) {
                    // A queued edit can still be cancelled. Keep its rollback image current.
                    form.dispatchEvent(new CustomEvent('sp-brand-accepted', {detail: result.branding, bubbles: true}));
                    if (!pending.has(key)) {
                        form.dispatchEvent(new CustomEvent('sp-brand-saved', {detail: result.branding, bubbles: true}));
                    }
                }
                if (data.has('menu_items') && !pending.has(key)) {
                    form.dispatchEvent(new CustomEvent('sp-menu-saved', {detail: data.get('menu_items')}));
                }
                if (ownRevision) ownRevision.value = result.formRevision;
                if (result.revision) settings.dataset.revision = result.revision;
                if (original && typeof result.original === 'string') original.value = result.original;
                if (key === raw) {
                    savedGroups = data.get('searches');
                    if (data.has('standards')) savedStandards = data.get('standards');
                    if (raw.value === savedGroups) manual = false;
                    if (result.searchTokens) raw.dispatchEvent(new CustomEvent('sp-search-tokens', {detail:result.searchTokens}));
                }
                if (row) {
                    const fresh = new DOMParser().parseFromString(result.preferences, 'text/html');
                    const next = fresh.querySelector('[data-sp-preferences]');
                    if (!next) throw new Error();
                    // Preserve the open preset and its selection, but not a stale baseline.
                    const presets = form.parentElement.querySelector('[data-sp-presets]');
                    const updated = fresh.querySelector('[data-sp-presets]');
                    if (presets && updated && presets.elements.entity_scope.value === updated.elements.entity_scope.value) {
                        presets.elements.original.value = updated.elements.original.value;
                    }
                    preparePreferences(next);
                    next.querySelectorAll('tr[inert]').forEach(other => { other.inert = false; });
                    form.replaceWith(next);
                    if (document.activeElement === document.body) {
                        next.elements.namedItem(job.preference.name)?.focus({preventScroll:true});
                    }
                }
                form.querySelector('[id^="sp-error-"]')?.remove();
                if (result.state) {
                    const badge = document.querySelector('[data-state]');
                    badge.className = 'badge bg-' + result.color + '-lt';
                    badge.firstElementChild.textContent = result.state;
                    if (badge.form?.id === 'sp-module-toggle') {
                        badge.disabled = result.color === 'warning';
                        badge.setAttribute('aria-checked', String(result.color === 'success'));
                        badge.form.elements.enabled.value = result.color === 'success' ? '0' : '1';
                    }
                    const issue = document.querySelector('[data-issue]');
                    if (issue) {
                        issue.hidden = !result.issue;
                        issue.textContent = result.issue;
                    }
                }
            } catch {
                if (row) {
                    // A successful save replaces the entire form. Keep this edit
                    // recoverable before another entity can trigger a replacement.
                    form.querySelectorAll('tbody tr').forEach(other => { other.inert = other !== row; });
                }
                if (!pending.has(key)) failed.set(key, job);
            } finally {
                if (row || job.panels.length) form.inert = false;
                if (document.activeElement === document.body) job.focus?.focus({preventScroll:true});
                if (![...pending.values()].some(entry => entry.form === form)) delete form.dataset.saving;
                if (form.closest('[data-entity-rows]')) {
                    form.toggleAttribute('data-save-error', failed.has(key));
                    form.dispatchEvent(new CustomEvent('sp-entity-save', {bubbles:true}));
                }
            }
        }
        busy = false;
        updateStatus();
        if (cancelled && !guarded()) notice.hidden = true;
        if (reload && !guarded()) {
            rememberPanels();
            window.location.reload();
        }
    }

    // Keep disclosure state on this history entry only, never the submitted values.
    const panels = () => document.querySelectorAll('#superpowers-settings details:is([data-feature], [id])');
    const panelKey = panel => panel.id || panel.dataset.feature;
    function rememberPanels() {
        const open = [...panels()].filter(panel => panel.open);
        if (!open.length) return;
        const active = document.activeElement;
        const focused = active.closest('details');
        const spPanels = {open: open.map(panelKey)};
        if (open.includes(focused)) {
            spPanels.focus = panelKey(focused);
            spPanels.profile = active.name === 'profiles[]' ? active.value : null;
        }
        history.replaceState({...history.state, spPanels}, '');
    }

    function restorePanels() {
        const {spPanels, ...state} = history.state || {};
        if (!spPanels) return;
        history.replaceState(state, '');
        for (const panel of panels()) {
            const key = panelKey(panel);
            if (!spPanels.open.includes(key) || panel.closest('[hidden]')) continue;
            panel.open = true;
            if (key !== spPanels.focus) continue;
            const profile = [...panel.querySelectorAll('input[name="profiles[]"]')]
                .find(input => input.value === spPanels.profile);
            (profile || panel.querySelector('summary'))?.focus({preventScroll:true});
        }
    }

    function changed(event) {
        const input = event.target;
        const form = input.form;
        if (!form?.matches('[data-autosave]') || !input.name || input === raw) return;
        if (form.hasAttribute('data-reload-after-save') && !form.reportValidity()) return;
        const reloadLayout = form.hasAttribute('data-reload-after-save') || input.hasAttribute('data-current-profile') || ['page_layout', 'header_mode', 'menu_source'].includes(input.name);
        if (input.hasAttribute('data-agent-template')) updateTemplateLink(input);
        const panel = input.closest('.sp-profiles');
        count(panel);
        if (setup.has(panel)) {
            schedule(panel.closest('form'));
            return;
        }
        // Do not turn a valid module off while its new feature is still being set up.
        for (const target of form.querySelectorAll('.sp-profiles[data-depends]')) {
            if (target.dataset.depends !== input.name) continue;
            const previous = accepted.get(form) || [];
            const wasEnabled = previous.some(([el, checked]) => el.name === input.name && checked
                && ['1', 'tickets', 'custom'].includes(el.value));
            if (!target.hidden && !wasEnabled && !target.querySelector('input:checked')) {
                setup.add(target);
            } else if (target.hidden && setup.delete(target)) {
                const owner = target.querySelector('input')?.form;
                if (owner) restore(owner);
                if (previous.every(([el, checked]) => el.checked === checked) && !failed.has(form)) {
                    notice.hidden = true;
                    return;
                }
            }
        }
        schedule(form, form, form.hasAttribute('data-sp-preferences') ? input : null, reloadLayout);
    }
    // Select2 fires jQuery change events, including changes with no native event.
    if (window.jQuery) window.jQuery(document).on('change', changed);
    else document.addEventListener('change', changed);
    document.addEventListener('submit', event => {
        if (event.target.matches('[data-sp-presets], #sp-module-toggle') && guarded()) {
            event.preventDefault();
            updateStatus();
            return;
        }
        if (event.target.id === 'sp-module-toggle') {
            event.target.elements.revision.value = document.getElementById('superpowers-settings').dataset.revision;
        }
        if (!event.target.matches('[data-autosave]')) return;
        event.preventDefault();
    });
    function guarded() {
        return busy || pending.size || failed.size || setup.size || groupsChanged();
    }
    window.addEventListener('beforeunload', event => {
        if (guarded()) {
            event.preventDefault();
            event.returnValue = true;
        }
    });
    document.addEventListener('hide.bs.tab', event => {
        if (guarded() && document.querySelector('[data-sp-preferences]')) event.preventDefault();
    });
    function init() {
        raw = document.getElementById('sp-searches');
        document.body.append(notice);
        document.querySelectorAll('form[data-autosave]').forEach(form => accepted.set(form, snapshot(form)));
        document.querySelectorAll('form[data-autosave] [data-auto-notice]').forEach(label => {
            label.hidden = false;
            label.closest('form').querySelector('[data-fallback]')?.remove();
        });
        document.querySelectorAll('#superpowers-settings [data-fallback]').forEach(el => { el.style.setProperty('display', 'none', 'important'); });
        document.querySelectorAll('.sp-profiles').forEach(count);
        restorePanels();
        if (raw) {
            savedGroups = raw.value;
            standards = raw.form.querySelector('[data-standard-editor]');
            savedStandards = standards?.value;
            let debounce;
            const commitJson = () => {
                clearTimeout(debounce);
                if (!manual || raw.disabled || !raw.validity.valid) return;
                try { JSON.parse(raw.value); } catch { return; }
                manual = false;
                schedule(raw.form, raw);
            };
            raw.addEventListener('input', event => {
                clearTimeout(debounce);
                manual = true;
                updateStatus();
                if (!event.isComposing) debounce = setTimeout(commitJson, 600);
            });
            raw.addEventListener('change', event => {
                if (event.isTrusted) commitJson();
                updateStatus();
            });
            raw.addEventListener('sp-group-commit', () => {
                if (!manual && !raw.form.querySelector('#sp-groups :invalid')) schedule(raw.form, raw);
                else updateStatus();
            });
        }
        if (!document.getElementById('superpowers-settings')) {
            // GLPI inserts preference tabs asynchronously.
            const prepare = () => document.querySelectorAll('[data-sp-preferences]:has([data-fallback])').forEach(preparePreferences);
            prepare();
            new MutationObserver(prepare).observe(document.body, {subtree:true, childList:true});
        }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
