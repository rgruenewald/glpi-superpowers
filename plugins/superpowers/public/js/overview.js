// Ergänzt die native GLPI-Ticketansicht. Berechtigungen und Filter bleiben bei GLPI.
(() => {
  'use strict';

  const t = window.SuperpowersTranslate || (text => text);

  const root = window.CFG_GLPI?.root_doc || '';
  let context;
  try {
    context = JSON.parse(document.querySelector('meta[name="ticketworkspace-overview"]')?.content || '{}');
  } catch { return; }
  if (!context?.user) return;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function button(label, classes) {
    const control = element('button', classes, label);
    control.type = 'button';
    return control;
  }

  // GLPI allows both day-first and month-first dates with hyphens.
  function ticketDate(text) {
    const match = text?.match(/^([0-9]{2}|[0-9]{4})[./-]([0-9]{2})[./-]([0-9]{2}|[0-9]{4}) ([0-9]{2}:[0-9]{2}(?::[0-9]{2})?)$/);
    if (!match) return;
    const [, first, middle, last, time] = match;
    const us = context.dateFormat === 2;
    const [year, month, day] = first.length === 4 ? [first, middle, last]
      : us ? [last, first, middle] : [last, middle, first];
    return new Date(year + '-' + month + '-' + day + 'T' + time);
  }

  function init() {
    if (location.pathname !== root + '/front/ticket.php') return;
    const container = document.querySelector('.search_page > [data-glpi-search-container]');
    const output = container?.querySelector('.search-display-data');
    if (!output) return;
    const alphabet = new Intl.Collator((window.SuperpowersLocale || 'en'), {numeric: true, sensitivity: 'base'});
    const storagePrefix = 'ticketworkspace.' + root + '.' + context.user + '.';
    const searchGroups = new Map();
    const unsaved = new Map();
    function preference(key, value) {
      if (value === undefined && unsaved.has(key)) return unsaved.get(key);
      try {
        if (value === undefined) return localStorage.getItem(storagePrefix + key);
        localStorage.setItem(storagePrefix + key, value);
        unsaved.delete(key);
      } catch {
        // Keep failed writes ahead of stale values in read-only storage.
        if (value !== undefined) unsaved.set(key, value);
      }
    }

    function rememberWorkGroup(output) {
      window.SuperpowersView?.remember(output, context, searchGroups, root);
    }
    // Keep per-page state across GLPI result card replacements.
    const modules = window.SuperpowersOverview;
    const ui = {t, element, button, root};
    const quick = context.quick && modules.quickActions?.({...ui,context});
    const query = modules.search({...ui, context, storagePrefix, groupedUrl});
    const {createTicketSearch, criteriaKey, saveViewButton} = query;
    const menus = modules.menus({...ui, listUrl: query.listUrl});
    const {dimensions} = menus;
    // Use the session hint only if this browser has no current or legacy choice.
    if (dimensions.has(context.groupBy) && preference('groupBy') == null && preference('groupStatus') == null) {
      unsaved.set('groupBy', context.groupBy);
    }
    // Carry only unsaved display choices across list navigation, never in the request or saved search.
    const loaded = new URLSearchParams(location.search);
    const validGroup = value => value === 'none' || dimensions.has(value);
    const validStyle = value => ['both', 'icon', 'text', 'subject'].includes(value);
    const pending = location.hash.match(/^(#sp-(?:pick-)?group-\d+)?#sp-view=(\w*):(\w*)$/);
    if (pending) {
      const [, anchor, group, style] = pending;
      if (group === 'none') unsaved.set('groupBy', '');
      else if (dimensions.has(group) && loaded.get('sort[0]') === group) {
        unsaved.set('groupBy', group);
      }
      if (validStyle(style)) unsaved.set('statusStyle', style);
      history.replaceState(history.state, '', location.pathname + location.search + (anchor || ''));
    }
    function groupedUrl(url) {
      const field = preference('groupBy') ?? (preference('groupStatus') === '1' ? '12' : '');
      if (dimensions.has(field) && url.searchParams.get('sort[0]') !== field) {
        menus.orderByGroup(url, '', field);
      }
      // GLPI keeps this parameter with the native search. Never promote
      // fragment-only choices from read-only storage into the request.
      url.searchParams.delete('sp_group');
      if (!unsaved.has('groupBy') && (dimensions.has(field) || context.groupBy)) {
        url.searchParams.set('sp_group', dimensions.has(field) ? field : 'none');
      }
      if (unsaved.size) {
        const group = unsaved.get('groupBy') === '' ? 'none' : unsaved.get('groupBy');
        const style = unsaved.get('statusStyle');
        url.hash += '#sp-view=' + (validGroup(group) ? group : '') + ':' + (validStyle(style) ? style : '');
      }
      return url;
    }
    function navigateList(url, replace = false) {
      groupedUrl(url);
      // A fragment change alone would not remount the result card.
      if (unsaved.size && url.search === location.search) {
        history.replaceState(history.state, '', url);
        location.reload();
        return;
      }
      if (replace) location.replace(url);
      else location.assign(url);
    }
    let restoreFocus;
    const quickHistory = new Map();
    // GLPI pushes a URL but does not restore the result card on Back/Forward.
    function replay(event) {
      if (!output.isConnected) return;
      // Keep the draft and its source card together. Multiple traversals
      // while editing share one close listener and replay the latest URL.
      const dialog = document.querySelector('.sp-quick-dialog[open], .sp-save-dialog[open]');
      if (dialog) {
        dialog.dataset.spReplay = '1';
        dialog.addEventListener('close', replay, {once:true});
        return;
      }
      const target = quickHistory.get(location.href);
      // A new private filter also needs GLPI to rebuild the saved-search panel.
      if (event.type === 'close' && event.target.returnValue === 'saved') {
        return location.replace(target || location.href);
      }
      if (target) return updateList(new URL(target), true);
      // Native GLPI AJAX history entries and links are not known to us.
      // Reload the URL so GLPI restores the exact native result state instead
      // of leaving the previous result card in place.
      location.replace(location.href);
    }
    function updateList(url, replaying = false) {
      const fallback = () => replaying ? location.replace(url) : navigateList(url);
      const $ = window.jQuery;
      const native = output.querySelector('form.search-form-container[action]');
      // Keep navigation for saved searches, drafts, repeated inputs and legacy views.
      if (!native || typeof $ !== 'function' || $.active || unsaved.size || url.hash || location.hash
        || url.searchParams.has('savedsearches_id') || native.querySelector('[name=savedsearches_id]')?.value > 0
        || output.querySelector('.massive_action_checkbox:checked, .search-form-container .collapse.show')) {
        return fallback();
      }
      const view = $(output).data('js_class')?.getView?.();
      if (view?.push_history !== true || view.embedded_mode || typeof view.refreshResults !== 'function'
        || view.getItemtype?.() !== 'Ticket') return fallback();
      groupedUrl(url);
      const overrides = {start:replaying ? Number(url.searchParams.get('start')) || 0 : 0};
      for (const [key, value] of url.searchParams) {
        if (key === 'reset' || key === 'start') continue;
        if (!/^(?:criteria|metacriteria|sort|order)\[/.test(key)
          && !['sp_group','is_deleted','browse','unpublished','as_map'].includes(key)) return fallback();
        if (Object.hasOwn(overrides, key)) return fallback();
        overrides[key] = value;
      }
      // GLPI 12 serializes the form synchronously. Do not mix the previous
      // criteria or sort with the complete replacement, or send reset (which
      // makes GLPI discard all overrides). GLPI owns AJAX, history and errors.
      const inputs = [...native.elements].filter(input => !input.disabled && /^(?:criteria|metacriteria|sort|order)\[/.test(input.name));
      const previous = view.sort_state;
      const origin = location.href;
      const restore = query.listUrl(native);
      const start = new URL(native.action).searchParams.get('start');
      if (start) restore.searchParams.set('start', start);
      restoreFocus = document.activeElement?.closest('.sp-quick-sort') ? '.sp-quick-sort' : '.sp-quick-filters';
      try {
        inputs.forEach(input => { input.disabled = true; });
        view.sort_state = null;
        if (replaying) view.push_history = false;
        view.refreshResults(overrides);
        if (!replaying && location.href !== origin) {
          if (!quickHistory.size) window.addEventListener('popstate', replay);
          quickHistory.set(origin, restore.href);
          quickHistory.set(location.href, url.href);
        }
      } finally {
        if (replaying) view.push_history = true;
        view.sort_state = previous;
        inputs.forEach(input => { input.disabled = false; });
      }
    }
    const {changeEntity, mountEntity, waitForEntity} = modules.entities({...ui, ...menus, alphabet, context});
    const {quickFilters, quickSort} = modules.filters({...ui, ...menus, ...query, alphabet, context, navigateList:updateList});
    const {ticketGroups} = modules.groups({
      ...ui, ...menus, alphabet, preference, navigateList, quickSort, criteriaKey, listUrl: query.listUrl,
    });
    const previews = modules.previews({...ui, ticketDate, shortField: menus.shortField});
    const {insertAction, reduceTools, autoRefresh} = modules.toolbar({...ui, alphabet});
    const {updateResults} = modules.results({
      ...ui, context, preference, ticketDate, shortField: menus.shortField, rowPreviews: previews.rowPreviews,
      ticketGroups, insertAction, reduceTools, quickFilters, mountEntity,
    });

    // GLPI ersetzt die Karte per AJAX. Das eigene Formular samt Eingabe behalten
    // und außerhalb des nativen Filterformulars in die Werkzeugleiste einsetzen.
    container.parentElement.classList.add('sp-ticket-grid');
    const group = loaded.get('sp_group');
    if (loaded.has('savedsearches_id') && validGroup(group)) {
      preference('groupBy', group === 'none' ? '' : group);
      loaded.delete('sp_group');
      history.replaceState(history.state, '', location.pathname + '?' + loaded + location.hash);
    }
    const syncSidebar = window.SuperpowersSidebar?.(output, {
      context, root, storagePrefix, t, alphabet, element, button, criteriaKey, changeEntity, searchGroups, groupedUrl,
    });
    for (const event of ['click','auxclick','contextmenu']) {
      output.addEventListener(event,e => {
        if (e.target.closest('.sp-open-ticket')) rememberWorkGroup(output);
      },true);
    }
    const search = createTicketSearch(container);
    const resultsChanged = autoRefresh(output, context.idleSeconds);
    const refresh = () => {
      previews.close();
      resultsChanged();
      syncSidebar?.();
      const middle = output.querySelector('.search-controls > .middle-controls');
      if (middle && !middle.closest('form')) middle.before(search.form);
      else container.prepend(search.form);
      search.sync();
      window.superpowersMeasureControl?.(search.form.querySelector('input[type="search"]'));
      const label = output.querySelector('.show-search-filters span');
      if (label && !label.childElementCount) {
        const name = label.textContent.trim();
        const prefix = t("Filtered by:");
        if (search.activeTerm) {
          const filtered = search.form.dataset.active === 'filter';
          const saved = filtered && name && !name.startsWith(prefix) ? name + ' · ' : '';
          label.textContent = saved + (filtered ? '' : t("Search: ")) + search.activeTerm;
          label.title = label.textContent;
          label.classList.add('sp-active-term');
        } else if (name.startsWith(prefix) && name.slice(prefix.length).trim()) {
          label.title = name;
          label.textContent = name.slice(prefix.length).trim();
        }
      }
      updateResults(container);
      if (quick) quick(output);
      if (restoreFocus) {
        // GLPI can remove the old card a task before inserting the new one.
        if (document.activeElement === document.body) {
          output.querySelector(restoreFocus + ' .sp-list-button')?.focus({preventScroll:true});
        }
        if (document.activeElement !== document.body) restoreFocus = null;
      }
      rememberWorkGroup(output);
      if (middle && !middle.closest('form')) {
        const controls = middle.parentElement;
        saveViewButton(controls, controls.querySelector('form.search-form-container[action]'), search);
      }
    };
    refresh();
    new MutationObserver(refresh).observe(output, {childList: true});
    waitForEntity(output);
  }

  // Start as soon as the server-rendered result card exists.
  if (document.readyState === 'loading' && !document.querySelector('.search_page > [data-glpi-search-container] .search-display-data')) {
    document.addEventListener('DOMContentLoaded', init, {once: true});
  } else init();
})();