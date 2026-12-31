// Apply browser-only preferences before the remaining list modules load.
// CSS supplies the breakpoint default until this script can access storage.
(() => {
  const meta = document.querySelector('meta[name="ticketworkspace-overview"][data-list="1"]');
  if (!meta?.content || !window.matchMedia?.('(min-width: 992px)').matches) return;
  const grid = document.querySelector('.search_page:not(.sp-ticket-grid):has(> .saved-searches-panel.ticket.d-none)');
  if (!grid) return;
  try {
    const {user, sidebar = {}} = JSON.parse(meta.content);
    const key = 'ticketworkspace.' + (window.CFG_GLPI?.root_doc || '') + '.' + user + '.sidebar';
    const preference = sidebar.visibility === false ? null : localStorage.getItem(key);
    const open = preference ? preference === 'open' : matchMedia('(min-width: 1200px)').matches;
    const width = open && sidebar.width !== false ? Number(localStorage.getItem(key + '.width')) || 240 : 240;
    grid.style.setProperty('--sp-start-space', (open ? Math.max(220, Math.min(480, width)) + 8 : 40) + 'px');
  } catch { /* Leave the CSS default in place if storage is unavailable. */ }
})();

// Adapt the server catalog to GLPI's lazy-loaded, permission-filtered rows.
window.SuperpowersSidebar = function (output, options) {
  'use strict';
  const {context, root, storagePrefix, t, alphabet, element, button, criteriaKey, changeEntity, searchGroups, groupedUrl = url => url} = options;
  const sections = Array.isArray(context.groups) ? context.groups.filter(group =>
    typeof group?.label === 'string' && group.label.trim() && Array.isArray(group.ids)) : [];
  sections.push({label: t("Other searches"), ids: []},
    {label: t("My searches"), ids: []});

  // Batch only the rows actually exposed by the sidebar, its sections and the viewport.
  function observeCounts(rows) {
    const observer = new IntersectionObserver(entries => {
      const visible = entries.filter(entry => entry.isIntersecting && entry.target.isConnected)
        .map(entry => entry.target);
      if (!visible.length) return;
      for (const row of visible) observer.unobserve(row);
      const keys = visible.map(row => row.dataset.standard).join(',');
      fetch(root + '/plugins/superpowers/ajax/standard_counts.php?keys=' + encodeURIComponent(keys),
        {cache: 'no-store', redirect: 'error'})
        .then(response => response.ok ? response.json() : {})
        .then(counts => {
          for (const row of visible) {
            const count = counts[row.dataset.standard];
            if (!row.isConnected || !Number.isInteger(count)) continue;
            const badge = element('span', 'ms-auto badge bg-secondary text-secondary-fg', String(count));
            badge.classList.toggle('sp-zero', count === 0);
            row.append(badge);
          }
        }).catch(() => {}); // Optional badges must not block native links.
    });
    for (const row of rows) observer.observe(row);
  }

  // GLPI replaces results via AJAX without necessarily changing the page URL.
  // Only update generated rows; native saved searches own their active state.
  const presetKeys = new Map();
  function presetKey(params) {
    if (params.get('criteria[0][link]') === 'AND') params.delete('criteria[0][link]');
    return criteriaKey(params);
  }
  function syncPresets() {
    if (!presetKeys.size) return;
    const form = output.querySelector('.search-controls form.search-form-container[action]');
    const params = form ? new URL(form.action).searchParams : new URLSearchParams(location.search);
    const deleted = form?.querySelector('input[type="hidden"][name="is_deleted"]')?.value ?? params.get('is_deleted');
    const active = deleted === '1' ? '' : presetKey(params);
    for (const [row, key] of presetKeys) row.classList.toggle('active', !!active && active === key);
  }

  function presetRow(key, shared, badges) {
    const {label: name, saved, query} = context.standards[key];
    let entry = shared.get(saved);
    if (entry) {
      // Preserve the native link, count and default controls.
      shared.delete(saved);
      entry.label.textContent = entry.name = name;
    } else {
      const row = element('div', 'savedsearches-item list-group-item search-line d-flex align-items-center pe-1');
      const label = element('a', 'd-block saved-searches-link text-truncate', name);
      const url = groupedUrl(new URL(root + '/front/ticket.php?reset=reset&' + query, location.origin));
      label.href = url.pathname + url.search + url.hash;
      row.append(label);
      presetKeys.set(row, presetKey(new URLSearchParams(query)));
      if (sidebar.counts !== false && context.showCounts) badges.push(row);
      entry = {row, label, name};
    }
    entry.row.dataset.standard = key;
    return entry;
  }

  function catalogRows(shared, personal) {
    const badges = [];
    const take = ids => ids.flatMap(id => {
      const entry = shared.get(id);
      return shared.delete(id) ? [entry] : [];
    });
    const display = (context.standardGroups || []).map(({label, presets, ids}) => ({
      label, key: 'preset', entries: [...presets.map(key => presetRow(key, shared, badges)), ...take(ids)],
    }));
    if (badges.length) observeCounts(badges);
    sections.forEach(({label, ids}, key) => {
      const entries = key === sections.length - 1 ? personal
        : key === sections.length - 2 ? [...shared.values()] : take(ids);
      if (!ids.length) entries.sort((a, b) => alphabet.compare(a.name, b.name));
      display.push({label, entries, key});
    });
    return display;
  }

  function privateTrash(row, name) {
    const id = Number(row.dataset.id);
    const trash = button('', 'sp-delete-private');
    trash.title = t("Delete private search");
    trash.setAttribute('aria-label', trash.title + ': ' + name);
    trash.append(element('i', 'ti ti-trash'));
    trash.addEventListener('click', async event => {
      event.stopPropagation();
      if (!window.confirm(t("Permanently delete this private search?") + '\n\n' + name)) return;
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
        window.alert(t("Deletion not confirmed. Reload the list to check."));
      }
    });
    row.append(trash);
  }

  function groupSearches(tab) {
    const list = tab.querySelector(':scope > .sortable-savedsearches');
    if (!list || (!list.children.length && !Object.keys(context.standards || {}).length)) return;
    const shared = new Map();
    const personal = [];
    for (const row of list.children) {
      const label = row.querySelector(':scope > .text-truncate');
      if (!row.matches('.savedsearches-item') || !label) return;
      const id = Number(row.dataset.id);
      if (!Number.isSafeInteger(id) || id < 1 || !label.textContent.trim()) return;
      if (!row.querySelector('.ti-lock') && context.hiddenSearches?.includes(id)) continue;
      const badge = row.querySelector('.badge');
      if (badge?.textContent.trim() === '0') badge.classList.add('sp-zero');
      const entry = {row, label, name: label.textContent.trim(), id};
      if (row.querySelector('.ti-lock')) personal.push(entry);
      else shared.set(id, entry);
    }

    const panel = tab.closest('.saved-searches-panel');
    if (!panel) return;
    const filter = panel.querySelector('.filter_savedsearch input');
    const content = document.createDocumentFragment();
    searchGroups.clear();
    presetKeys.clear();
    for (const {label: heading, entries, key: index} of catalogRows(shared, personal)) {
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
      for (const {row, label, name} of entries) {
        if (row.dataset.id) searchGroups.set(Number(row.dataset.id), heading);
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
    syncPresets();
  }

  const sidebar = context.sidebar || {};
  const savedFilters = t("Search filters");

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
    more.setAttribute('aria-label', t("Filter options"));
    more.setAttribute('aria-expanded', 'false');
    more.dataset.bsToggle = 'dropdown';
    more.append(element('i', 'ti ti-dots'));
    const dropdown = element('div', 'dropdown');
    dropdown.append(more, menu);
    manage.replaceWith(dropdown);
    const link = element('a', 'dropdown-item', t("Manage saved searches"));
    link.href = manage.href;
    menu.append(link);

    if (compact) {
      const label = t("Collapse sidebar");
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
        title.textContent = other ? t("Other areas") : savedFilters;
        switchArea.textContent = other ? t("Back to ticket filters")
          : t("Searches in other areas");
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
      const groups = element('a', 'dropdown-item sp-manage-groups', t("Set up filters for everyone"));
      groups.href = root + '/plugins/superpowers/front/config.php?section=workspace#sp-groups';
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
      return value;
    };
    let width = resize(sidebar.width === false ? 240 : Number(read(key + '.width')) || 240);
    let measuredWidth = width;
    function reportWidth(pixels) {
      if (!pixels) return;
      measuredWidth = Math.round(pixels);
      rail.setAttribute('aria-valuenow', String(measuredWidth));
    }
    // CSS can cap the preferred width. Measure after layout, not during result updates.
    new ResizeObserver(([entry]) => {
      if (!panel.classList.contains('d-none')) reportWidth(entry.borderBoxSize[0].inlineSize);
    }).observe(panel, {box: 'border-box'});
    const commitWidth = value => {
      width = resize(value);
      reportWidth(panel.offsetWidth);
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
    let openingToResize = false;
    rail.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(event.key)) return;
      event.preventDefault();
      if (panel.classList.contains('d-none')) {
        trigger()?.click();
        openingToResize = !panel.classList.contains('d-none');
      }
      commitWidth(event.key === 'Home' ? 240 : panel.offsetWidth + (event.key === 'ArrowLeft' ? -16 : 16));
    });
    return {rail, currentWidth: () => measuredWidth, focusPanel() {
      if (!openingToResize) panel.querySelector('.close-saved-searches-panel')?.focus();
      openingToResize = false;
    }};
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
    const {rail, currentWidth, focusPanel} = sidebarRail(panel, trigger, key, read, remember);
    const sync = () => {
      syncPresets();
      const toggle = trigger();
      if (!toggle) return;
      const label = savedFilters;
      rail.title = open ? t("Drag or use arrow keys to resize. Double-click or Home to reset.") : label;
      rail.setAttribute('aria-label', rail.title);
      rail.setAttribute('aria-expanded', String(open));
      if (open) {
        rail.setAttribute('role', 'separator');
        rail.setAttribute('aria-orientation', 'vertical');
        rail.setAttribute('aria-valuemin', '220');
        rail.setAttribute('aria-valuemax', '480');
        rail.setAttribute('aria-valuenow', String(currentWidth()));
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
    let lastBreakpoint;
    const layout = () => {
      // One resize can notify both media queries before GLPI replaces the spinner.
      const breakpoint = wide.matches ? 'wide' : desktop.matches ? 'desktop' : 'mobile';
      if (context.coalesceSidebar && breakpoint === lastBreakpoint) return;
      lastBreakpoint = breakpoint;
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
      else focusPanel();
      if (!desktop.matches) return;
      preferred = open ? 'open' : 'closed';
      if (sidebar.visibility !== false) remember(key, preferred);
    }).observe(panel, {attributes: true, attributeFilter: ['class']});
    panel.addEventListener('keydown', event => {
      if (event.key === 'Escape' && open && !panel.querySelector('.dropdown-menu.show')) panel.querySelector('.close-saved-searches-panel')?.click();
    });
    const filter = panel.querySelector('.filter_savedsearch input');
    if (filter) {
      filter.placeholder = t("Find a filter");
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

  return savedSearchPanel(output);
};
