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
  const sections = Array.isArray(context.groups) ? context.groups.filter(group =>
    typeof group?.label === 'string' && group.label.trim() && Array.isArray(group.ids)) : [];
  sections.push({label: t('Other searches', 'Weitere Suchen'), ids: []},
    {label: t('My searches', 'Eigene Suchen'), ids: []});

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

  let standardCounts;
  function standardGroups(groups) {
    const presets = new Map((context.standardGroups || []).map(group => [group.label, []]));
    const others = groups.at(-2);
    const badges = new Map();
    for (const [key, preset] of Object.entries(context.standards || {})) {
      const {group, label: name, saved, query} = preset;
      if (saved && [...sections, ...(context.standardGroups || [])].some(section => section.ids.includes(saved))) continue;
      const index = others.findIndex(entry => entry.id === saved);
      let entry;
      if (index >= 0) {
        // Reuse the native link, count and default controls without changing the saved search.
        entry = others.splice(index, 1)[0];
        entry.label.textContent = entry.name = name;
      } else {
        const row = element('div', 'savedsearches-item list-group-item search-line d-flex align-items-center pe-1');
        const label = element('a', 'd-block saved-searches-link text-truncate', name);
        label.href = root + '/front/ticket.php?reset=reset&' + query;
        row.append(label);
        if (criteriaKey(new URLSearchParams(location.search)) === criteriaKey(new URLSearchParams(query))) {
          row.classList.add('active');
        }
        if (sidebar.counts !== false && context.showCounts && !saved) badges.set(key, row);
        entry = {row, label, name};
      }
      entry.row.dataset.standard = key;
      if (!presets.has(group)) presets.set(group, []);
      presets.get(group).push(entry);
    }
    for (const group of context.standardGroups || []) {
      for (const id of group.ids) {
        const index = others.findIndex(entry => entry.id === id);
        if (index < 0) continue;
        const [entry] = others.splice(index, 1);
        if (group.enabled) presets.get(group.label).push(entry);
      }
    }
    for (const id of context.reserved || []) {
      const index = others.findIndex(entry => entry.id === id);
      if (index >= 0) others.splice(index, 1);
    }
    if (badges.size) {
      standardCounts ??= fetch(root + '/plugins/superpowers/ajax/standard_counts.php', {cache:'no-store', redirect:'error'})
        .then(response => response.ok ? response.json() : {}).catch(() => ({}));
      standardCounts.then(counts => {
        for (const [key, row] of badges) {
          if (row.isConnected && Number.isInteger(counts[key])) {
            const badge = element('span', 'ms-auto badge bg-secondary text-secondary-fg', String(counts[key]));
            badge.classList.toggle('sp-zero', counts[key] === 0);
            row.append(badge);
          }
        }
      });
    }
    return [...presets].map(([label, entries]) => ({label, entries, key: 'preset'}));
  }

  function privateTrash(row, name) {
    const id = Number(row.dataset.id);
    const trash = button('', 'sp-delete-private');
    trash.title = t('Delete private search', 'Eigene Suche löschen');
    trash.setAttribute('aria-label', trash.title + ': ' + name);
    trash.append(element('i', 'ti ti-trash'));
    trash.addEventListener('click', async event => {
      event.stopPropagation();
      if (!window.confirm(t('Permanently delete this private search?', 'Diese eigene Suche endgültig löschen?') + '\n\n' + name)) return;
      trash.disabled = true;
      try {
        const response = await fetch(root + '/plugins/superpowers/front/remove_private_search.php', {
          method:'POST', redirect:'error', signal:AbortSignal.timeout(15000),
          headers:{'X-Requested-With':'XMLHttpRequest'}, body:new URLSearchParams({id, name}),
        });
        if (!response.ok || (await response.json()).removed !== id) throw new Error('Delete failed');
        const url = new URL(location.href);
        if (url.searchParams.get('savedsearches_id') === String(id)) {
          url.searchParams.delete('savedsearches_id');
          location.replace(url);
        } else location.reload();
      } catch {
        trash.disabled = false;
        window.alert(t('Deletion not confirmed. Reload the list to check.', 'Löschen nicht bestätigt. Bitte die Liste neu laden und prüfen.'));
      }
    });
    row.append(trash);
  }

  function groupSearches(tab) {
    const list = tab.querySelector(':scope > .sortable-savedsearches');
    if (!list || (!list.children.length && !Object.keys(context.standards || {}).length)) return;
    const groups = sections.map(() => []);
    for (const row of list.children) {
      const label = row.querySelector(':scope > .text-truncate');
      if (!row.matches('.savedsearches-item') || !label) return;
      const id = Number(row.dataset.id);
      if (!Number.isSafeInteger(id) || id < 1 || !label.textContent.trim()) return;
      if (!row.querySelector('.ti-lock') && context.hiddenSearches?.includes(id)) continue;
      const badge = row.querySelector('.badge');
      if (badge?.textContent.trim() === '0') badge.classList.add('sp-zero');
      const known = sections.findIndex(group => group.ids.includes(id));
      const group = row.querySelector('.ti-lock') ? groups.at(-1) : known < 0 ? groups.at(-2) : groups[known];
      group.push({row, label, name: label.textContent.trim(), id});
    }

    const panel = tab.closest('.saved-searches-panel');
    if (!panel) return;
    const filter = panel.querySelector('.filter_savedsearch input');
    const content = document.createDocumentFragment();
    const display = standardGroups(groups);
    groups.forEach((entries, key) => display.push({...sections[key], entries, key}));
    for (const {label: heading, entries, ids: order, key: index} of display) {
      if (!entries.length) continue;
      const section = element('details', 'sp-search-group');
      section.append(element('summary', 'sp-heading', heading));
      const key = storagePrefix + 'group.' + index + '.' + heading;
      try { section.dataset.closed = localStorage.getItem(key) || ''; } catch { /* optional */ }
      section.open = section.dataset.closed !== 'closed' || Boolean(filter?.value);
      section.addEventListener('toggle', () => {
        if (!section.isConnected || filter?.value) return;
        section.dataset.closed = section.open ? '' : 'closed';
        try {
          if (section.open) localStorage.removeItem(key);
          else localStorage.setItem(key, 'closed');
        } catch { /* privater Modus */ }
      });
      if (order) entries.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id) || alphabet.compare(a.name, b.name));
      for (const {row, label, name} of entries) {
        row.classList.remove('grip-savedsearch');
        row.removeAttribute('draggable');
        label.title = name;
        if (row.querySelector('.ti-lock')) privateTrash(row, name);
        const scope = context.privateScopes?.[row.dataset.id];
        if (scope && scope !== context.scope && label.matches('a[href]') && row.querySelector('.ti-lock')) {
          // Only an explicit selection may change the GLPI session, never a URL parameter.
          label.addEventListener('click', async event => {
            if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            if (row.ariaBusy === 'true') return;
            row.ariaBusy = 'true';
            const [id, recursive] = scope.split(':');
            await changeEntity(id === 'all' ? null : Number(id), recursive === '1', label.href);
            row.ariaBusy = 'false';
          });
        }
        row.addEventListener('click', event => {
          if (!label.matches('a[href]') || event.defaultPrevented || event.target.closest('a, button, input, [role="button"], .default-ctrl')
            || window.getSelection()?.toString()) return;
          if (event.ctrlKey || event.metaKey || event.shiftKey) window.open(label.href, '_blank', 'noopener');
          else label.click();
        });
        section.append(row);
      }
      content.append(section);
    }
    list.replaceWith(content);
  }

  const sidebar = context.sidebar || {};
  const savedFilters = t('Saved filters', 'Suchfilter');

  function sidebarHeader(panel) {
    const header = panel.querySelector('.card-header');
    const manage = header?.querySelector('a[href]');
    const close = header?.querySelector('.close-saved-searches-panel');
    const title = header?.querySelector('.text-truncate');
    const tabs = panel.querySelector('.saved-searches-tabs > .nav-tabs');
    const tickets = tabs?.querySelector('[data-bs-target="#itemtype-filtered"]');
    const others = tabs?.querySelector('[data-bs-target="#all-savedsearches"]');
    if (!manage || !close || !title || !tickets || !others) return;

    const compact = sidebar.compact !== false;
    panel.classList.toggle('sp-compact', compact);
    panel.classList.toggle('sp-no-counts', sidebar.counts === false);
    title.textContent = savedFilters;
    const menu = element('div', 'dropdown-menu dropdown-menu-end');
    const more = button('', 'btn btn-sm btn-icon btn-ghost-secondary');
    more.setAttribute('aria-label', t('Filter options', 'Filteroptionen'));
    more.setAttribute('aria-expanded', 'false');
    more.dataset.bsToggle = 'dropdown';
    more.append(element('i', 'ti ti-dots'));
    const dropdown = element('div', 'dropdown');
    dropdown.append(more, menu);
    manage.replaceWith(dropdown);
    const link = element('a', 'dropdown-item', t('Manage saved searches', 'Gespeicherte Suchen verwalten'));
    link.href = manage.href;
    menu.append(link);

    if (compact) {
      const label = t('Collapse sidebar', 'Seitenleiste einklappen');
      close.setAttribute('aria-label', label);
      close.title = close.dataset.bsOriginalTitle = label;
      close.replaceChildren(element('i', 'ti ti-layout-sidebar-left-collapse'));
    }
    if (!sidebar.tabs) {
      // GLPI checks jQuery :visible before loading. Keep a layout box, not a tab stop.
      tabs.classList.add('visually-hidden');
      tabs.inert = true;
      const switchArea = button('', 'dropdown-item');
      const update = () => {
        const other = others.classList.contains('active');
        title.textContent = other ? t('Other areas', 'Andere Bereiche') : savedFilters;
        switchArea.textContent = other ? t('Back to ticket filters', 'Zurück zu den Ticketfiltern')
          : t('Searches in other areas', 'Suchen anderer Bereiche');
      };
      switchArea.addEventListener('click', () => {
        (others.classList.contains('active') ? tickets : others).click();
        more.focus();
      });
      menu.append(switchArea);
      new MutationObserver(update).observe(others, {attributes: true, attributeFilter: ['class']});
      update();
    }
    if (context.manageGroups) {
      const groups = element('a', 'dropdown-item sp-manage-groups', t('Set up filters for everyone', 'Suchfilter für alle einrichten'));
      groups.href = root + '/plugins/superpowers/front/config.php?section=workspace#sp-search-settings';
      menu.append(element('div', 'dropdown-divider'), groups);
    }
  }

  function sidebarRail(panel, trigger, key, read, remember) {
    const rail = button('', 'sp-sidebar-rail');
    const arrow = element('i', 'ti ti-layout-sidebar-left-expand');
    arrow.setAttribute('aria-hidden', 'true');
    rail.append(arrow);
    rail.setAttribute('aria-controls', panel.id);
    panel.after(rail);
    const resize = width => {
      const value = Math.max(220, Math.min(480, width));
      panel.style.setProperty('--sp-sidebar-width', value + 'px');
      rail.setAttribute('aria-valuenow', String(value));
      return value;
    };
    let width = resize(sidebar.width === false ? 240 : Number(read(key + '.width')) || 240);
    const commitWidth = value => {
      width = resize(value);
      if (sidebar.width !== false) remember(key + '.width', String(width));
    };
    let drag;
    let moved = false;
    rail.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary || panel.classList.contains('d-none')) return;
      moved = false;
      drag = {x: event.clientX, start: panel.offsetWidth, id: event.pointerId};
      rail.setPointerCapture(event.pointerId);
    });
    rail.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const delta = event.clientX - drag.x;
      if (!moved && Math.abs(delta) < 4) return;
      moved = true;
      resize(drag.start + delta);
    });
    rail.addEventListener('pointerup', event => {
      if (drag?.id !== event.pointerId) return;
      if (moved) commitWidth(panel.offsetWidth);
      drag = null;
    });
    rail.addEventListener('lostpointercapture', () => {
      if (drag) resize(width);
      drag = null;
    });
    rail.addEventListener('click', event => {
      if (!event.detail || panel.classList.contains('d-none')) trigger()?.click();
    });
    rail.addEventListener('dblclick', () => commitWidth(240));
    rail.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return;
      event.preventDefault();
      if (panel.classList.contains('d-none')) trigger()?.click();
      commitWidth(event.key === 'Home' ? 240 : panel.offsetWidth + (event.key === 'ArrowLeft' ? -16 : 16));
    });
    return rail;
  }

  function savedSearchPanel(output) {
    const panel = document.querySelector('.saved-searches-panel.ticket');
    const tab = panel?.querySelector('#itemtype-filtered');
    const trigger = () => output.querySelector('.show-saved-searches[data-itemtype="Ticket"]');
    if (!tab || !trigger()) return;
    const wide = matchMedia('(min-width: 1200px)');
    const desktop = matchMedia('(min-width: 992px)');
    const key = storagePrefix + 'sidebar';
    const read = name => {
      try { return localStorage.getItem(name); } catch { return null; }
    };
    const remember = (name, value) => {
      try { localStorage.setItem(name, value); } catch { /* private browsing */ }
    };
    let preferred = sidebar.visibility === false ? null : read(key);
    let open;
    const rail = sidebarRail(panel, trigger, key, read, remember);
    const sync = () => {
      const toggle = trigger();
      if (!toggle) return;
      const label = savedFilters;
      rail.title = open ? t('Drag or use arrow keys to resize. Double-click or Home to reset.',
        'Breite mit Maus oder Pfeiltasten ändern. Doppelklick oder Pos1 zum Zurücksetzen.') : label;
      rail.setAttribute('aria-label', rail.title);
      rail.setAttribute('aria-expanded', String(open));
      if (open) {
        rail.setAttribute('role', 'separator');
        rail.setAttribute('aria-orientation', 'vertical');
        rail.setAttribute('aria-valuemin', '220');
        rail.setAttribute('aria-valuemax', '480');
        rail.setAttribute('aria-valuenow', String(panel.offsetWidth));
      } else {
        for (const attr of ['role', 'aria-orientation', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow']) {
          rail.removeAttribute(attr);
        }
      }
      toggle.classList.add('sp-sidebar-toggle');
      toggle.setAttribute('aria-controls', panel.id);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', label);
      toggle.dataset.bsOriginalTitle = label;
      if (toggle.title) toggle.title = label;
    };
    const layout = () => {
      const resizing = open !== undefined;
      open = desktop.matches && (preferred ? preferred === 'open' : wide.matches);
      panel.classList.toggle('pinned', desktop.matches);
      panel.classList.toggle('responsive-toggle', !open);
      panel.classList.toggle('d-none', !open);
      sync();
      // On resize GLPI's initial lazy load may have skipped the hidden tab.
      if (resizing && open && tab.querySelector('.spinner-border')) {
        window.jQuery?.(panel).find('a[data-bs-target="#itemtype-filtered"]').trigger('shown.bs.tab');
      }
    };
    panel.classList.add('sp-sidebar');
    sidebarHeader(panel);
    layout();
    wide.addEventListener('change', layout);
    desktop.addEventListener('change', layout);
    // GLPI owns both the toolbar toggle and the panel close button.
    new MutationObserver(() => {
      const visible = !panel.classList.contains('d-none');
      if (visible === open) return;
      open = visible;
      sync();
      if (!open) (desktop.matches ? rail : trigger())?.focus();
      else panel.querySelector('.close-saved-searches-panel')?.focus();
      if (!desktop.matches) return;
      preferred = open ? 'open' : 'closed';
      if (sidebar.visibility !== false) remember(key, preferred);
    }).observe(panel, {attributes: true, attributeFilter: ['class']});
    panel.addEventListener('keydown', event => {
      if (event.key === 'Escape' && open && !panel.querySelector('.dropdown-menu.show')) panel.querySelector('.close-saved-searches-panel')?.click();
    });
    const filter = panel.querySelector('.filter_savedsearch input');
    if (filter) {
      filter.placeholder = t('Find a filter', 'Filter finden');
      filter.setAttribute('aria-label', filter.placeholder);
      const revealMatches = () => {
        for (const section of panel.querySelectorAll('details.sp-search-group')) {
          section.open = Boolean(filter.value) || section.dataset.closed !== 'closed';
        }
      };
      filter.addEventListener('input', revealMatches);
      panel.querySelector('.clear-text')?.addEventListener('click', () => setTimeout(revealMatches, 0));
    }
    // GLPI's delegated filter expects .card-footer and .saved-searches-tabs to be siblings.
    const footer = panel.querySelector('.card-footer');
    const header = panel.querySelector('.card-header');
    const heading = header?.querySelector('.text-truncate');
    if (footer && filter && heading) {
      header.before(footer);
      footer.classList.add('sp-find');
      filter.before(element('i', 'ti ti-search'));
    }
    const other = panel.querySelector('#all-savedsearches');
    const updateList = () => {
      groupSearches(tab);
      if (!footer) return;
      const current = other?.classList.contains('active') ? other : tab;
      const hide = sidebar.filter === 'never' || (sidebar.filter !== 'always'
        && current.querySelectorAll('.savedsearches-item').length < 8);
      footer.classList.toggle('d-none', hide);
      if (heading && filter) heading.hidden = !hide;
      if (filter?.value) {
        if (hide) filter.value = '';
        filter.dispatchEvent(new Event('input'));
        filter.dispatchEvent(new Event('keyup', {bubbles: true}));
      }
    };
    const observer = new MutationObserver(updateList);
    observer.observe(tab, {childList: true});
    if (other) observer.observe(other, {childList: true, attributes: true, attributeFilter: ['class']});
    updateList();
    return sync;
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

  // Die action der aktuellen GLPI-Ergebniskarte enthält die angewandten Kriterien
  // und Sortierung, auch nach AJAX und bei einer URL ohne Suchparameter.
  function copyFlags(native, params) {
    for (const key of ['is_deleted', 'as_map', 'browse', 'unpublished']) {
      const flag = native.querySelector('input[type="hidden"][name="' + key + '"]');
      if (flag) params.set(key, flag.value);
    }
  }

  function copyView(native, params) {
    const view = new URL(native.action).searchParams;
    for (const [key, value] of view) {
      if (key.startsWith('criteria[')) {
        // (bestehende Ansicht inklusive ODER) UND (Betreff ODER Beschreibung)
        params.append(key.replace(/^criteria/, 'criteria[0][criteria]'), value);
      } else if (/^(sort|order|metacriteria)\[/.test(key)) {
        params.append(key, value);
      }
    }
    copyFlags(native, params);
    params.set('criteria[0][link]', 'AND');
  }

  // Kriterien identifizieren die Ansicht unabhängig von Sortierung und Seite.
  function criteriaKey(params) {
    const criteria = new URLSearchParams();
    for (const [key, value] of params) {
      if (/^(meta)?criteria\[/.test(key)) criteria.append(key, value);
    }
    criteria.sort();
    return criteria.toString();
  }

  function originalView(native) {
    const saved = native.querySelector('input[name="savedsearches_id"]')?.value;
    if (Number(saved) > 0) return {saved};
    const params = new URL(native.action).searchParams;
    copyFlags(native, params);
    params.set('reset', 'reset');
    return {query: params.toString()};
  }

  // Auch bei Direktlinks und nach GLPI-Aktualisierungen ohne passenden Tab-Speicher
  // die tatsächlich angewandte Schnellabfrage aus dem Ergebnisformular lesen.
  function appliedSearch(params) {
    const group = 'criteria[1][criteria]';
    const filtered = params.has(group + '[0][field]');
    if (!filtered && (params.get('criteria[0][field]') !== '12' || params.get('criteria[0][value]') !== 'all')) return;
    const first = filtered ? group + '[0]' : 'criteria[1]';
    const second = filtered ? group + '[1]' : 'criteria[2]';
    const term = params.get(first + '[value]');
    const field = params.get(first + '[field]');
    const id = field === '2' && params.get(first + '[searchtype]') === 'equals';
    const text = field === '1' && params.get(first + '[searchtype]') === 'contains'
      && params.get(second + '[field]') === '21' && params.get(second + '[link]') === 'OR'
      && params.get(second + '[value]') === term;
    if (!term || (!id && !text)) return;
    const base = new URLSearchParams({reset: 'reset'});
    for (const [key, value] of params) {
      if (filtered && key.startsWith('criteria[0][criteria][')) {
        base.append(key.replace('criteria[0][criteria]', 'criteria'), value);
      } else if (!key.startsWith('criteria[')) base.append(key, value);
    }
    if (!filtered) {
      base.set('criteria[0][link]', 'AND');
      base.set('criteria[0][field]', '12');
      base.set('criteria[0][searchtype]', 'equals');
      base.set('criteria[0][value]', 'all');
    }
    return {term, filtered, view: {query: base.toString()}};
  }

  function createTicketSearch(container) {
    const form = element('form', 'sp-query');
    form.role = 'search';
    const input = element('input', 'form-control form-control-sm');
    input.type = 'search';
    const storageKey = storagePrefix + 'search';
    const nativeForm = () => {
      const native = container.querySelector('.search-controls form.search-form-container[action]');
      if (!native) return;
      try {
        const url = new URL(native.action);
        if (url.origin === location.origin && url.pathname === location.pathname) return native;
      } catch { /* Leave an unrecognized form to GLPI. */ }
    };
    const canFilter = native => native && [...new URL(native.action).searchParams.keys()].some(key => key.startsWith('criteria[0]['));
    const field = element('div', 'sp-query-field');
    const clear = button('', 'sp-query-clear');
    clear.title = t('Clear search term', 'Suchbegriff zurücksetzen');
    clear.setAttribute('aria-label', clear.title);
    clear.append(element('i', 'ti ti-x'));
    field.append(input, clear);
    let state;
    const sync = () => {
      const native = nativeForm();
      filter.disabled = !canFilter(native);
      if (!native) {
        state = null;
        delete form.dataset.active;
        clear.hidden = !input.value;
        return;
      }
      const params = new URL(native.action).searchParams;
      const key = criteriaKey(params);
      if (key && state?.key === key) return;
      if (state) input.value = '';
      state = null;
      try {
        const last = JSON.parse(sessionStorage.getItem(storageKey));
        if (key && last?.key === key && last.view && typeof last.term === 'string') state = last;
      } catch { /* Browser ohne Sitzungsspeicher */ }
      const applied = appliedSearch(params);
      if (!state && applied) state = {...applied, key};
      if (state) {
        input.value = state.term;
        form.dataset.active = (state.filtered ?? applied?.filtered) ? 'filter' : 'search';
      } else delete form.dataset.active;
      clear.hidden = !state && !input.value;
    };
    const reset = () => {
      input.value = '';
      if (!state) {
        clear.hidden = true;
        input.focus();
        return;
      }
      const {saved, query} = state.view;
      try { sessionStorage.removeItem(storageKey); } catch { /* optional */ }
      if (Number(saved) > 0) location.assign(root + '/front/savedsearch.php?action=load&id=' + Number(saved));
      else location.assign(root + '/front/ticket.php?' + query);
    };
    clear.addEventListener('click', reset);
    input.addEventListener('input', () => { clear.hidden = !state && !input.value; });
    input.addEventListener('search', () => {
      if (!input.value && state) reset();
    });
    input.placeholder = t('Ticket number or search term …', 'Ticketnummer oder Suchbegriff …');
    input.setAttribute('aria-label', t('Ticket number or search term', 'Ticketnummer oder Suchbegriff'));
    const submit = element('button', 'btn btn-sm btn-primary', t('Search', 'Suchen'));
    submit.title = t('Search all non-deleted tickets in active entities', 'Alle nicht gelöschten Tickets der aktiven Einheiten durchsuchen');
    const filter = element('button', 'btn btn-sm btn-outline-secondary', t('Filter', 'Filtern'));
    filter.type = 'submit';
    filter.title = t('Filter the current view across all pages', 'Nur die aktuelle Ansicht filtern, über alle Seiten');
    submit.type = 'submit';
    for (const [action, icon] of [[submit, 'search'], [filter, 'filter']]) {
      const label = action.textContent;
      action.setAttribute('aria-label', label);
      action.textContent = '';
      action.append(element('i', 'ti ti-' + icon), element('span', '', label));
    }
    form.append(field, submit, filter);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const term = input.value.trim();
      if (!term) return reset();
      const native = nativeForm();
      const url = new URL(root + '/front/ticket.php', location.origin);
      const params = url.searchParams;
      params.set('reset', 'reset');
      const grouped = event.submitter === filter;
      if (grouped) {
        if (!canFilter(native)) {
          input.setCustomValidity(t('Cannot read the current view. Reload the list and try again.', 'Die aktuelle Ansicht konnte nicht gelesen werden. Bitte lade die Liste neu.'));
          input.reportValidity();
          input.setCustomValidity('');
          return;
        }
        copyView(native, params);
        params.set('criteria[1][link]', 'AND');
      } else {
        params.set('is_deleted', '0');
        params.set('sort[0]', '19');
        params.set('order[0]', 'DESC');
        params.set('criteria[0][link]', 'AND');
        params.set('criteria[0][field]', '12');
        params.set('criteria[0][searchtype]', 'equals');
        params.set('criteria[0][value]', 'all');
      }
      const criteria = /^#?\d+$/.test(term)
        ? [[2, 'equals', term.replace('#', '')]]
        : [[1, 'contains', term], [21, 'contains', term]];
      criteria.forEach(([field, searchtype, value], i) => {
        const prefix = grouped ? 'criteria[1][criteria][' + i + ']' : 'criteria[' + (i + 1) + ']';
        const values = {link: i === 1 ? 'OR' : 'AND', field, searchtype, value};
        for (const [key, val] of Object.entries(values)) params.set(prefix + '[' + key + ']', val);
      });
      if (native) {
        const view = state?.view || originalView(native);
        try {
          sessionStorage.setItem(storageKey, JSON.stringify({key: criteriaKey(params), term, view, filtered: grouped}));
        } catch { /* Suche bleibt auch ohne Sitzungsspeicher möglich. */ }
      }
      location.assign(url);
    });
    return {form, sync, get activeTerm() { return state?.term; }};
  }

  function saveViewButton(controls, native, search) {
    if (!native || controls.querySelector('.sp-save-view') || !('scope' in context)) return;
    const url = new URL(native.action);
    if (url.origin !== location.origin || url.pathname !== location.pathname
      || ![...url.searchParams.keys()].some(k => k.startsWith('criteria['))) return;
    const star = button('', 'btn btn-sm btn-icon sp-save-view');
    const title = t('Save as private filter', 'Als eigenen Suchfilter speichern');
    star.title = title;
    star.setAttribute('aria-label', title);
    star.append(element('i', 'ti ti-star'));
    search.form.after(star);
    star.addEventListener('click', () => {
      const term = search.form.querySelector('input');
      if (term.value.trim() !== (search.activeTerm || '')) {
        term.setCustomValidity(t('Apply or clear your search first.', 'Bitte den Suchbegriff zuerst anwenden oder löschen.'));
        term.reportValidity();
        term.setCustomValidity('');
        term.focus();
        return;
      }
      const params = new URLSearchParams();
      for (const [key, value] of listUrl(native).searchParams) {
        if (/^(criteria|metacriteria|sort|order)\[/.test(key) || ['is_deleted', 'as_map', 'browse', 'unpublished'].includes(key)) {
          params.append(key, value);
        }
      }
      params.set('sp_scope', context.scope);
      params.set('sp_group', controls.querySelector('.sp-group-label')?.dataset.field || 'none');
      const dialog = element('dialog', 'sp-save-dialog');
      dialog.setAttribute('aria-label', title);
      const form = element('form', '');
      const input = element('input', 'form-control');
      input.required = true;
      input.maxLength = 255;
      input.placeholder = t('Filter name', 'Name des Suchfilters');
      input.setAttribute('aria-label', input.placeholder);
      input.autofocus = true;
      const actions = element('div', 'btn-list');
      const cancel = button(t('Cancel', 'Abbrechen'), 'btn');
      const save = element('button', 'btn btn-primary', t('Save', 'Speichern'));
      save.type = 'submit';
      const message = element('div', 'text-secondary');
      input.pattern = '.*\\S.*';
      message.setAttribute('role', 'status');
      actions.append(cancel, save);
      form.append(element('strong', '', title), input, message, actions);
      dialog.append(form);
      document.body.append(dialog);
      cancel.addEventListener('click', () => dialog.close());
      dialog.addEventListener('cancel', event => { if (cancel.disabled) event.preventDefault(); });
      dialog.addEventListener('close', () => dialog.remove(), {once:true});
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const name = input.value.trim();
        if (!name || save.disabled) return input.focus();
        input.disabled = save.disabled = cancel.disabled = true;
        save.textContent = t('Saving …', 'Speichere …');
        try {
          const response = await fetch(root + '/ajax/savedsearch.php', {
            signal:AbortSignal.timeout(15000),
            method:'POST', redirect:'error', headers:{'X-Requested-With':'XMLHttpRequest'},
            body:new URLSearchParams({name, type:'1', itemtype:'Ticket', is_private:'1', users_id:context.user,
              entities_id:context.activeEntity, is_recursive:'1', url:location.pathname + '?' + params}),
          });
          if (!response.ok || !(await response.json()).success) throw new Error('Save failed');
          save.textContent = t('Saved', 'Gespeichert');
          cancel.disabled = false;
          cancel.textContent = t('Close', 'Schließen');
          location.reload();
        } catch {
          save.hidden = true;
          cancel.textContent = t('Close', 'Schließen');
          cancel.disabled = false;
          message.textContent = t('Save not confirmed. Check your filters before retrying.',
            'Speichern nicht bestätigt. Bitte vor einem neuen Versuch die Suchfilter prüfen.');
        }
      });
      dialog.showModal();
    });
  }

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
    more.title = t('More ticket actions', 'Weitere Ticketaktionen');
    more.setAttribute('aria-label', more.title);
    more.append(element('i', 'ti ti-dots'));
    more.dataset.bsToggle = 'dropdown';
    more.dataset.bsAutoClose = 'outside';
    more.dataset.bsPopperConfig = JSON.stringify({strategy: 'fixed'});
    more.setAttribute('aria-expanded', 'false');
    const menu = element('div', 'dropdown-menu dropdown-menu-end sp-tools');
    menu.setAttribute('aria-label', t('More ticket actions', 'Weitere Ticketaktionen'));
    // Originalelemente behalten, insbesondere die Ereignisse für Spalten und Export.
    menu.append(...actions);
    tools.classList.add('dropdown');
    tools.append(more, menu);
    const labels = [
      ['.refresh-search', t('Refresh', 'Aktualisieren')],
      ['.show_displaypreference_modal', t('Select columns', 'Spalten auswählen')],
      ['button:has(.ti-trash)', menu.querySelector('button[aria-pressed=true]:has(.ti-trash)') ? t('Leave trash', 'Papierkorb verlassen') : t('Show trash', 'Papierkorb anzeigen')],
      ['button[name="export"]', t('Export', 'Exportieren')],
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

  function autoRefresh(output) {
    const interval = 15000;
    let lastChange = Date.now();
    let filtersDirty = false;
    const markDirty = event => {
      if (event.target.closest('.search-form-container')) filtersDirty = true;
    };
    output.addEventListener('change', markDirty);
    output.addEventListener('input', markDirty);
    const postpone = () => { lastChange = Date.now(); };
    output.addEventListener('input', postpone);
    output.addEventListener('click', postpone);
    document.addEventListener('visibilitychange', postpone);
    const timer = setInterval(() => {
      if (!output.isConnected) return clearInterval(timer);
      const $ = window.jQuery;
      if (typeof $ !== 'function' || $.active || filtersDirty || document.hidden || !navigator.onLine || Date.now() - lastChange < interval) return;
      if (document.querySelector('.sp-save-dialog[open], .sp-ticket-peek, .modal.show, .dropdown-menu.show, .select2-container--open, .offcanvas.show')) return;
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
        const spinner = Object.getOwnPropertyDescriptor(view, 'showLoadingSpinner');
        try {
          if (typeof view.showLoadingSpinner === 'function') view.showLoadingSpinner = () => {};
          view.push_history = false;
          postpone();
          view.refreshResults();
        } finally {
          view.push_history = history;
          if (spinner) Object.defineProperty(view, 'showLoadingSpinner', spinner);
          else delete view.showLoadingSpinner;
        }
      } catch {
        // Stop automatic retries; GLPI's manual refresh remains available.
        clearInterval(timer);
      }
    }, interval);
    return () => {
      filtersDirty = false;
      postpone();
    };
  }

  let entityApp;
  let entityFailed = false;
  async function changeEntity(id, recursive = false, target = null) {
    try {
      const response = await fetch(root + '/Session/ChangeEntity', {
        method: 'POST', headers: {'X-Requested-With': 'XMLHttpRequest'},
        body: new URLSearchParams(id === null ? {full_structure: 'true'} : {id, is_recursive: String(recursive)}),
      });
      if (!response.ok || response.redirected) throw new Error('Entity change failed');
      if (target) location.assign(target);
      else location.reload();
    } catch {
      window.glpi_toast_error?.(t('Could not change entity.', 'Einheit konnte nicht gewechselt werden.'));
    }
  }

  function menuSearch({list, trigger}, label) {
    const field = element('div', 'sp-menu-search');
    const input = element('input', 'form-control form-control-sm');
    input.type = 'search';
    input.placeholder = label;
    input.setAttribute('aria-label', label);
    input.setAttribute('form', 'sp-menu-only');
    input.autocomplete = 'off';
    field.append(element('i', 'ti ti-search'), input);
    list.before(field);
    const empty = element('div', 'text-muted p-2', t('No matches', 'Keine Treffer'));
    empty.hidden = true;
    empty.setAttribute('role', 'status');
    list.after(empty);
    const filter = () => {
      const term = input.value.trim().toLocaleLowerCase();
      const entries = [...list.querySelectorAll('button.dropdown-item')];
      let found = false;
      for (const entry of entries) {
        const name = entry.querySelector('span')?.textContent || entry.textContent;
        entry.hidden = !name.toLocaleLowerCase().includes(term);
        entry.classList.toggle('sp-match', !entry.hidden);
        if (!entry.hidden) {
          found = true;
          // Preserve the path to each matching child, including duplicate names.
          for (let parent = entry.closest('ul')?.parentElement?.closest('li'); parent && list.contains(parent);
            parent = parent.parentElement?.closest('li')) {
            parent.firstElementChild.hidden = false;
          }
        }
      }
      empty.hidden = !term || found || !entries.length;
      list.scrollTop = 0;
      window.bootstrap.Dropdown.getInstance(trigger)?.update();
    };
    input.addEventListener('input', filter);
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === 'ArrowDown') {
        event.preventDefault();
        list.querySelector('button.sp-match:not(:disabled)')?.focus();
      }
    });
    trigger.addEventListener('shown.bs.dropdown', () => input.focus({preventScroll: true}));
    trigger.addEventListener('hidden.bs.dropdown', () => { input.value = ''; filter(); });
    return filter;
  }

  function entityMenu(wrapper) {
    const original = wrapper.querySelector('.entity-dropdown-toggle');
    if (!original || !window.bootstrap?.Dropdown) return;
    const all = t('All entities', 'Alle Einheiten');
    const controls = listMenu(wrapper, 'entities', 'stack', context.entity, t('Entity', 'Einheit'));
    const {trigger, list} = controls;
    const filter = menuSearch(controls, t('Find entity', 'Einheit finden'));
    trigger.title = context.entityTitle || context.entity;
    wrapper.classList.add('sp-entity-native');
    if (!context.all) clearChoice(controls, t('Reset entity', 'Einheit zurücksetzen'), () => changeEntity(null));
    advancedRules(controls, original, t('Advanced entity selection', 'Erweiterte Einheitenauswahl'));
    let loading = false;
    trigger.addEventListener('show.bs.dropdown', async () => {
      if (loading || list.querySelector('button')) return;
      loading = true;
      list.textContent = t('Loading …', 'Laden …');
      try {
        const response = await fetch(root + '/ajax/entitytreesons.php', {headers: {'X-Requested-With': 'XMLHttpRequest'}});
        if (!response.ok) throw new Error('Entity list unavailable');
        const tree = await response.json();
        const branch = (nodes, path) => {
          const children = element('ul', 'sp-entity-branch');
          for (const node of [...nodes].sort((a, b) => alphabet.compare(a.label, b.label))) {
            const full = [...path, node.label];
            const row = element('li', '');
            const item = choice(row, node.children?.length ? 'building-community' : 'building', node.label,
              () => changeEntity(node.key), !context.all && node.selected ? 'check' : '');
            item.title = full.join(' › ');
            item.disabled = !Number.isInteger(node.key) || node.key < 0;
            if (node.children?.length) row.append(branch(node.children, full));
            children.append(row);
          }
          return children;
        };
        list.replaceChildren();
        choice(list, 'stack', all, () => changeEntity(null), context.all ? 'check' : '');
        list.append(branch(tree, []));
        filter();
      } catch {
        list.textContent = t('Use advanced entity selection.', 'Bitte erweiterte Einheitenauswahl verwenden.');
      } finally {
        loading = false;
      }
    });
  }

  function mountEntity(controls) {
    if (!context.multiple || entityFailed) return;
    const target = controls.querySelector('.primary-controls');
    const component = window.Vue?.components?.['EntitySelector/EntitySelector']?.component;
    if (!target || !component || typeof window.Vue?.createApp !== 'function' || target.querySelector('.sp-entity-quick')) return;
    const wrapper = element('div', 'dropdown sp-entity-quick me-1 me-xl-2');
    target.prepend(wrapper);
    try {
      entityApp?.unmount();
      entityApp = window.Vue.createApp(component, {
        current_entity: context.entityTitle || context.entity,
        current_entity_short: context.entity,
      });
      entityApp.mount(wrapper);
    } catch {
      wrapper.remove();
      entityApp = null;
      entityFailed = true;
      return;
    }
    if (wrapper.querySelector('.entity-dropdown-toggle')) prepareEntity(wrapper);
    else {
      const ready = new MutationObserver(() => {
        if (!wrapper.querySelector('.entity-dropdown-toggle')) return;
        ready.disconnect();
        if (wrapper.isConnected) prepareEntity(wrapper);
      });
      ready.observe(wrapper, {childList: true, subtree: true});
    }
  }

  function prepareEntity(wrapper) {
    entityMenu(wrapper);
    // Im Suchformular dürfen die Vue-Schaltflächen keine Ticketsuche absenden.
    wrapper.querySelectorAll('button').forEach(control => { control.type = 'button'; });
    wrapper.querySelector('input')?.setAttribute('form', 'sp-entity-only');
    wrapper.addEventListener('keydown', event => {
      if (event.key === 'Enter' && event.target.matches('input')) event.preventDefault();
    });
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

  function shortenDate(cell, today, yesterday) {
    const value = cell?.querySelector(':scope > span.text-nowrap');
    const full = value?.textContent.trim();
    const date = ticketDate(full)?.toDateString();
    if (!date || value.childElementCount) return;
    const time = full.split(' ')[1].slice(0, 5);
    value.classList.toggle('sp-today', date === today);
    const label = date === today ? t('Today', 'Heute') : date === yesterday ? t('Yesterday', 'Gestern') : '';
    if (!label) return;
    value.title = full;
    value.setAttribute('aria-label', full);
    value.textContent = label + ', ' + time;
  }

  const dimensions = new Map([
    ['12', t('Status', 'Status')], ['80', t('Entity', 'Einheit')], ['5', t('Assignee', 'Bearbeiter')],
    ['4', t('Requester', 'Anforderer')], ['19', t('Last update', 'Änderungsdatum')],
    ['15', t('Creation date', 'Erstellungsdatum')], ['3', t('Priority', 'Priorität')], ['7', t('Category', 'Kategorie')],
  ]);
  const periods = {today: t('Today', 'Heute'), yesterday: t('Yesterday', 'Gestern'),
    week: t('Earlier this week', 'Diese Woche'), older: t('Older', 'Älter'), future: t('Future', 'Zukünftig')};
  const foldedGroups = new Set();
  function preference(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(storagePrefix + key);
      localStorage.setItem(storagePrefix + key, value);
    } catch { /* Optional, scoped to this browser. */ }
  }

  function selectField(label, choices) {
    const select = element('select', 'form-select form-select-sm');
    select.setAttribute('aria-label', label);
    for (const [value, name] of choices) select.add(new Option(name, value));
    return select;
  }

  function statusStyle(table, menu, targets) {
    const label = t('Status display', 'Statusanzeige');
    const modes = [['both', t('Icon and text', 'Symbol und Text')], ['icon', t('Icon only', 'Nur Symbol')],
      ['text', t('Text only', 'Nur Text')]];
    if (targets.length) modes.unshift(['subject', t('Icon before subject', 'Symbol vor dem Anliegen')]);
    const style = selectField(label, modes);
    const saved = preference('statusStyle');
    style.value = modes.some(([id]) => id === saved) ? saved : modes[0][0];
    const apply = () => {
      table.dataset.statusStyle = style.value;
      for (const {link, cell, badge} of targets) {
        if (style.value === 'subject') link.before(badge);
        else cell.append(badge);
      }
      const hidden = table.classList.contains('sp-grouped') || style.value === 'subject';
      for (const cell of table.querySelectorAll('.sp-status-group th')) {
        cell.colSpan = table.tHead.rows[0].cells.length - table.querySelectorAll('thead .sp-merged').length - Number(hidden);
      }
    };
    apply();
    if (!menu) return;
    const setting = element('label', 'sp-status-style', label);
    setting.append(style);
    setting.addEventListener('click', event => event.stopPropagation());
    style.addEventListener('change', () => {
      apply();
      preference('statusStyle', style.value);
    });
    insertAction(menu, setting, label);
  }

  function listUrl(native) {
    const url = new URL(native.action);
    copyFlags(native, url.searchParams);
    url.searchParams.set('reset', 'reset');
    url.searchParams.delete('start');
    return url;
  }

  function orderedUrl(native, previous, next) {
    const url = listUrl(native);
    const params = url.searchParams;
    const sorts = [];
    for (const key of [...params.keys()]) {
      if (key.startsWith('sort[')) {
        const field = params.get(key);
        if (field !== next && !(field === previous && !sorts.length)) {
          sorts.push([field, params.get(key.replace('sort', 'order')) || 'ASC']);
        }
      }
    }
    for (const key of [...params.keys()]) {
      if (key.startsWith('sort[') || key.startsWith('order[')) params.delete(key);
    }
    if (next) sorts.unshift([next, ['19', '15', '3'].includes(next) ? 'DESC' : 'ASC']);
    if (!sorts.length) sorts.push(['19', 'DESC']);
    sorts.forEach(([field, order], i) => {
      params.set('sort[' + i + ']', field);
      params.set('order[' + i + ']', order);
    });
    return url;
  }

  async function summary(native, field, ids = []) {
    const params = listUrl(native).searchParams;
    params.set('dimension', field);
    if (ids.length) params.set('visible', ids.join(','));
    const response = await fetch(root + '/plugins/superpowers/ajax/ticket_groups.php?' + params, {cache: 'no-store'});
    if (!response.ok) throw new Error('Ticket groups unavailable');
    return response.json();
  }

  function groupName(field, group) {
    if (field === '19' || field === '15') return periods[group.key];
    return group.label || (field === '5' ? t('Unassigned', 'Nicht zugeteilt') : t('Not specified', 'Keine Angabe'));
  }

  const fieldIcons = {1: 'text-caption', 2: 'hash', 3: 'flag', 4: 'user', 5: 'user-check', 7: 'tag',
    12: 'circle-dot', 15: 'calendar-plus', 19: 'clock', 80: 'stack'};

  function listMenu(anchor, kind, icon, caption, title) {
    const wrapper = element('div', 'dropdown sp-preset sp-' + kind);
    const trigger = button('', 'btn btn-sm dropdown-toggle sp-list-button');
    trigger.dataset.bsToggle = 'dropdown';
    trigger.dataset.bsAutoClose = 'outside';
    trigger.dataset.bsPopperConfig = JSON.stringify({strategy: 'fixed'});
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', title + (title === caption ? '' : ': ' + caption));
    trigger.title = trigger.getAttribute('aria-label');
    trigger.append(element('i', 'ti ti-' + icon), element('span', 'text-truncate', caption));
    const menu = element('div', 'dropdown-menu sp-preset-menu');
    const list = element('div', 'sp-preset-list');
    menu.append(list);
    wrapper.append(trigger, menu);
    anchor.before(wrapper);
    return {wrapper, trigger, menu, list};
  }

  function clearChoice({wrapper, trigger}, label, reset) {
    const clear = button('', 'sp-choice-clear');
    clear.title = label;
    clear.setAttribute('aria-label', label);
    clear.append(element('i', 'ti ti-x'));
    clear.addEventListener('click', reset);
    trigger.classList.add('sp-chosen');
    wrapper.append(clear);
  }

  function choice(parent, icon, text, click, mark = '') {
    const item = button('', 'dropdown-item');
    item.append(element('i', 'ti ti-' + icon), element('span', '', text));
    if (mark) item.append(element('i', 'ms-auto ti ti-' + mark));
    if (mark === 'check') item.setAttribute('aria-current', 'true');
    item.addEventListener('click', click);
    parent.append(item);
    return item;
  }

  function advancedRules({menu, trigger}, original, title) {
    original.classList.add('sp-native-rules');
    original.tabIndex = -1;
    original.setAttribute('aria-label', title);
    choice(menu, 'adjustments-horizontal', title, () => {
      window.bootstrap.Dropdown.getInstance(trigger)?.hide();
      // Let Bootstrap finish handling the outside click before opening the native panel.
      setTimeout(() => {
        if (!original.isConnected) return;
        window.bootstrap.Dropdown.getOrCreateInstance(original, {reference: trigger}).show();
      }, 0);
    });
    original.addEventListener('hidden.bs.dropdown', () => {
      if (document.activeElement === original || original.nextElementSibling?.contains(document.activeElement)) trigger.focus();
    });
  }

  function shortField(id) {
    if (id === '19') return t('Updated', 'Geändert');
    if (id === '15') return t('Created', 'Erstellt');
    return dimensions.get(id);
  }

  function quickSort(card, native, grouped) {
    const original = card.querySelector('.show-search-sorts');
    if (!original || !original.nextElementSibling?.matches('.dropdown-menu') || !window.bootstrap?.Dropdown) return;
    const params = new URL(native.action).searchParams;
    const index = grouped ? 1 : 0;
    const current = params.get('sort[' + index + ']');
    const order = params.get('order[' + index + ']');
    const fields = new Map([...dimensions, ['1', t('Subject', 'Anliegen')], ['2', t('Ticket number', 'Ticketnummer')]]);
    const allowed = new Set([...original.nextElementSibling.querySelectorAll('select[name="sort[]"] option')].map(option => option.value));
    const title = t('Sort', 'Sortieren');
    const caption = shortField(current) || fields.get(current) || original.querySelector('span')?.textContent.trim() || title;
    const controls = listMenu(original, 'quick-sort', current ? (order === 'ASC' ? 'arrow-up' : 'arrow-down') : 'arrows-sort', caption, title);
    const choose = (id, direction) => {
      const url = listUrl(native);
      for (const key of [...url.searchParams.keys()]) {
        if (key.startsWith('sort[') || key.startsWith('order[')) url.searchParams.delete(key);
      }
      if (grouped) {
        url.searchParams.set('sort[0]', grouped);
        url.searchParams.set('order[0]', grouped === id ? direction : params.get('order[0]') || 'ASC');
      }
      if (id !== grouped) {
        url.searchParams.set('sort[' + index + ']', id);
        url.searchParams.set('order[' + index + ']', direction);
      }
      location.assign(url);
    };
    if (current && (current !== '19' || order !== 'DESC' || params.has('sort[' + (index + 1) + ']'))) {
      clearChoice(controls, t('Reset sorting', 'Sortierung zurücksetzen'), () => choose('19', 'DESC'));
    }
    for (const [id, name] of [...fields].sort((a, b) => alphabet.compare(a[1], b[1]))) {
      if (id === grouped || (allowed.size && !allowed.has(id))) continue;
      const direction = current === id ? (order === 'ASC' ? 'DESC' : 'ASC') : ['2', '3', '15', '19'].includes(id) ? 'DESC' : 'ASC';
      const item = choice(controls.list, fieldIcons[id], name, () => choose(id, direction),
        current === id ? (order === 'ASC' ? 'arrow-up' : 'arrow-down') : '');
      item.title = direction === 'ASC' ? t('Sort ascending', 'Aufsteigend sortieren') : t('Sort descending', 'Absteigend sortieren');
      if (current === id) item.setAttribute('aria-current', 'true');
    }
    advancedRules(controls, original, t('Advanced sorting', 'Erweiterte Sortierung'));
  }

  function statusIcon(value) {
    const state = ['', 'new', 'assigned', 'planned', 'waiting', 'solved', 'closed'][Number(value)];
    const icon = element('i', 'itilstatus ti ' + (state === 'solved' ? 'ti-circle ' : 'ti-circle-filled ') + state);
    icon.setAttribute('aria-hidden', 'true');
    return icon;
  }

  // Each quick filter wraps the previous search in (criteria) AND (single rule).
  // Stop at the first other structure so native OR groups and saved searches stay intact.
  function quickLayers(native, params, shortcuts, dates) {
    const layers = [];
    const criteria = [...params].filter(([key]) => key.startsWith('criteria['));
    let prefix = 'criteria';
    while (params.get(prefix + '[0][link]') === 'AND' && params.get(prefix + '[1][link]') === 'AND') {
      const nested = prefix + '[0][criteria]';
      const rule = prefix + '[1]';
      const field = params.get(rule + '[field]');
      const value = params.get(rule + '[value]');
      const type = params.get(rule + '[searchtype]');
      const date = dates.find(([key]) => key === value);
      if (!dimensions.has(field) || value === null || (type !== 'equals' && !(type === 'morethan' && date))) break;
      const keys = criteria.filter(([key]) => key.startsWith(prefix + '[') && !key.startsWith(nested + '['));
      if (keys.length !== 5 || !criteria.some(([key]) => key.startsWith(nested + '['))) break;
      const input = native.elements.namedItem(rule + '[value]');
      const selected = input?.selectedOptions?.[0]?.textContent.trim();
      const shortcut = shortcuts.find(([, , id, val]) => field === id && value === val);
      const label = shortcut?.[1] || dimensions.get(field) + ': ' + (date?.[1] || selected || value);
      layers.unshift({field, value, label, keys, prefix});
      prefix = nested;
    }
    const remove = layer => {
      const url = listUrl(native);
      for (const [key] of criteria) url.searchParams.delete(key);
      let target = 'criteria';
      for (const entry of [...layers].reverse()) {
        if (!layer || layer === entry) continue;
        for (const [key, val] of entry.keys) {
          url.searchParams.append(target + key.slice(entry.prefix.length), val);
        }
        target += '[0][criteria]';
      }
      for (const [key, val] of criteria) {
        if (key.startsWith(prefix + '[')) url.searchParams.append(target + key.slice(prefix.length), val);
      }
      location.assign(url);
    };
    return {layers, remove};
  }

  function activeFilters(controls, layers, remove) {
    const title = t('Active filters', 'Aktive Filter');
    const box = element('div', 'sp-active-filters');
    box.append(element('strong', '', title));
    for (const layer of layers) {
      const chip = element('div', 'sp-filter-chip');
      if (layer.field === '12') chip.append(statusIcon(layer.value));
      const clear = button('', '');
      clear.title = t('Remove filter: ', 'Filter entfernen: ') + layer.label;
      clear.setAttribute('aria-label', clear.title);
      clear.append(element('i', 'ti ti-x'));
      clear.addEventListener('click', () => remove(layer));
      chip.append(element('span', '', layer.label), clear);
      box.append(chip);
    }
    controls.menu.prepend(box);
    clearChoice(controls, t('Clear all quick filters', 'Alle Schnellfilter entfernen'), () => remove());
  }

  function quickFilters(card, native) {
    const advanced = card.querySelector('.show-search-filters');
    if (!advanced?.nextElementSibling?.matches('.dropdown-menu') || !window.bootstrap?.Dropdown
      || new URL(native.action).origin !== location.origin || new URL(native.action).pathname !== location.pathname) return;
    const name = advanced.querySelector('span')?.textContent.trim();
    const params = new URL(native.action).searchParams;
    const standard = params.get('criteria[0][field]') === '12' && params.get('criteria[0][value]') === 'notold'
      && !params.has('criteria[1][field]') && !params.has('criteria[1][criteria][0][field]');
    const shortcuts = [
      ['mine', t('Assigned to me', 'Mir zugeteilt'), '5', String(context.user)],
      ['new', t('New tickets', 'Neue Tickets'), '12', '1'],
      ['free', t('Unassigned', 'Nicht zugeteilt'), '5', '0'],
    ];
    const dates = [['TODAY', t('Today', 'Heute')], ['-7DAY', t('Last 7 days', 'Letzte 7 Tage')], ['-30DAY', t('Last 30 days', 'Letzte 30 Tage')]];
    const {layers, remove} = quickLayers(native, params, shortcuts, dates);
    const base = name && name !== t('Search', 'Suchen') && !(standard && name === 'Status') ? name : t('Filters', 'Filter');
    const caption = layers.length > 1 ? t('Filters', 'Filter') : layers[0]?.label || base;
    const controls = listMenu(advanced, 'quick-filters', 'filter', caption, t('Filters', 'Filter'));
    const {trigger, menu, list} = controls;
    trigger.classList.toggle('sp-chosen', layers.length > 0 || caption !== t('Filters', 'Filter'));
    if (layers.length) {
      trigger.append(element('span', 'sp-count', String(layers.length)));
      trigger.title += ' (' + layers.length + ')';
      trigger.setAttribute('aria-label', trigger.title);
    }
    const options = element('div', 'sp-filter-values sp-preset-list');
    options.hidden = true;
    menu.append(options);
    advancedRules(controls, advanced, t('Advanced filters', 'Erweiterte Filter'));
    if (layers.length) {
      activeFilters(controls, layers, remove);
    } else if (!standard && !appliedSearch(params) && params.has('criteria[0][field]')
      && !(params.get('criteria[0][value]') === 'all' && !params.has('criteria[1][field]'))) {
      clearChoice(controls, t('Reset filter', 'Filter zurücksetzen'), () => {
        const url = listUrl(native);
        for (const key of [...url.searchParams.keys()]) {
          if (key.startsWith('criteria[') || key.startsWith('metacriteria[')) url.searchParams.delete(key);
        }
        url.searchParams.set('criteria[0][field]', '12');
        url.searchParams.set('criteria[0][searchtype]', 'equals');
        url.searchParams.set('criteria[0][value]', 'notold');
        location.assign(url);
      });
    }
    const apply = (id, value, type) => {
      if (layers.some(layer => layer.field === id && layer.value === String(value))) {
        window.bootstrap.Dropdown.getInstance(trigger)?.hide();
        return;
      }
      const url = new URL(root + '/front/ticket.php', location.origin);
      const params = url.searchParams;
      params.set('reset', 'reset');
      copyView(native, params);
      params.set('criteria[1][link]', 'AND');
      params.set('criteria[1][field]', id);
      params.set('criteria[1][searchtype]', type);
      params.set('criteria[1][value]', value);
      location.assign(url);
    };
    let active;
    function back() {
      active = null;
      list.hidden = false;
      options.hidden = true;
    }
    trigger.addEventListener('hidden.bs.dropdown', back);
    const fields = [...dimensions].filter(([id]) => id !== '7' && id !== '80');
    fields.push(...shortcuts);
    for (const [id, label, preset, value] of fields.sort((a, b) => alphabet.compare(a[1], b[1]))) {
      if (preset) {
        if (layers.some(layer => layer.field === preset && layer.value === value)) continue;
        const item = choice(list, fieldIcons[preset], label, () => apply(preset, value, 'equals'));
        if (preset === '12') item.firstElementChild.replaceWith(statusIcon(value));
        continue;
      }
      const entry = choice(list, fieldIcons[id], label, async () => {
        active = id;
        list.hidden = true;
        options.hidden = false;
        options.replaceChildren();
        const previous = choice(options, 'arrow-left', label, () => { back(); entry.focus(); });
        previous.focus();
        const values = element('div', '');
        options.append(values);
        if (id === '19' || id === '15') {
          for (const [value, text] of dates.sort((a, b) => alphabet.compare(a[1], b[1]))) {
            choice(values, 'calendar', text, () => apply(id, value, 'morethan'));
          }
          return;
        }
        values.textContent = t('Loading …', 'Laden …');
        try {
          const {groups, people} = await summary(native, id);
          if (active !== id) return;
          values.replaceChildren();
          for (const group of (people || groups).sort((a, b) => alphabet.compare(groupName(id, a), groupName(id, b)))) {
            const value = group.key || '0';
            if (value == null || String(value).includes(',')) continue;
            const item = choice(values, fieldIcons[id], groupName(id, group), () => apply(id, value, 'equals'));
            if (id === '12') item.firstElementChild.replaceWith(statusIcon(value));
            item.append(element('small', 'ms-auto text-muted', String(group.count)));
          }
          if (!values.childElementCount) values.textContent = t('No matches', 'Keine Treffer');
        } catch {
          if (active === id) values.textContent = t('Use advanced filters.', 'Bitte erweiterte Filter verwenden.');
        }
        window.bootstrap.Dropdown.getInstance(trigger)?.update();
      }, 'chevron-right');
    }
  }

  function groupNavigation(group, field, native) {
    const {trigger, menu, list: fields} = group;
    const panel = element('div', 'sp-group-values');
    const back = choice(panel, 'arrow-left', t('Change grouping', 'Gruppierung ändern'), () => {
      panel.hidden = true;
      fields.hidden = false;
      fields.querySelector('[aria-current]')?.focus();
      window.bootstrap.Dropdown.getInstance(trigger)?.update();
    });
    const list = element('div', 'sp-preset-list', t('Loading …', 'Laden …'));
    panel.append(list);
    menu.append(panel);
    const filter = menuSearch({trigger, list}, t('Search …', 'Suchen …'));
    const input = panel.querySelector('input');
    const show = () => {
      fields.hidden = true;
      panel.hidden = false;
      input.value = '';
      filter();
      if (trigger.getAttribute('aria-expanded') === 'true') input.focus();
    };
    choice(panel, 'list', t('Show all groups', 'Alle Gruppen anzeigen'), () => {
      window.bootstrap.Dropdown.getInstance(trigger)?.hide();
      const url = listUrl(native);
      foldedGroups.clear();
      if (Number(new URL(native.action).searchParams.get('start') || new URL(location.href).searchParams.get('start'))) {
        location.assign(url);
      } else {
        for (const toggle of trigger.closest('.search-card').querySelectorAll('.sp-status-group button[aria-expanded=false]')) toggle.click();
        trigger.focus();
      }
    });
    show();
    trigger.addEventListener('show.bs.dropdown', show);
    if (location.hash === '#sp-pick-group-' + field) {
      history.replaceState(history.state, '', location.href.split('#')[0]);
      window.bootstrap.Dropdown.getOrCreateInstance(trigger).show();
    }
    return {trigger, list, filter, show, unavailable: () => {
      list.textContent = t('Groups unavailable', 'Gruppen nicht verfügbar');
      if (document.activeElement === input) back.focus();
      input.disabled = true;
    }};
  }

  function groupChoices(list, field, groups, go) {
    const add = (parent, name, group, icon) => {
      const item = choice(parent, icon, name, () => go(group));
      item.append(element('small', 'ms-auto text-muted', String(group.count)));
      return item;
    };
    if (field !== '80') {
      for (const group of groups.sort((a, b) => alphabet.compare(groupName(field, a), groupName(field, b)))) {
        add(list, groupName(field, group), group, fieldIcons[field]);
      }
      return;
    }
    // Build the hierarchy from the result paths, not all entities in the session.
    const tree = new Map();
    for (const group of groups) {
      let children = tree;
      const path = groupName(field, group).split(' > ');
      path.forEach((name, i) => {
        if (!children.has(name)) children.set(name, {name, children: new Map()});
        const node = children.get(name);
        if (i === path.length - 1) node.group = group;
        children = node.children;
      });
    }
    const branch = nodes => {
      const ul = element('ul', 'sp-entity-branch');
      for (const node of [...nodes.values()].sort((a, b) => alphabet.compare(a.name, b.name))) {
        const row = element('li', '');
        const icon = node.children.size ? 'building-community' : 'building';
        if (node.group) add(row, node.name, node.group, icon).title = node.group.label;
        else choice(row, icon, node.name, () => {}).disabled = true;
        if (node.children.size) row.append(branch(node.children));
        ul.append(row);
      }
      return ul;
    };
    list.append(branch(tree));
  }

  // Use only the previous render of this exact page during an idle AJAX replacement.
  // Revalidate against GLPI, including changes to tickets on other pages.
  let lastGroups;
  function showGroups(table, rows, ids, field, result, jump, native, limit) {
    const groups = new Map(result.groups.map(group => [group.key, group]));
    const members = new Map();
    rows.forEach((row, i) => {
      const key = result.membership[ids[i]];
      if (!members.has(key)) members.set(key, []);
      members.get(key).push(row);
    });
    if ([...members.keys()].some(key => !groups.has(key))) throw new Error('Stale page');
    jump.list.replaceChildren();
    const go = target => {
      window.bootstrap.Dropdown.getInstance(jump.trigger)?.hide();
      const url = listUrl(native);
      url.searchParams.set('start', Math.floor(target.start / limit) * limit);
      url.hash = 'sp-group-' + target.start;
      if (members.has(target.key)) {
        const toggle = table.querySelector('#sp-group-' + target.start);
        if (toggle.getAttribute('aria-expanded') === 'false') toggle.click();
        toggle.focus();
        toggle.scrollIntoView({block: 'center'});
      } else location.assign(url);
    };
    groupChoices(jump.list, field, [...groups.values()], go);
    jump.filter();
    const hideStatus = field === '12' && !!table.querySelector('thead [data-searchopt-id="12"]');
    table.classList.toggle('sp-grouped', hideStatus);
    const body = table.tBodies[0];
    const fragment = document.createDocumentFragment();
    for (const [key, items] of members) {
      const group = groups.get(key);
      const heading = element('tr', 'sp-status-group');
      const cell = element('th', '');
      cell.colSpan = table.tHead.rows[0].cells.length - table.querySelectorAll('thead .sp-merged').length - Number(hideStatus || table.dataset.statusStyle === 'subject');
      const toggle = button('', '');
      toggle.id = 'sp-group-' + group.start;
      const token = field + ':' + key;
      const count = items.length === group.count ? String(group.count) : items.length + t(' of ', ' von ') + group.count;
      toggle.append(element('i', 'ti ti-chevron-down'), element('strong', '', groupName(field, group)), element('span', '', count));
      const expand = open => {
        if (!open && items.some(row => row.querySelector('.massive_action_checkbox:checked'))) open = true;
        toggle.setAttribute('aria-expanded', String(open));
        for (const row of items) row.hidden = !open;
        if (open) foldedGroups.delete(token);
        else foldedGroups.add(token);
      };
      expand(!foldedGroups.has(token));
      toggle.addEventListener('click', () => expand(foldedGroups.has(token)));
      cell.append(toggle);
      heading.append(cell);
      fragment.append(heading, ...items);
    }
    body.replaceChildren(fragment);
    if (/^#sp-group-[0-9]+$/.test(location.hash)) {
      const target = table.querySelector(location.hash);
      if (target) {
        if (target.getAttribute('aria-expanded') === 'false') target.click();
        target.focus();
        target.scrollIntoView({block: 'center'});
        history.replaceState(history.state, '', location.href.split('#')[0]);
      }
    }
  }

  function ticketGroups(table, card, rows) {
    const native = card.querySelector('form.search-form-container[action]');
    const sort = card.querySelector('.show-search-sorts');
    if (!native || !sort || new URL(native.action).origin !== location.origin
      || new URL(native.action).pathname !== location.pathname) return;
    const field = preference('groupBy') ?? (preference('groupStatus') === '1' ? '12' : '');
    const selected = dimensions.has(field) ? field : '';
    const first = new URL(native.action).searchParams.get('sort[0]');
    const title = t('Group', 'Gruppieren');
    const group = listMenu(sort, 'group-label', 'list-details', shortField(selected) || title, title);
    group.wrapper.dataset.field = selected;
    let jump;
    group.trigger.classList.toggle('sp-chosen', !!selected);
    const change = id => {
      if (id === selected) return jump?.show();
      preference('groupBy', id);
      const url = orderedUrl(native, selected, id);
      if (id && rows.length) url.hash = 'sp-pick-group-' + id;
      location.assign(url);
    };
    for (const [id, name] of [...dimensions].sort((a, b) => alphabet.compare(a[1], b[1]))) {
      choice(group.list, fieldIcons[id], name, () => change(id), selected === id ? 'check' : '');
    }
    if (selected) clearChoice(group, t('Reset grouping', 'Gruppierung zurücksetzen'), () => change(''));
    quickSort(card, native, selected);
    if (!selected || !rows.length) return;
    // GLPI sorts the entire result before pagination. Keep the user's other sort fields.
    if (first !== selected) {
      const url = orderedUrl(native, selected, selected);
      if (location.href !== url.href && new URL(location.href).searchParams.get('sort[0]') !== selected) location.replace(url);
      return;
    }
    const sortName = sort.querySelector('span');
    if (sortName?.textContent.includes(', ')) {
      sortName.textContent = sortName.textContent.split(', ').slice(1).join(', ');
    }
    const ids = rows.map(row => row.querySelector('.massive_action_checkbox')?.name?.split('[')[2]?.split(']')[0]
      || row.querySelector('[data-searchopt-content-id="2"]')?.textContent.trim()
      || new URL(row.querySelector('[data-searchopt-content-id="1"] a[href]')?.href || location.href).searchParams.get('id'));
    const limit = Number(card.querySelector('.search-limit-dropdown')?.value) || rows.length;
    jump = groupNavigation(group, selected, native);
    table.tHead.querySelector('.massive_action_checkbox')?.addEventListener('click', () => {
      for (const toggle of table.querySelectorAll('.sp-status-group button[aria-expanded=false]')) toggle.click();
    }, true);
    const applied = new URL(native.action).searchParams;
    if (applied.get('criteria[0][link]') === 'AND') applied.delete('criteria[0][link]');
    const signature = [selected, ids.join(','), limit, criteriaKey(applied)].join('|');
    const cached = lastGroups?.signature === signature && lastGroups.result;
    if (cached) showGroups(table, rows, ids, selected, cached, jump, native, limit);
    summary(native, selected, ids).then(result => {
      if (!table.isConnected) return;
      if (JSON.stringify(result) !== JSON.stringify(cached)) {
        showGroups(table, rows, ids, selected, result, jump, native, limit);
      }
      lastGroups = {signature, result};
    }).catch(() => {
      lastGroups = null;
      if (!table.isConnected) return;
      if (cached) {
        table.classList.remove('sp-grouped');
        for (const row of rows) row.hidden = false;
        table.tBodies[0].replaceChildren(...rows);
      }
      jump.unavailable();
    });
  }

  // A single, short-lived panel; never retain contact data across requests or result changes.
  let closePreview;
  function showPreview(anchor, info, pointerX) {
    closePreview?.();
    const controller = new AbortController();
    const options = {signal: controller.signal};
    const panel = element('aside', 'sp-ticket-peek card');
    panel.id = 'sp-ticket-preview';
    panel.setAttribute('aria-label', info.caption);
    anchor.setAttribute('aria-describedby', panel.id);
    const body = element('div', 'sp-ticket-peek-body');
    body.setAttribute('aria-live', 'polite');
    const caption = element('small', 'text-secondary', info.caption);
    const ticket = info.kind === 'ticket';
    if (ticket) {
      panel.classList.add('sp-ticket-summary');
      panel.append(caption);
    }
    panel.append(element('strong', '', info.name), body);
    document.body.append(panel);
    let timer;
    function close() {
      clearTimeout(timer);
      controller.abort();
      panel.remove();
      anchor.removeAttribute('aria-describedby');
      closePreview = null;
    }
    closePreview = close;
    const place = () => {
      const rect = (info.row || anchor).getBoundingClientRect();
      panel.style.left = Math.max(8, Math.min(pointerX ?? rect.left, innerWidth - panel.offsetWidth - 8)) + 'px';
      const above = rect.top - panel.offsetHeight - 5;
      const below = rect.bottom + 5;
      panel.style.top = Math.max(8, below + panel.offsetHeight < innerHeight - 8 ? below
        : above >= 8 ? above : innerHeight - panel.offsetHeight - 8) + 'px';
    };
    const keep = () => clearTimeout(timer);
    const leave = () => {
      keep();
      timer = setTimeout(() => {
        if (!panel.matches(':hover, :focus-within') && !(info.row || anchor).matches(':hover') && !anchor.matches(':focus-visible')) close();
      }, 220);
    };
    if (info.row) info.row.addEventListener('pointerleave', leave, options);
    for (const node of [anchor, panel]) {
      node.addEventListener('pointerenter', keep, options);
      node.addEventListener('pointerleave', leave, options);
      node.addEventListener('focusout', leave, options);
    }
    document.addEventListener('pointerdown', e => {
      if (!panel.contains(e.target) && !anchor.contains(e.target)) close();
    }, options);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (panel.contains(document.activeElement)) anchor.focus();
        close();
      } else if (e.key === 'Tab' && !e.shiftKey && document.activeElement === anchor && panel.querySelector('a')) {
        e.preventDefault();
        panel.querySelector('a').focus();
      }
    }, options);
    window.addEventListener('resize', close, options);
    document.addEventListener('scroll', e => { if (!panel.contains(e.target)) close(); }, {...options, capture: true});
    function line(label, value) {
      if (!value) return;
      const entry = element('div', label ? 'sp-peek-detail' : '');
      if (label) entry.append(element('span', 'text-secondary', label + ': '));
      entry.append(String(value));
      body.append(entry);
    }
    function action(text, href) {
      const link = element('a', 'sp-ticket-peek-link', text);
      link.setAttribute('href', href);
      body.append(link);
    }
    if (info.kind === 'person' && !info.user) {
      place();
      return;
    }
    if (info.kind === 'date') {
      const date = ticketDate(info.name);
      if (!date) return place();
      const minutes = (date.getTime() - Date.now()) / 60000;
      const format = new Intl.RelativeTimeFormat(german ? 'de' : 'en', {numeric: 'auto'});
      if (Number.isFinite(minutes)) {
        const [scale, unit] = Math.abs(minutes) < 60 ? [1, 'minute'] : Math.abs(minutes) < 1440 ? [60, 'hour'] : [1440, 'day'];
        line('', format.format(Math.round(minutes / scale), unit));
      }
      place();
      return;
    }
    body.textContent = t('Loading …', 'Wird geladen …');
    place();
    const params = new URLSearchParams({kind: info.kind, id: info.id});
    if (info.user) {
      params.set('user', info.user);
      params.set('field', info.field);
    }
    fetch(root + '/plugins/superpowers/ajax/ticket_preview.php?' + params, {...options, cache: 'no-store', redirect: 'error'})
      .then(response => {
        if (!response.ok) throw new Error('Preview unavailable');
        return response.json();
      }).then(data => {
        if (controller.signal.aborted) return;
        body.replaceChildren();
        if (info.kind === 'ticket') {
          caption.textContent = [info.caption, data.type, data.status].filter(Boolean).join(' · ');
          line('', data.description);
          line(shortField('4'), info.requesters);
          line(shortField('5'), info.assignee);
          line(shortField('80'), info.entity);
          line(shortField('3'), data.priority);
          line(shortField('15'), data.created);
          line(shortField('19'), data.updated);
          action(t('Open ticket', 'Ticket öffnen'), info.href);
        } else if (info.kind === 'person') {
          if (data.reauth) line('', t('Sign in again in GLPI to view contact details.', 'Für Kontaktdaten bitte erneut in GLPI anmelden.'));
          if (data.allowed) {
            line(t('Email', 'E-Mail'), data.email);
            line(t('Phone', 'Telefon'), data.phone);
            line(t('Mobile', 'Mobil'), data.mobile);
          }
          if (data.allowed || data.reauth) action(t('Open profile in GLPI', 'Benutzerprofil in GLPI öffnen'), info.href);
          else line('', t('No access to contact details.', 'Kein Zugriff auf Kontaktdaten.'));
        } else {
          if (data.path !== info.name) line('', data.path);
          line(t('City', 'Ort'), data.town);
        }
        place();
      }).catch(() => {
        if (!controller.signal.aborted) {
          body.textContent = t('Preview unavailable.', 'Vorschau nicht verfügbar.');
          place();
        }
      });
  }

  function previewTarget(anchor, info) {
    let timer;
    let touch = false;
    const cancel = () => clearTimeout(timer);
    const show = x => {
      cancel();
      if (anchor.isConnected && !anchor.hasAttribute('aria-describedby')) showPreview(anchor, info, x);
    };
    if (!anchor.matches('a,button')) anchor.tabIndex = 0;
    anchor.classList.add('sp-ticket-peek-target');
    if (info.row) {
      // Moving inside one row must not restart the delay or mask a more specific card.
      const specific = node => node instanceof Element && node.closest('.sp-ticket-peek-target')
        && !anchor.contains(node);
      info.row.addEventListener('pointerover', e => {
        if (e.pointerType !== 'mouse') return;
        if (specific(e.target)) return cancel();
        if (!info.row.contains(e.relatedTarget) || specific(e.relatedTarget)) {
          cancel();
          timer = setTimeout(() => show(e.clientX), 350);
        }
      });
      info.row.addEventListener('pointerleave', cancel);
    } else {
      anchor.addEventListener('pointerenter', e => {
        if (e.pointerType === 'mouse') timer = setTimeout(show, 350);
      });
      anchor.addEventListener('pointerleave', cancel);
    }
    anchor.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; });
    anchor.addEventListener('focus', () => { if (!anchor.matches('a') || anchor.matches(':focus-visible')) show(); });
    anchor.addEventListener('click', e => {
      if (touch || anchor.matches('button')) {
        touch = false;
        e.preventDefault();
        e.stopPropagation();
        show();
      }
    });
  }

  function rowPreviews(row, link, get) {
    const id = new URL(link.href).searchParams.get('id');
    if (!id) return;
    // Native qTip would otherwise trigger a second request on hover.
    const disableTooltip = () => {
      if (link.hasAttribute('data-hasqtip')) window.jQuery?.(link).qtip?.('destroy', true);
    };
    disableTooltip();
    link.addEventListener('pointerenter', disableTooltip, {capture: true});
    link.addEventListener('focus', disableTooltip, {capture: true});
    const people = {'4': [], '5': []};
    for (const field of ['4', '5']) {
      const cell = row.querySelector('.sp-meta-' + field) || get(row, field);
      if (!cell) continue;
      if (!cell.querySelector('a, button, script')) {
        const name = [...cell.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').trim();
        if (name) {
          people[field].push(name);
          previewTarget(cell, {id, kind:'person', name, caption:shortField(field)});
        }
      }
      for (const icon of cell.querySelectorAll('a.dropdown_tooltip[href]')) {
        const url = new URL(icon.href);
        const user = url.searchParams.get('id');
        if (url.origin !== location.origin || url.pathname !== root + '/front/user.form.php' || !user) continue;
        const text = icon.previousSibling;
        const name = text?.nodeType === 3 && text.textContent.trim();
        const caption = shortField(field);
        const trigger = button(name || caption, 'sp-person');
        if (name) text.remove();
        if (name) people[field].push(name);
        icon.replaceWith(trigger);
        previewTarget(trigger, {id, kind:'person', name:name || caption, caption, field, user, href:icon.getAttribute('href')});
      }
    }
    const entity = (row.querySelector('.sp-meta-80') || get(row, '80'))?.querySelector('.glpi-badge');
    previewTarget(link, {id, row, kind:'ticket', caption:'Ticket #' + id, name:link.textContent.trim(),
      href:link.getAttribute('href'), requesters:people['4'].join(', '), assignee:people['5'].join(', '),
      entity:entity?.title || entity?.textContent.trim()});
    if (entity) {
      const name = entity.title || entity.textContent.trim();
      entity.removeAttribute('title');
      previewTarget(entity, {id, kind:'entity', caption:shortField('80'), name});
    }
    const date = get(row, '19')?.querySelector('span.text-nowrap');
    if (date) {
      const name = date.title || date.textContent.trim();
      date.removeAttribute('title');
      previewTarget(date, {id, kind:'date', caption:shortField('19'), name});
    }
    return link;
  }

  function ticketList(table, card) {
    if (table.classList.contains('sp-tickets') || !table.tHead || table.tBodies.length !== 1) return;
    const rows = [...table.tBodies[0].rows];
    if (!rows.length || rows.some(row => row.querySelector('[colspan]'))) {
      if (!card.querySelector('.sp-group-label')) ticketGroups(table, card, []);
      return;
    }
    const headers = [...table.tHead.rows[0].cells];
    const header = id => headers.find(th => th.dataset.searchoptId === id);
    const ticketLink = 'a[href^="' + root + '/front/ticket.form.php?"]';
    const get = (row, id) => row.querySelector(':scope > td[data-searchopt-content-id="' + id + '"]');
    table.classList.add('sp-tickets');
    const names = {'1': t('Subject', 'Anliegen'), '2': t('No.', 'Nr.'), '4': shortField('4'),
      '5': shortField('5'), '19': shortField('19'), '15': shortField('15')};
    for (const [id, text] of Object.entries(names)) {
      const th = header(id);
      const node = th && [...th.childNodes].find(n => n.nodeType === 3 && n.data.trim());
      if (node && /^(de|en)(?:[-_]|$)/i.test(document.documentElement.lang)) {
        th.title = node.data.trim();
        node.data = text + ' ';
      }
    }
    // Keep sorted columns available as native sort targets, including their direction.
    const merge = ['4', '80'].filter(id => header(id)?.dataset.sortOrder === 'nosort'
      && rows.every(row => get(row, '1')?.querySelector(ticketLink) && get(row, id)));
    for (const id of merge) header(id).classList.add('sp-merged');
    const now = new Date();
    const today = now.toDateString();
    now.setDate(now.getDate() - 1);
    const yesterday = now.toDateString();
    const statusTargets = [];
    for (const row of rows) {
      const title = get(row, '1');
      const link = title?.querySelector(ticketLink);
      if (link) {
        row.classList.add('sp-open-ticket');
        const number = get(row, '2')?.textContent.trim();
        const text = link.firstChild;
        if (number && text?.nodeType === 3) {
          const prefix = text.data.match(/^[[](?:(?:DEMO|Ticket)[ -])?#?([0-9]+)\] +/i);
          if (prefix && Number(prefix[1]) === Number(number) && text.data.slice(prefix[0].length).trim()) {
            text.data = text.data.slice(prefix[0].length);
          }
        }
      }
      if (merge.length) {
        const meta = element('div', 'sp-ticket-meta');
        for (const id of merge) {
          const cell = get(row, id);
          cell.classList.add('sp-merged');
          if (!cell.textContent.trim()) continue;
          const part = element('span', 'sp-meta-' + id);
          part.append(element('span', 'visually-hidden', (names[id] || t('Entity', 'Einheit')) + ': '));
          part.append(...cell.childNodes);
          meta.append(part);
        }
        if (meta.childElementCount) title.append(meta);
      }
      shortenDate(get(row, '19'), today, yesterday);
      const badge = get(row, '12')?.querySelector('.itilstatus')?.closest('.text-nowrap');

      const subject = link && rowPreviews(row, link, get);
      const assignee = get(row, '5');
      if (assignee && !assignee.childElementCount && !assignee.textContent.trim()) {
        assignee.append(element('span', 'sp-unassigned', '—'));
        assignee.append(element('span', 'visually-hidden', t('Unassigned', 'Nicht zugeteilt')));
      }
      // The native category column is opt-in. Keep its sort header and links intact.
      const category = get(row, '7');
      if (category?.textContent.trim() && !category.querySelector('script, button, input')) {
        const tag = element('span', 'sp-category');
        tag.append(...category.childNodes);
        category.append(tag);
      }
      if (!badge) continue;
      if (subject && header('12')) statusTargets.push({link: subject, cell: get(row, '12'), badge});
      badge.classList.add('sp-status');
      badge.title = badge.textContent.trim();
      if (badge.querySelector('.assigned') && badge.lastChild?.nodeType === 3 && /^(de|en)(?:[-_]|$)/i.test(document.documentElement.lang)) {
        badge.lastChild.data = t('In progress', 'In Bearbeitung');
      }
    }
    statusStyle(table, card.querySelector('.sp-tools'), statusTargets.length === rows.length ? statusTargets : []);
    table.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey
        || event.target.closest('a, button, input, label, select, textarea, [role="button"], [contenteditable], [data-bs-toggle]')
        || window.getSelection()?.toString()) return;
      const cell = event.target.closest('td[data-searchopt-content-id]');
      const row = cell?.closest('tr.sp-open-ticket');
      if (row) get(row, '1').querySelector(ticketLink)?.click();
    });
    const info = card.querySelector('.page-infos');
    const range = info?.textContent.trim().match(/^(?:Zeige|Showing) ([0-9]+) (?:bis|to) ([0-9]+) (?:von|of) ([0-9]+) (?:Zeilen|rows|entries)$/i);
    if (range) info.textContent = range[1] + '–' + range[2] + t(' of ', ' von ') + range[3] + ' Tickets';
    const limit = card.querySelector('span[id^="list_limit"][id$="_label"]');
    if (limit) limit.textContent = t('Tickets per page', 'Tickets pro Seite');
    ticketGroups(table, card, rows);
  }

  function compactPager(card) {
    const pager = card.querySelector('.search-footer .search-pager');
    if (!pager || pager.classList.contains('sp-pager')) return;
    pager.classList.add('sp-pager');
    for (const select of pager.querySelectorAll('.search-limit-dropdown')) {
      select.setAttribute('aria-label', t('Tickets per page', 'Tickets pro Seite'));
      for (const option of select.options) {
        option.textContent = option.textContent.trim() + ' ' + t('per page', 'pro Seite');
      }
    }
    pager.querySelector('span[id^="list_limit"][id$="_label"]')?.classList.add('visually-hidden');
    const pagination = pager.querySelector('.pagination');
    const prev = pagination?.querySelector('.page-link-prev')?.parentElement;
    const next = pagination?.querySelector('.page-link-next')?.parentElement;
    const selected = pagination?.querySelector('.selected .page-link-num[data-start][href]');
    const limit = Number(pager.querySelector('.search-limit-dropdown')?.value);
    // GLPI's end link starts one full page before the total, not at a page boundary.
    const last = Number(pagination?.querySelector('.page-link-last')?.dataset.start);
    const count = Math.ceil(last / limit) + 1;
    if (!prev || !next || !selected || !(count >= 2 && count <= 5)) return;
    const current = Number(selected.dataset.start) / limit;
    if (!Number.isInteger(current) || current < 0 || current >= count) return;
    const pages = [];
    for (let index = 0; index < count; index++) {
      const start = index * limit;
      let link = pagination.querySelector('.page-link-num[data-start="' + start + '"]');
      if (!link) {
        const item = element('li', 'page-item d-none d-sm-block');
        link = element('a', 'page-link page-link-num', String(index + 1));
        const url = new URL(selected.href);
        url.searchParams.set('start', start);
        link.href = url.href;
        link.dataset.start = String(start);
        item.append(link);
      }
      if (index === current) link.setAttribute('aria-current', 'page');
      pages.push(link.parentElement);
    }
    pagination.replaceChildren(prev, ...pages, next);
  }

  function updateResults(container) {
    const card = container.querySelector('.search-display-data > .search-card');
    if (!card) return;
    compactPager(card);
    const controls = card.querySelector('.search-controls');
    if (controls) {
      reduceTools(controls);
      const native = controls.querySelector('form.search-form-container[action]');
      if (native && !controls.querySelector('.sp-quick-filters')) quickFilters(card, native);
      mountEntity(controls);
      const sort = controls.querySelector('.show-search-sorts.btn-active-sort');
      const caption = sort?.querySelector('span');
      if (caption) {
        const name = caption.textContent.trim();
        const prefix = t('Sorted by ', 'Sortiert nach ');
        if (name.startsWith(prefix)) caption.textContent = name.slice(prefix.length);
        const orders = controls.querySelectorAll('[name="order[]"]');
        const direction = orders.length === 1 && {ASC: 'up', DESC: 'down'}[orders[0].value];
        const icon = sort.querySelector('.ti-arrows-sort');
        if (icon && direction) icon.classList.replace('ti-arrows-sort', 'ti-arrow-' + direction);
      }
    }
    const table = card.querySelector('table.search-results');
    if (!table) return;
    ticketList(table, card);
    const alert = table.querySelector('td[colspan] .alert-info .alert-description');
    if (!alert || (alert.childElementCount && !alert.querySelector('.sp-empty'))) return;
    if (!alert.querySelector('.sp-empty') && alert.textContent.trim() !== t('No results found', 'Keine Ergebnisse gefunden')) return;
    const hint = element('div', 'sp-empty', context.all || !context.multiple
        ? t('No matching tickets. Check the filters or choose a different list.', 'Keine passenden Tickets. Prüfe die Filter oder wähle eine andere Liste.')
        : t('No matching tickets in the selected entity.', 'Keine passenden Tickets in der gewählten Einheit.'));
    const selectAll = controls?.querySelector('.sp-entity-quick button:has(.ti-eye)');
    if (!context.all && selectAll) {
      const reset = button(t('Show all entities', 'Alle Einheiten anzeigen'), 'btn btn-sm ms-2');
      reset.addEventListener('click', () => selectAll.click());
      hint.append(reset);
    }
    alert.replaceChildren(hint);
  }

  // Keep the group heading in this tab only, tied to the actual result IDs.
  function rememberWorkGroup(output) {
    const key = storagePrefix + 'workGroup';
    try {
      sessionStorage.removeItem(key);
      const native = output.querySelector('form.search-form-container[action]');
      if (!native) return;
      const saved = Number(native.querySelector('input[name=savedsearches_id]')?.value);
      const applied = new URL(native.action).searchParams;
      const rows = [...document.querySelectorAll('#itemtype-filtered .sp-search-group .savedsearches-item')];
      const selected = rows.find(row => saved > 0 && Number(row.dataset.id) === saved)
        || rows.find(row => {
          const preset = context.standards?.[row.dataset.standard];
          if (!preset || saved > 0) return false;
          const query = new URLSearchParams(preset.query);
          for (const params of [query,applied]) {
            if (params.get('criteria[0][link]') === 'AND') params.delete('criteria[0][link]');
          }
          return criteriaKey(query) === criteriaKey(applied);
        });
      const label = selected?.closest('.sp-search-group')?.querySelector('.sp-heading')?.textContent.trim();
      if (!label) return;
      const ids = [...output.querySelectorAll('.sp-open-ticket [data-searchopt-content-id="1"] a[href*="/front/ticket.form.php?"]')]
        .map(link => Number(new URL(link.href).searchParams.get('id')));
      if (ids.length) sessionStorage.setItem(key,JSON.stringify({label,ids}));
    } catch { /* The worklist can always use its generic heading. */ }
  }

  function init() {
    labelNewTicket();
    if (location.pathname !== root + '/front/ticket.php') return;
    const container = document.querySelector('.search_page > [data-glpi-search-container]');
    const output = container?.querySelector('.search-display-data');
    if (!output) return;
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
    const syncSidebar = savedSearchPanel(output);
    for (const event of ['click','auxclick','contextmenu']) {
      output.addEventListener(event,e => {
        if (e.target.closest('.sp-open-ticket')) rememberWorkGroup(output);
      },true);
    }
    const search = createTicketSearch(container);
    const resultsChanged = autoRefresh(output);
    const refresh = () => {
      closePreview?.();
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
    // Vue kann auch nach DOMContentLoaded initialisiert werden.
    if (context.multiple && !entityFailed && !output.querySelector('.sp-entity-quick')) {
      const retry = setInterval(() => {
        const controls = output.querySelector('.search-controls');
        if (controls) updateResults(container);
        if (entityApp || entityFailed) clearInterval(retry);
      }, 200);
      setTimeout(() => clearInterval(retry), 10000);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true});
  else init();
})();
