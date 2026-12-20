// Ergänzt die native GLPI-Ticketansicht. Berechtigungen und Filter bleiben bei GLPI.
(() => {
  'use strict';

  const german = /^de(?:[-_]|$)/i.test(document.documentElement.lang);
  const t = (en, de) => german ? de : en;

  const alphabet = new Intl.Collator(german ? 'de' : 'en', {numeric: true, sensitivity: 'base'});
  const root = window.CFG_GLPI?.root_doc || '';
  let context;
  try {
    context = JSON.parse(document.querySelector('meta[name="ticketworkspace-overview"]')?.content || '{}');
  } catch { return; }
  if (!context?.user) return;
  const storagePrefix = 'ticketworkspace.' + root + '.' + context.user + '.';
  const searchGroups = new Map();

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
      link.setAttribute('aria-label', t('New ticket', 'Neues Ticket'));
      link.setAttribute('data-bs-original-title', t('New ticket', 'Neues Ticket'));
      if (link.title) link.title = t('New ticket', 'Neues Ticket');
      labels.forEach(label => label.remove());
      link.append(element('strong', '', t('New ticket', 'Neues Ticket')));
    }
  }

  // GLPI allows both day-first and month-first dates with hyphens.
  function ticketDate(text) {
    const match = text?.match(/^([0-9]{2}|[0-9]{4})[.-]([0-9]{2})[.-]([0-9]{2}|[0-9]{4}) ([0-9]{2}:[0-9]{2}(?::[0-9]{2})?)$/);
    if (!match) return;
    const [, first, middle, last, time] = match;
    const us = context.dateFormat === 2;
    const [year, month, day] = first.length === 4 ? [first, middle, last]
      : us ? [last, first, middle] : [last, middle, first];
    return new Date(year + '-' + month + '-' + day + 'T' + time);
  }

  function preference(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(storagePrefix + key);
      localStorage.setItem(storagePrefix + key, value);
    } catch { /* Optional, scoped to this browser. */ }
  }

  function rememberWorkGroup(output) {
    window.SuperpowersView?.remember(output, context, searchGroups, root);
  }

  function init() {
    labelNewTicket();
    if (location.pathname !== root + '/front/ticket.php') return;
    const container = document.querySelector('.search_page > [data-glpi-search-container]');
    const output = container?.querySelector('.search-display-data');
    if (!output) return;
    // Keep per-page state across GLPI result card replacements.
    const modules = window.SuperpowersOverview;
    const ui = {t, element, button, root};
    const query = modules.search({...ui, context, storagePrefix});
    const {createTicketSearch, criteriaKey, saveViewButton} = query;
    const menus = modules.menus({...ui, listUrl: query.listUrl});
    const {dimensions} = menus;
    const {changeEntity, mountEntity, waitForEntity} = modules.entities({...ui, ...menus, alphabet, context});
    const {quickFilters, quickSort} = modules.filters({...ui, ...menus, ...query, alphabet, context});
    const {ticketGroups} = modules.groups({
      ...ui, ...menus, alphabet, preference, quickSort, criteriaKey, listUrl: query.listUrl,
    });
    const previews = modules.previews({...ui, german, ticketDate, shortField: menus.shortField});
    const {insertAction, reduceTools, autoRefresh} = modules.toolbar({...ui, alphabet});
    const {updateResults} = modules.results({
      ...ui, context, preference, ticketDate, shortField: menus.shortField, rowPreviews: previews.rowPreviews,
      ticketGroups, insertAction, reduceTools, quickFilters, mountEntity,
    });

    // GLPI ersetzt die Karte per AJAX. Das eigene Formular samt Eingabe behalten
    // und außerhalb des nativen Filterformulars in die Werkzeugleiste einsetzen.
    container.parentElement.classList.add('sp-ticket-grid');
    const loaded = new URLSearchParams(location.search);
    const group = loaded.get('sp_group');
    if (loaded.has('savedsearches_id') && (group === 'none' || dimensions.has(group))) {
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
    const resultsChanged = autoRefresh(output);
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
        const prefix = t('Filtered by:', 'Gefiltert nach:');
        if (search.activeTerm) {
          const filtered = search.form.dataset.active === 'filter';
          const saved = filtered && name && !name.startsWith(prefix) ? name + ' · ' : '';
          label.textContent = saved + (filtered ? '' : t('Search: ', 'Suche: ')) + search.activeTerm;
          label.title = label.textContent;
          label.classList.add('sp-active-term');
        } else if (name.startsWith(prefix) && name.slice(prefix.length).trim()) {
          label.title = name;
          label.textContent = name.slice(prefix.length).trim();
        }
      }
      updateResults(container);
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