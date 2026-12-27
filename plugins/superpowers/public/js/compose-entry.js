(() => {
    // One prepared form per ticket view. Never pre-mount editors or validate recipients.
    const requests = new WeakMap();
    const scheduled = new WeakSet();
    const mountStarted = new WeakSet();

    // Workspace saves do not bubble. Invalidate prepared HTML, never an editor or draft.
    document.addEventListener('sp-ticket-saved', event => {
        for (const entry of event.target.querySelectorAll('[data-superpowers-entry]')) requests.delete(entry);
    }, true);

    function preload(entry) {
        if (!requests.has(entry)) {
            const pending = new Promise((resolve, reject) => {
                $.ajax({ url: entry.dataset.composeUrl, dataType: 'html', global: false })
                    .done(resolve).fail(reject);
            }).catch(error => {
                if (requests.get(entry) === pending) requests.delete(entry);
                throw error;
            });
            requests.set(entry, pending);
        }
        return requests.get(entry);
    }

    async function mount(entry, state) {
        mountStarted.add(entry);
        // Retry only the read-only form request, never a submission.
        let html;
        for (let attempt = 0; attempt < 2; ++attempt) {
            const pending = preload(entry);
            try {
                html = await pending;
            } catch (error) {
                if (attempt || !entry.isConnected || !state.body.isConnected) throw error;
                continue;
            }
            if (!entry.isConnected || !state.body.isConnected) return;
            if (requests.get(entry) === pending) break;
            if (attempt) throw new Error('Ticket changed while loading the form');
        }
        requests.delete(entry);
        // Keep both forms available for status and draft handling, but run GLPI's
        // editor setup only once its panel is visible. The last click wins.
        const content = document.createElement('template');
        content.innerHTML = html;
        const delivery = content.content.querySelector('[data-superpowers-delivery]');
        if (!delivery?.querySelector('.superpowers-compose')) throw new Error('Compose form unavailable');
        const mode = state.trigger.dataset.composeMode;
        delivery.dataset.initialMode = mode;
        for (const panel of delivery.querySelectorAll('[data-superpowers-panel]')) {
            panel.hidden = panel.dataset.superpowersPanel !== mode;
            if (!panel.hidden) continue;
            // GLPI 12 emits the editor initializer directly after its textarea.
            // Leave upload, modal and dropdown setup on the normal mount path.
            const textarea = panel.querySelector('textarea');
            const setup = textarea?.nextElementSibling;
            if (setup?.tagName !== 'SCRIPT') continue;
            setup.remove();
            const activate = () => {
                if (panel.hidden) return;
                delivery.removeEventListener('change', activate);
                $(textarea).after(setup);
            };
            delivery.addEventListener('change', activate);
        }
        $(state.body).empty().append(content.content);
        state.body.dispatchEvent(new Event('superpowers:compose-mounted', { bubbles: true }));
    }

    document.addEventListener('click', event => {
        const trigger = event.target.closest?.('[data-superpowers-compose-target]');
        if (!trigger) return;
        const entry = document.getElementById(trigger.dataset.superpowersComposeTarget);
        if (!entry) return;
        event.preventDefault();
        const fallback = (source = trigger) => {
            const url = new URL(entry.dataset.composeUrl, document.baseURI);
            url.searchParams.set('initial_mode', source.dataset.composeMode);
            window.location.assign(url);
        };
        const open = new CustomEvent('superpowers:compose-open', {
            bubbles: true, cancelable: true, detail: { trigger, mount, fallback },
        });
        if (entry.dispatchEvent(open)) fallback();
    });

    function schedule() {
        if (document.readyState !== 'complete') return;
        document.querySelectorAll('[data-superpowers-entry]').forEach(entry => {
            if (scheduled.has(entry) || mountStarted.has(entry)) return;
            scheduled.add(entry);
            const load = () => {
                if (entry.isConnected && !mountStarted.has(entry)) preload(entry).catch(() => {});
            };
            if (window.requestIdleCallback) window.requestIdleCallback(load, { timeout: 2000 });
            else window.setTimeout(load, 250);
        });
    }
    if (document.readyState === 'complete') schedule();
    else window.addEventListener('load', schedule, { once: true });
    $(document).ajaxComplete((event, xhr, settings) => {
        if (settings?.dataType !== 'json' && settings?.dataType !== 'script') schedule();
    });
})();
