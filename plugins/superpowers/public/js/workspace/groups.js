(window.SuperpowersOverview ??= {}).groups = function (dependencies) {
  'use strict';
  const {criteriaKey, listUrl, quickSort, choice, clearChoice, dimensions, fieldIcons, groupName, listMenu, menuSearch, orderedUrl, shortField, summary, alphabet,
    button, element, navigateList, preference, t} = dependencies;

  const foldedGroups = new Set();

  function groupNavigation(group, field, native) {
    const {trigger, menu, list: fields} = group;
    const panel = element('div', 'sp-group-values');
    const back = choice(panel, 'arrow-left', t("Change grouping"), () => {
      panel.hidden = true;
      fields.hidden = false;
      fields.querySelector('[aria-current]')?.focus();
      window.bootstrap.Dropdown.getInstance(trigger)?.update();
    });
    const list = element('div', 'sp-preset-list', t("Loading …"));
    panel.append(list);
    menu.append(panel);
    const filter = menuSearch({trigger, list}, t("Search …"));
    const input = panel.querySelector('input');
    const show = () => {
      fields.hidden = true;
      panel.hidden = false;
      input.value = '';
      filter();
      if (trigger.getAttribute('aria-expanded') === 'true') input.focus();
    };
    choice(panel, 'list', t("Show all groups"), () => {
      window.bootstrap.Dropdown.getInstance(trigger)?.hide();
      const url = listUrl(native);
      if (Number(new URL(native.action).searchParams.get('start') || new URL(location.href).searchParams.get('start'))) {
        navigateList(url);
      } else {
        for (const toggle of trigger.closest('.search-card').querySelectorAll('.sp-status-group button[aria-expanded=false]')) toggle.click();
        trigger.focus();
      }
      // The toggle handlers need the folded state to expand the current rows.
      foldedGroups.clear();
    });
    show();
    trigger.addEventListener('show.bs.dropdown', show);
    if (location.hash === '#sp-pick-group-' + field) {
      history.replaceState(history.state, '', location.href.split('#')[0]);
      window.bootstrap.Dropdown.getOrCreateInstance(trigger).show();
    }
    return {trigger, list, filter, show, unavailable: () => {
      list.textContent = t("Groups unavailable");
      if (document.activeElement === input) back.focus();
      input.disabled = true;
    }};
  }

  function groupChoices(list, field, groups, go) {
    const add = (parent, name, group, icon) => {
      const item = choice(parent, icon, name, () => go(group));
      item.dataset.groupKey = group.key;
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
    const active = document.activeElement;
    const focusArea = jump.list.contains(active) ? jump.list : table.tBodies[0];
    const focused = focusArea.contains(active) ? active : null;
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
      } else navigateList(url);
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
      toggle.dataset.groupKey = key;
      const token = field + ':' + key;
      const count = items.length === group.count ? String(group.count) : items.length + t(" of ") + group.count;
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
    // Moving native rows through the fragment detaches their focused control.
    if (focused?.isConnected) {
      focused.focus();
      // A ticket can move under a collapsed heading during revalidation.
      if (document.activeElement !== focused) {
        const index = rows.indexOf(focused.closest('tr'));
        const group = groups.get(result.membership[ids[index]]);
        const heading = group && body.querySelector('#sp-group-' + group.start);
        (heading || jump.trigger).focus();
      }
    } else if (focused?.dataset.groupKey !== undefined) {
      // A refreshed count can move the group to a different start offset.
      const replacement = [...focusArea.querySelectorAll('button[data-group-key]')]
        .find(node => node.dataset.groupKey === focused.dataset.groupKey);
      replacement?.focus();
      if (document.activeElement !== replacement) jump.trigger.focus();
    }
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
    const title = t("Group");
    const group = listMenu(sort, 'group-label', 'list-details', shortField(selected) || title, title);
    group.wrapper.dataset.field = selected;
    let jump;
    group.trigger.classList.toggle('sp-chosen', !!selected);
    const change = id => {
      if (id === selected) return jump?.show();
      preference('groupBy', id);
      const url = orderedUrl(native, selected, id);
      if (id && rows.length) url.hash = 'sp-pick-group-' + id;
      navigateList(url);
    };
    for (const [id, name] of [...dimensions].sort((a, b) => alphabet.compare(a[1], b[1]))) {
      choice(group.list, fieldIcons[id], name, () => change(id), selected === id ? 'check' : '');
    }
    if (selected) clearChoice(group, t("Reset grouping"), () => change(''));
    quickSort(card, native, selected);
    if (!selected || !rows.length) return;
    // GLPI sorts the entire result before pagination. Keep the user's other sort fields.
    if (first !== selected) {
      const url = orderedUrl(native, selected, selected);
      if (location.href !== url.href && new URL(location.href).searchParams.get('sort[0]') !== selected) navigateList(url, true);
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
    // A transfer can remove a row while the same table stays mounted.
    const current = () => table.isConnected && rows.every(row => row.parentElement === table.tBodies[0]);
    summary(native, selected, ids).then(result => {
      if (!current()) return;
      if (JSON.stringify(result) !== JSON.stringify(cached)) {
        showGroups(table, rows, ids, selected, result, jump, native, limit);
      }
      lastGroups = {signature, result};
    }).catch(() => {
      if (!current()) return;
      lastGroups = null;
      if (cached) {
        const focused = document.activeElement;
        const inRows = table.tBodies[0].contains(focused);
        const inMenu = jump.list.contains(focused);
        table.classList.remove('sp-grouped');
        for (const row of rows) row.hidden = false;
        table.tBodies[0].replaceChildren(...rows);
        if (inRows && focused.isConnected) focused.focus();
        else if (inRows || inMenu) jump.trigger.focus();
      }
      jump.unavailable();
    });
  }

  return {ticketGroups};
};
