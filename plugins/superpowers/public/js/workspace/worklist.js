(window.SuperpowersDetails ??= {}).worklist = function (dependencies) {
  'use strict';
  const {button, element, icon, small, t} = dependencies;

  function queueGroup(row, group) {
    switch (group) {
      case 'none': return '';
      case 'state': return row.status;
      case 'priority': return row.priorityLabel;
      default: return row[group]?.slice(0,10) || '–';
    }
  }

  // Project only the supplied GLPI page. Recent visits stay outside search and sorting.
  function queuePage(rows, visibleRecent, {search, filter, group, sort, reverse}, previous) {
    const query = search.trim().toLowerCase();
    const shown = new Set(visibleRecent.map(row => row.id));
    const matched = rows.filter(row => (filter === 'all' || filter === 's'+row.state
      || (filter === 'mine' && row.mine) || (filter === 'free' && row.free)
      || (filter === 'high' && row.high)) && ('#'+row.id+' '+row.title).toLowerCase().includes(query));
    const items = matched.filter(row => !shown.has(row.id));
    if (items.length && items.length === previous?.length && items.every((row,i) => row === previous[i])) return null;
    const order = items.slice();
    const descending = ['priority','updated','created','id'].includes(sort) !== reverse;
    if (sort !== 'none') {
      items.sort((a,b) => (descending ? -1 : 1) * String(a[sort]).localeCompare(String(b[sort]),(window.SuperpowersLocale || 'en'),{numeric:true}));
    }

    const groups = new Map();
    for (const row of items) {
      const name = queueGroup(row, group);
      if (!groups.has(name)) groups.set(name,[]);
      groups.get(name).push(row);
    }
    return {groups, order, descending, count:items.length, hasMatches:matched.length > 0};
  }

  function queueView(list, result, data, storage, message) {
    let {page: rows, recent} = result;
    let groupHeading = window.SuperpowersView?.heading(data, result);
    const tools = element('div','sp-queue-tools');
    const search = element('input','form-control form-control-sm');
    search.type = 'search';
    const controls = element('div','sp-queue-controls d-flex gap-1');
    const features = data.features || {};
    if (features.queue_search !== false) {
      search.setAttribute('aria-label',t("Search this page"));
      search.placeholder = t("Number or title");
      tools.append(search);
    }
    if (features.queue_tools !== false) tools.append(controls);
    tools.hidden = !tools.childElementCount;
    list.before(tools);
    const status = t("Status"), priority = t("Priority");
    const fields = {state:status,priority,updated:t("Last update"),created:t("Created")};
    function choice(key, label, glyph, options) {
      const trigger = button(label,'sp-queue-choice');
      trigger.prepend(icon(glyph));
      const panel = element('div','sp-work-menu card sp-glass-tile');
      panel.onkeydown = event => { if (event.key === 'Escape') event.stopPropagation(); };
      panel.popover = 'auto';
      panel.setAttribute('role','group');
      panel.setAttribute('aria-label',label);
      trigger.popoverTargetElement = panel;
      const wrap = element('div','sp-queue-control');
      wrap.append(trigger,panel);
      controls.append(wrap);
      const fallback = Object.keys(options)[0];
      const stored = features.queue_tools !== false && storage.get('work.' + key);
      const model = {label, options, value: Object.hasOwn(options,stored) ? stored : fallback, trigger, fallback};
      model.set = value => {
        model.value = value;
        if (key === 'filter') updateStatuses(value);
        storage.put('work.' + key,value);
        if (key === 'sort' && value === fallback) {
          reverse = false;
          storage.put('work.reverse','0');
        }
        panel.hidePopover();
        trigger.focus();
        render();
      };
      panel.addEventListener('beforetoggle',event => {
        if (event.newState !== 'open') return;
        const box = tools.getBoundingClientRect();
        panel.style.left = box.left + 'px';
        panel.style.top = trigger.getBoundingClientRect().bottom + 4 + 'px';
        panel.style.width = box.width + 'px';
        panel.replaceChildren();
        for (const [value,name] of Object.entries(options)) {
          const item = button(name,'dropdown-item');
          item.setAttribute('aria-pressed',value === model.value);
          item.prepend(icon(value === model.value ? 'check' : value === fallback ? 'restore' : glyph));
          item.onclick = () => model.set(value);
          panel.append(item);
        }
      });
      return model;
    }
    const filters = {all:t("All tickets"),mine:t("Assigned to me"),free:t("Unassigned"),high:t("High priority or higher")};
    function updateStatuses(selected) {
      // Keep an active filter clearable even when its last ticket changes status.
      for (const key of Object.keys(filters)) {
        if (key.startsWith('s') && key !== selected) delete filters[key];
      }
      for (const row of rows) filters['s'+row.state] = row.status;
    }
    updateStatuses();
    const filter = choice('filter',t("Filters"),'filter',filters);
    const group = choice('group',t("Group"),'layout-list',{none:t("No grouping"),...fields});
    const sort = choice('sort',t("Sort"),'arrows-sort',{none:t("Overview order"),...fields,title:t("Ticket subject"),id:t("Ticket number")});
    const direction = small(t("Reverse order"),'arrows-sort');
    let reverse = storage.get('work.reverse') === '1';
    direction.onclick = () => { reverse = !reverse; storage.put('work.reverse',reverse ? '1':'0'); render(); };
    controls.append(direction);
    const expanded = {page:storage.get('work.page') !== '0',recent:storage.get('work.recent') === '1'};
    function section(key,label,size) {
      const block = element('details','sp-list-part');
      const searching = key === 'page' && search.value.trim() !== '';
      block.open = searching || expanded[key];
      block.ontoggle = () => {
        if (!block.isConnected || searching || expanded[key] === block.open) return;
        expanded[key] = block.open;
        storage.put('work.'+key,block.open ? '1':'0');
        if (key === 'recent') {
          render();
          list.querySelector('summary').focus({preventScroll:true});
        }
      };
      const heading = element('summary','',label+' · '+size);
      heading.dataset.queueKey = key;
      block.append(heading);
      list.append(block);
      return block;
    }
    function addRow(parent,row) {
      const link = element('a','');
      link.dataset.queueKey = 'ticket:'+row.id;
      link.href = data.root + '/front/ticket.form.php?id=' + row.id;
      const mark = icon(({5:'circle',6:'circle-check-filled',10:'help-circle'})[row.state] || 'circle-filled');
      mark.dataset.state = row.state; mark.title = row.status;
      link.append(mark,element('small','','#' + row.id),element('span','',row.title));
      link.title = row.status + ' · ' + row.title;
      link.setAttribute('aria-label','#' + row.id + ', ' + row.status + ', ' + row.title);
      if (row.id === data.id) { link.setAttribute('aria-current','page'); link.removeAttribute('href'); }
      parent.append(link);
    }
    let lastMatches;
    function render(inputOnly = false) {
      const visibleRecent = features.recent !== false && expanded.recent ? recent : [];
      // Only a search edit can reuse the previous view. Refreshes always rebuild links.
      const searching = search.value.trim() !== '';
      const reuse = inputOnly && searching && !list.querySelector('details:not([open]):not(.sp-list-part), .sp-list-part:last-child:not([open])');
      const result = queuePage(rows, visibleRecent, {
        search:search.value, filter:filter.value, group:group.value, sort:sort.value, reverse,
      }, reuse ? lastMatches : null);
      if (!result) return;
      lastMatches = searching ? result.order : null;
      const {groups, descending, count, hasMatches} = result;
      direction.replaceChildren(icon(descending ? 'sort-descending':'sort-ascending'));
      direction.hidden = sort.value === 'none';

      for (const control of [filter,group,sort]) {
        const active = control.value !== control.fallback;
        control.trigger.classList.toggle('active',active);
        const wrap = control.trigger.parentElement;
        const clear = wrap.querySelector('.sp-clear-choice');
        const caption = active ? control.options[control.value] : control.label;
        control.trigger.lastChild.textContent = caption;
        control.trigger.title = active ? control.label+': '+caption : caption;
        control.trigger.setAttribute('aria-label',control.trigger.title);
        if (!active) {
          clear?.remove();
          continue;
        }
        const label = control.label+': '+control.options[control.value];
        const chip = clear || button('','sp-clear-choice');
        chip.setAttribute('aria-label',t("Clear ")+label);
        if (clear) continue;
        chip.append(icon('x'));
        chip.onclick = () => control.set(control.fallback);
        wrap.append(chip);
      }

      // Controls can change during a deferred load, but must not restore stale links.
      if (message.parentNode) return;
      list.replaceChildren();
      if (features.recent !== false) {
        const last = section('recent',t("Recently opened"),recent.length);
        recent.forEach(row => addRow(last,row));
      }
      const page = section('page',groupHeading || t("Search results"),count);
      for (const [name,entries] of groups) {
        let parent = page;
        if (name) {
          parent = element('details',''); parent.open = true;
          const caption = /^\d{4}-/.test(name) ? new Date(name+'T12:00:00').toLocaleDateString((window.SuperpowersLocale || 'en')) : name;
          const heading = element('summary','',caption+' · '+entries.length);
          heading.dataset.queueKey = 'group:'+name;
          parent.append(heading); page.append(parent);
        }
        entries.forEach(row => addRow(parent,row));
      }
      if (!count) {
        page.append(element('p','p-2 mb-0',hasMatches ? t("All matches are listed above.")
          : t("No matches on this page.")));
        const term = search.value.trim();
        if (!hasMatches && term) {
          const params = new URLSearchParams({reset:'reset'});
          window.SuperpowersTicketSearch(params, term);
          const link = element('a','p-2',t("Search in ticket overview"));
          link.dataset.queueKey = 'overview-search';
          link.href = data.root + '/front/ticket.php?' + params;
          link.target = '_blank';
          link.rel = 'noopener';
          link.append(icon('external-link'));
          page.append(link);
        }
      }
    }
    search.oninput = () => render(true);
    render();
    return refreshed => {
      // The same ticket can also exist in a collapsed recent section.
      const focused = list.querySelector(':focus');
      const sectionKey = focused?.closest('.sp-list-part')?.firstElementChild.dataset.queueKey;
      groupHeading = window.SuperpowersView?.heading(data, refreshed);
      rows = refreshed.page;
      recent = refreshed.recent;
      updateStatuses(filter.value);
      render();
      if (!sectionKey) return;
      const heading = list.querySelector('[data-queue-key="'+sectionKey+'"]');
      const selector = '[data-queue-key="'+CSS.escape(focused.dataset.queueKey)+'"]';
      (heading.parentElement.querySelector(selector) || heading).focus();
    };
  }

  async function loadQueue(data) {
    const compact = data.features?.queue_tools === false ? '&compact=1' : '';
    const res = await fetch(data.root + '/plugins/superpowers/ajax/worklist.php?recent=1&id=' + data.id + compact,
      {cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
    if (!res.ok) throw Error();
    return res.json();
  }

  function worklist(card, header, data, storage) {
    const toggle = small(t("Worklist"),'layout-sidebar-left');
    toggle.classList.add('sp-queue-toggle');
    const nav = element('nav','card sp-glass-tile sp-queue');
    nav.setAttribute('aria-label',toggle.title);
    const list = element('div','sp-queue-rows');
    nav.append(list);
    card.prepend(nav);
    header.prepend(toggle);
    toggle.append(t("Worklist"));
    toggle.classList.remove('btn-icon');
    toggle.firstChild.className = 'ti ti-list-details me-1';
    const message = element('div','p-2');
    message.setAttribute('role','status');
    let needsRefresh = true, refreshId = 0, update;
    card.addEventListener('sp-ticket-saved', () => {
      if (!nav.hidden) return refresh();
      if (needsRefresh) return;
      ++refreshId;
      needsRefresh = true;
    });
    function show(open) {
      toggle.setAttribute('aria-expanded',open);
      nav.hidden = !open;
      header.classList.toggle('sp-queue-open',open);
      if (open && needsRefresh) refresh();
    }
    async function refresh() {
      if (needsRefresh || message.parentNode) {
        needsRefresh = false;
        message.textContent = t("Loading…");
        list.replaceChildren(message);
      }
      const id = ++refreshId;
      try {
        const rows = await loadQueue(data);
        if (id !== refreshId) return;
        message.remove();
        if (update) return update(rows);
        update = queueView(list,rows,data,storage,message);
        const active = list.querySelector('.sp-list-part:last-child[open] [aria-current]');
        if (active && active.offsetTop > list.clientHeight - active.offsetHeight) list.scrollTop = active.offsetTop - list.clientHeight / 3;
      } catch {
        if (id !== refreshId) return;
        needsRefresh = true;
        message.textContent = update ? t("Cannot read the current view. Reload the list and try again.")
          : t("Open a ticket from the ticket list first.");
        const retry = button(t("Retry"),'btn btn-sm');
        retry.onclick = () => { toggle.focus(); refresh(); };
        message.append(retry);
        list.replaceChildren(message);
      }
    }
    toggle.onclick = () => {
      storage.put('queue', nav.hidden ? 1 : 0);
      show(nav.hidden);
      toggle.focus();
    };
    show(innerWidth >= 1200 && storage.get('queue') === '1');
  }

  return {worklist};
};
