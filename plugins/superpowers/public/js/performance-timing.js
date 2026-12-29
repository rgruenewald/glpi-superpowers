(() => {
    'use strict';
    function showTiming({responseMs, loadMs, resources}) {
        const labels = document.querySelector('meta[name="superpowers-timing"]')?.content;
        const main = document.querySelector('main#page');
        if (!labels || !main) return;
        const [title, response, load, count, note] = JSON.parse(labels);
        const panel = document.createElement('details');
        panel.id = 'sp-timing';
        panel.className = 'my-2 d-print-none';
        const summary = document.createElement('summary');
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
