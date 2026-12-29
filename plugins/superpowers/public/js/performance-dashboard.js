(() => {
    'use strict';
    // GLPI 12 arms an instance timer on the button itself. Only adopt that
    // timer after the user's click; leave manual refresh, filters and search alone.
    const running = new WeakMap();
    document.addEventListener('click', event => {
        const button = event.target.closest?.('.dashboard .toolbar .auto-refresh');
        if (!button) return;
        running.get(button)?.();
        if (!button.classList.contains('active')) return;
        const root = button.closest('.dashboard');
        const [key, dashboard] = Object.entries(window.GLPI?.Dashboard?.dashboards ?? {})
            .find(([, item]) => item?.elem_dom === root) ?? [];
        if (!dashboard || dashboard.embed || typeof dashboard.refreshDashboard !== 'function'
            || !Number.isInteger(dashboard.interval) || dashboard.interval <= 0) return;
        const minutes = parseInt(window.CFG_GLPI?.refresh_views) || 30;
        if (minutes < 1 || minutes > 35791) return;
        const period = minutes * 60000;
        // performance.now() can pause during OS sleep. Keep the monotonic
        // deadline too, so setting the system clock back cannot delay a refresh.
        let due = performance.now() + period;
        let wallDue = Date.now() + period;
        let pending = false;
        let visible = true;
        let timer;
        const observer = window.IntersectionObserver && new IntersectionObserver(entries => {
            // One root per observer: only the last queued transition is current.
            visible = entries[entries.length - 1].isIntersecting;
            resume();
        });
        function stop() {
            clearInterval(timer);
            observer?.disconnect();
            document.removeEventListener('visibilitychange', resume);
            running.delete(button);
        }
        function refresh(catchUp = false) {
            if (!button.isConnected || dashboard.interval !== timer || !button.classList.contains('active')
                || window.GLPI?.Dashboard?.dashboards?.[key] !== dashboard || dashboard.elem_dom !== root) {
                stop();
                return;
            }
            pending = document.hidden || !visible;
            if (!pending) {
                if (catchUp) {
                    // Restart from catch-up, not a possibly imminent old tick.
                    clearInterval(timer);
                    dashboard.interval = timer = setInterval(refresh, period);
                }
                due = performance.now() + period;
                wallDue = Date.now() + period;
                dashboard.refreshDashboard();
            }
        }
        function resume() {
            // Frozen tabs can miss the timer callback itself, not just the refresh.
            if (!visible || document.hidden) return;
            if (!pending && performance.now() < due && Date.now() < wallDue) return;
            refresh(true);
        }
        observer?.observe(root);
        document.addEventListener('visibilitychange', resume);
        running.set(button, stop);
        timer = setInterval(refresh, period);
        clearInterval(dashboard.interval);
        dashboard.interval = timer;
    });
})();
