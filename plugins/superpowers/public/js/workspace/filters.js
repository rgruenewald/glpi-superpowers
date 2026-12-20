(window.SuperpowersOverview ??= {}).filters = function (dependencies) {
  'use strict';
  const {appliedSearch, copyView, listUrl, advancedRules, choice, clearChoice, dimensions, fieldIcons, groupName, listMenu, shortField, summary, alphabet,
    button, context, element, root, t} = dependencies;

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
      if ((!dimensions.has(field) && !shortcuts.some(([, , id]) => id === field)) || value === null || (type !== 'equals' && !(type === 'morethan' && date))) break;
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
    const labels = {mine: t('Assigned to me', 'Mir zugeteilt'), new: t('New tickets', 'Neue Tickets'),
      free: t('Unassigned', 'Nicht zugeteilt')};
    const shortcuts = Object.entries(context.shortcuts || {}).map(([key, rule]) => [key, labels[key], ...rule]);
    for (const [key,id] of Object.entries(context.activity || {})) {
      shortcuts.push([key,context.activityLabels[key],String(id),'1']);
    }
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
    list.prepend(element('p','px-3 py-1 mb-1 text-wrap',t('Quick filters narrow this search on every page.',
      'Schnellfilter grenzen diese Suche auf allen Seiten ein.')));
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
    const counters = new Map();
    if (context.activity && context.showCounts && context.sidebar?.counts
      && [...params.keys()].some(key => key.startsWith('criteria['))) {
      trigger.addEventListener('shown.bs.dropdown', async () => {
        const input = new URLSearchParams({activity:'1'});
        copyView(native,input);
        try {
          const response = await fetch(root + '/plugins/superpowers/ajax/standard_counts.php?' + input);
          if (!response.ok || !trigger.isConnected) return;
          const counts = await response.json();
          for (const [key, item] of counters) {
            if (Number.isInteger(counts[key])) item.append(element('span','ms-auto',String(counts[key])));
          }
        } catch { /* Missing count is not zero. */ }
      }, {once:true});
    }
    for (const [id, label, preset, value] of fields.sort((a, b) => alphabet.compare(a[1], b[1]))) {
      if (preset) {
        if (layers.some(layer => layer.field === preset && layer.value === value)) continue;
        const item = choice(list, fieldIcons[preset] || 'filter', label, () => apply(preset, value, 'equals'));
        if (id === 'unread' || id === 'reply') counters.set(id,item);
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

  return {quickFilters, quickSort};
};
