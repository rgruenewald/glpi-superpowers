(window.SuperpowersOverview ??= {}).toolbar = function (dependencies) {
  'use strict';
  const {alphabet, button, element, t} = dependencies;

  function insertAction(menu, item, label) {
    const next = [...menu.children].find(node => !node.matches('.dropdown-menu')
      && alphabet.compare(label, actionCaption(node)) < 0);
    menu.insertBefore(item, next || null);
  }

  function actionCaption(node) {
    return (node.querySelector('label, :scope > span:last-child') || node).textContent.trim();
  }

  function reduceTools(controls) {
    const tools = controls.querySelector('.secondary-controls');
    if (!tools || !tools.children.length || tools.querySelector('.sp-more')
      || typeof window.bootstrap?.Dropdown?.getInstance !== 'function') return;
    // Unknown controls may rely on their original parent or keyboard handling.
    const known = [
      '.btn-group:has(.btn-check)', '.refresh-search', '.show_displaypreference_modal',
      'button[aria-pressed]:has(.ti-trash)', 'button[name="export"]', 'button[name="export"] + .dropdown-menu',
    ].join(', ');
    // GLPI keeps the column dialog template and export script next to the buttons.
    const actions = [...tools.children].filter(child => !child.matches('template, script'));
    if (!actions.length || !actions.every(child => child.matches(known))) return;
    const more = button('', 'btn btn-sm btn-icon btn-ghost-secondary sp-more');
    more.title = t("More ticket actions");
    more.setAttribute('aria-label', more.title);
    more.append(element('i', 'ti ti-dots'));
    more.dataset.bsToggle = 'dropdown';
    more.dataset.bsAutoClose = 'outside';
    more.dataset.bsPopperConfig = JSON.stringify({strategy: 'fixed'});
    more.setAttribute('aria-expanded', 'false');
    // When the toolbar wraps, the trigger starts beside the pinned sidebar.
    // Let Popper shift at the viewport edge instead of aligning over the sidebar.
    const menu = element('div', 'dropdown-menu sp-tools');
    menu.setAttribute('aria-label', t("More ticket actions"));
    // Originalelemente behalten, insbesondere die Ereignisse für Spalten und Export.
    menu.append(...actions);
    tools.classList.add('dropdown');
    tools.append(more, menu);
    const labels = [
      ['.refresh-search', t("Refresh")],
      ['.show_displaypreference_modal', t("Select columns")],
      ['button:has(.ti-trash)', menu.querySelector('button[aria-pressed=true]:has(.ti-trash)') ? t("Leave trash") : t("Show trash")],
      ['button[name="export"]', t("Export")],
    ];
    for (const [selector, label] of labels) {
      const control = menu.querySelector(selector);
      if (!control) continue;
      control.classList.remove('btn-icon', 'btn');
      control.classList.add('dropdown-item');
      control.append(element('span', '', label));
      if (control.name === 'export') control.dataset.bsDisplay = 'static';
    }
    for (const label of menu.querySelectorAll('.btn-group label')) {
      // Both GLPI actions toggle as_map, even when clicking the current view.
      if (label.control?.matches('input[name="as_map"]:checked')) {
        label.control.remove();
        label.remove();
        continue;
      }
      label.className = 'dropdown-item';
      label.querySelector('.visually-hidden')?.classList.remove('visually-hidden');
    }
    // Keep the native export submenu immediately after its trigger.
    const entries = actions.filter(node => !node.matches('.dropdown-menu'));
    const submenu = menu.querySelector(':scope > button[name="export"] + .dropdown-menu');
    for (const entry of entries.sort((a, b) => alphabet.compare(actionCaption(a), actionCaption(b)))) {
      menu.append(entry);
      if (entry.name === 'export' && submenu) menu.append(submenu);
    }
    menu.addEventListener('click', event => {
      if (event.target.closest('button[name="export"], .btn-group')) return;
      window.bootstrap.Dropdown.getInstance(more)?.hide();
    });
    more.addEventListener('hidden.bs.dropdown', () => {
      const exportButton = menu.querySelector('button[name="export"]');
      if (exportButton) window.bootstrap.Dropdown.getInstance(exportButton)?.hide();
    });
  }

  function autoRefresh(output, idleSeconds) {
    const interval = 15000;
    let lastChange = Date.now();
    const adaptive = [30, 60, 120].includes(idleSeconds);
    let lastActivity = lastChange;
    let filtersDirty = false;
    let automaticResult = false;
    const markDirty = event => {
      if (event.target.closest('.search-form-container')) filtersDirty = true;
    };
    output.addEventListener('change', markDirty);
    output.addEventListener('input', markDirty);
    const postpone = () => { lastChange = Date.now(); };
    output.addEventListener('input', postpone);
    output.addEventListener('click', postpone);
    const activity = () => { lastActivity = Date.now(); };
    const resume = event => {
      if (document.hidden || event.buttons) return;
      const idle = Date.now() - lastActivity >= 60000;
      activity();
      if (idle) refresh();
    };
    const visibility = () => {
      if (!adaptive) return postpone();
      if (!document.hidden) {
        activity();
        refresh();
      }
    };
    let inViewport = true;
    const observer = adaptive && window.IntersectionObserver ? new window.IntersectionObserver(entries => {
      const wasVisible = inViewport;
      inViewport = entries[entries.length - 1].isIntersecting;
      if (!wasVisible && inViewport) refresh();
    }) : null;
    const stop = () => {
      observer?.disconnect();
      clearInterval(timer);
      document.removeEventListener?.('visibilitychange', visibility);
      if (adaptive) document.removeEventListener('pointermove', resume);
    };
    const refresh = () => {
      if (!output.isConnected) return stop();
      if (!inViewport) return;
      if (adaptive && Date.now() - lastActivity >= 60000 && Date.now() - lastChange < idleSeconds * 1000) return;
      const $ = window.jQuery;
      if (typeof $ !== 'function' || $.active || filtersDirty || document.hidden || !navigator.onLine || Date.now() - lastChange < interval) return;
      if (adaptive && (output.querySelector(':focus-visible') || document.querySelector('.sp-query:focus-within, [contenteditable="true"]:focus'))) return;
      // GLPI keeps the active section of its vertical navigation expanded on page load.
      const dropdown = adaptive
        ? '.dropdown-menu.show:not(.navbar-vertical .nav-item.dropdown.active:not(:hover, :focus-within) > .dropdown-menu)'
        : '.dropdown-menu.show';
      if (document.querySelector(`.sp-quick-dialog[open], .sp-actions-pop:popover-open, .sp-save-dialog[open], .sp-ticket-peek, .modal.show, ${dropdown}, .select2-container--open, .offcanvas.show`)) return;
      if (output.querySelector('input:focus, textarea:focus, select:focus, .sp-query:focus-within, .massive_action_checkbox:checked, .search-form-container .collapse.show')) return;
      if (!output.querySelector('table.search-results')) return;
      // GLPI 12 schreibt sonst bei jeder Aktualisierung einen Browser-Verlaufseintrag.
      try {
        const controller = $(output).data('js_class');
        if (typeof controller?.getView !== 'function') return;
        const view = controller.getView();
        if (typeof view?.refreshResults !== 'function' || typeof view.push_history !== 'boolean') return;
        const history = view.push_history;
        // GLPI 12 calls showLoadingSpinner synchronously before sending the request.
        // Suppress it only for this idle call, never for manual actions.
        // GLPI 12 returns no jqXHR. Observe only the search sent during this call:
        // a draft prompt can cancel GLPI's fallback reload on failure.
        const events = adaptive ? $(document) : null;
        const trackSearch = (_, xhr, settings) => {
          if (!settings.url.includes('/ajax/search.php?')) return;
          const failed = () => { automaticResult = false; };
          xhr.fail(failed).done(content => {
            if (typeof content !== 'string' || !content.includes('search-card')) failed();
          });
        };
        const spinner = Object.getOwnPropertyDescriptor(view, 'showLoadingSpinner');
        try {
          if (typeof view.showLoadingSpinner === 'function') view.showLoadingSpinner = () => {};
          view.push_history = false;
          postpone();
          automaticResult = adaptive;
          events?.on?.('ajaxSend', trackSearch);
          view.refreshResults();
        } finally {
          events?.off?.('ajaxSend', trackSearch);
          view.push_history = history;
          if (spinner) Object.defineProperty(view, 'showLoadingSpinner', spinner);
          else delete view.showLoadingSpinner;
        }
      } catch {
        // Stop automatic retries; GLPI's manual refresh remains available.
        stop();
      }
    };
    const timer = setInterval(refresh, interval);
    observer?.observe(output);
    document.addEventListener('visibilitychange', visibility);
    if (adaptive) {
      document.addEventListener('pointermove', resume);
      for (const event of ['click', 'input', 'keydown', 'pointerdown']) output.addEventListener(event, activity);
    }
    return () => {
      // GLPI replaces the result container asynchronously. Keep the request
      // start as the deadline anchor, including any later user postponement.
      if (automaticResult) {
        automaticResult = false;
        return;
      }
      filtersDirty = false;
      postpone();
    };
  }

  return {insertAction, reduceTools, autoRefresh};
};
