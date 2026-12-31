(() => {
    'use strict';
    // Workspace calls this only after installing its handlers. No document-wide
    // observer, synthetic clicks, control names or ticket data in the trace.
    let recorded = false;
    window.superpowersMeasureControl = control => {
        if (recorded || !control || typeof performance.mark !== 'function') return;
        requestAnimationFrame(() => {
            if (recorded || document.hidden || !control.isConnected || control.matches(':disabled, [aria-disabled="true"]')
                || control.closest('[inert]') || control.checkVisibility?.({opacityProperty:true, visibilityProperty:true}) === false) return;
            const rect = control.getBoundingClientRect();
            if (!rect.width || !rect.height || !control.contains(document.elementFromPoint(
                rect.left + rect.width / 2, rect.top + rect.height / 2))) return;
            performance.mark('superpowers:workspace-ready');
            recorded = true;
        });
    };

    function showTiming({responseMs, loadMs, resources}) {
        const labels = document.querySelector('meta[name="superpowers-timing"]')?.content;
        const main = document.querySelector('main#page');
        if (!labels || !main) return;
        const [title, response, load, count, note] = JSON.parse(labels);
        const panel = document.createElement('details');
        panel.id = 'sp-timing';
        panel.className = 'my-2 mx-3 p-3 border rounded-3 bg-body d-print-none text-break';
        const summary = document.createElement('summary');
        summary.className = 'fw-semibold';
        summary.textContent = title;
        panel.append(summary);
        for (const text of [response + ' ' + responseMs + ' ms', load + ' ' + loadMs + ' ms', count + ' ' + resources, note]) {
            const line = document.createElement('p');
            line.className = 'my-1';
            line.textContent = text;
            panel.append(line);
        }
        main.after(panel);
    }

    function measure() {
        if (typeof performance.getEntriesByType !== 'function') return;
        const navigation = performance.getEntriesByType('navigation')[0];
        if (!navigation?.loadEventEnd) return;
        window.superpowersTiming = Object.freeze({
            responseMs: Math.round(navigation.responseStart),
            loadMs: Math.round(navigation.loadEventEnd),
            resources: performance.getEntriesByType('resource').length,
        });
        showTiming(window.superpowersTiming);
    }
    if (document.readyState === 'complete') setTimeout(measure);
    else window.addEventListener('load', () => setTimeout(measure), { once: true });
})();
