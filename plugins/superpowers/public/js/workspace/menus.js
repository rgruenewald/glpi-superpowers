(window.SuperpowersOverview ??= {}).menus = function (dependencies) {
  'use strict';
  const {listUrl, button, element, root, t} = dependencies;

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
    const empty = element('div', 'text-muted p-2', t("No matches"));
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

  const dimensions = new Map([
    ['12', t("Status")], ['80', t("Entity")], ['5', t("Assignee")],
    ['4', t("Requester")], ['19', t("Last update")],
    ['15', t("Creation date")], ['3', t("Priority")], ['7', t("Category")],
  ]);
  const periods = {today: t("Today"), yesterday: t("Yesterday"),
    week: t("Earlier this week"), older: t("Older"), future: t("Future")};

  function orderedUrl(native, previous, next) {
    return orderByGroup(listUrl(native), previous, next);
  }

  function orderByGroup(url, previous, next) {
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

  // Do not share across GLPI result replacements, even for the same URL.
  const pending = new Map();
  async function summary(native, field, ids = null) {
    const params = listUrl(native).searchParams;
    params.set('dimension', field);
    params.delete('summary_view');
    // Only the grouping caller supplies a page of IDs, which may be empty.
    if (field === '80' && ids !== null) params.set('summary_view', 'groups');
    if (field === '4' || field === '5') {
      params.delete('visible');
      if (ids === null) params.set('summary_view', 'people');
    }
    if (ids?.length) params.set('visible', ids.join(','));
    const url = root + '/plugins/superpowers/ajax/ticket_groups.php?' + params;
    if (!pending.has(native)) pending.set(native, new Map());
    const requests = pending.get(native);
    if (!requests.has(url)) {
      requests.set(url, fetch(url, {cache: 'no-store'}).then(response => {
        if (!response.ok) throw new Error('Ticket groups unavailable');
        return response.json();
      }).finally(() => {
        requests.delete(url);
        if (!requests.size) pending.delete(native);
      }));
    }
    return requests.get(url);
  }

  function groupName(field, group) {
    if (field === '19' || field === '15') return periods[group.key];
    return group.label || (field === '5' ? t("Unassigned") : t("Not specified"));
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
    if (id === '19') return t("Updated");
    if (id === '15') return t("Created");
    return dimensions.get(id);
  }

  return {dimensions, fieldIcons, shortField, listMenu, choice, clearChoice, advancedRules, menuSearch,
    groupName, summary, orderedUrl, orderByGroup};
};
