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

  function labelNewTicket() {
    for (const link of document.querySelectorAll('a.btn-primary:has(> .ti-plus)')) {
      if (link.getAttribute('href') !== root + '/front/ticket.form.php') continue;
      const labels = link.querySelectorAll(':scope > span:is([aria-hidden=true], .visually-hidden)');
      if (!labels.length || [...labels].some(label => label.childElementCount)) continue;
      link.classList.add('sp-new');
      link.setAttribute('aria-label', t("New ticket"));
      link.setAttribute('data-bs-original-title', t("New ticket"));
      if (link.title) link.title = t("New ticket");
      labels.forEach(label => label.remove());
      link.append(element('strong', '', t("New ticket")));
    }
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
    labelNewTicket();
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
    const query = modules.search({...ui, context, storagePrefix});
    const {createTicketSearch, criteriaKey, saveViewButton} = query;
    const menus = modules.menus({...ui, listUrl: query.listUrl});
    const {dimensions} = menus;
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
    function navigateList(url, replace = false) {
      if (unsaved.size) {
        const group = unsaved.get('groupBy') === '' ? 'none' : unsaved.get('groupBy');
        const style = unsaved.get('statusStyle');
        url.hash += '#sp-view=' + (validGroup(group) ? group : '') + ':' + (validStyle(style) ? style : '');
        // A fragment change alone would not remount the result card.
        if (url.search === location.search) {
          history.replaceState(history.state, '', url);
          location.reload();
          return;
        }
      }
      if (replace) location.replace(url);
      else location.assign(url);
    }
    const {changeEntity, mountEntity, waitForEntity} = modules.entities({...ui, ...menus, alphabet, context});
    const {quickFilters, quickSort} = modules.filters({...ui, ...menus, ...query, alphabet, context, navigateList});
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
      context, root, storagePrefix, t, alphabet, element, button, criteriaKey, changeEntity, searchGroups,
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