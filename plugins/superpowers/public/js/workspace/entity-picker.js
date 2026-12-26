window.SuperpowersEntityPicker = function (ui, data, launch, confirmMove, current, sourcesForSelection) {
  'use strict';
  const {button, element, t} = ui;
  const sourceNames = sourcesForSelection ?? [data.transfer.source];
  const label = t("Move ticket to another entity");
  const icon = name => {
    const mark = element('i', 'ti ti-' + name);
    mark.setAttribute('aria-hidden', 'true');
    return mark;
  };
  const remember = data.features?.remember !== false && Number(data.user) > 0;
  const prefix = 'ticketworkspace.' + data.root + '.' + data.user + '.details.transfer.';
  function readIds(key) {
    if (!remember) return [];
    try {
      const ids = JSON.parse(localStorage.getItem(prefix + key));
      if (Array.isArray(ids)) return [...new Set(ids.filter(id => Number.isSafeInteger(id) && id >= 0))];
    } catch { /* Browser storage is optional. */ }
    return [];
  }
  function saveIds(key, ids) {
    if (!remember) return;
    try { localStorage.setItem(prefix + key, JSON.stringify(ids)); } catch { /* optional */ }
  }
  const info = (href, name) => {
    const link = element('a','btn btn-icon btn-ghost-secondary');
    link.href = href;
    link.target = '_blank'; link.rel = 'noopener';
    link.title = t("Entity details: ") + name;
    link.setAttribute('aria-label',link.title);
    link.append(icon('info-circle'));
    return link;
  };

  launch.onclick = () => {
    const menu = element('div','sp-entity-choices dropdown-menu');
    menu.popover = 'auto';
    menu.setAttribute('role','dialog'); menu.setAttribute('aria-label',label);
    const search = element('input', 'form-control');
    search.type = 'search';
    search.placeholder = t("Find entity");
    search.setAttribute('aria-label', search.placeholder);
    const tree = element('div','sp-target-tree');
    const empty = element('div','p-2 text-secondary',t("No matches"));
    const {targets} = data.transfer;
    const sources = sourceNames.map(source => {
      const here = element('div','sp-destination');
      const selected = button(source + t(" (current)"), 'dropdown-item');
      selected.disabled = true;
      selected.title = source;
      selected.prepend(icon('check'));
      here.append(selected);
      if (current) here.append(info(current.href,source));
      return here;
    });
    const parents = new Set(targets.map(row => Number(row.parent)));
    const favorites = new Set(readIds('favorites'));
    const recent = readIds('recent').slice(0, 5);
    function destination(row, promoted) {
      const line = element('div','sp-destination');
      const option = button(promoted ? row.name : row.label || row.name, 'dropdown-item');
      option.title = row.name;
      const depth = promoted ? 0 : Math.min(7, row.name.split(' > ').length - 1);
      option.style.paddingInlineStart = (8 + 16 * depth) + 'px';
      option.prepend(icon(parents.has(row.id) ? 'building-community' : 'building'));
      option.onclick = () => { menu.hidePopover(); confirmMove(row); };
      line.append(option);
      if (remember) {
        const favorite = favorites.has(row.id);
        const star = button('', 'btn btn-icon btn-ghost-secondary flex-shrink-0');
        star.style.flex = 'none';
        star.title = t("Favorite destination: %s").replace('%s', () => row.name);
        star.setAttribute('aria-label', star.title);
        star.setAttribute('aria-pressed', favorite);
        star.append(icon(favorite ? 'star-filled' : 'star'));
        star.onclick = () => {
          if (favorite) favorites.delete(row.id); else favorites.add(row.id);
          saveIds('favorites', [...favorites]);
          render(row.id);
        };
        line.append(star);
      }
      if (!row.outside) line.append(info(data.root + '/front/entity.form.php?id=' + row.id, row.name));
      return line;
    }
    function render(focusId) {
      // Stored IDs only reorder the current server choices, never add targets.
      const remaining = new Map(targets.map(row => [row.id, row]));
      const take = ids => {
        const rows = [];
        for (const id of ids) {
          if (remaining.has(id)) rows.push(remaining.get(id));
          remaining.delete(id);
        }
        return rows;
      };
      const pinned = take(favorites);
      const used = take(recent);
      tree.replaceChildren(...sources);
      let focus;
      function group(label, rows, promoted) {
        if (!rows.length) return;
        const section = element('div', 'sp-target-group');
        if (label) section.append(element('div', 'dropdown-header', label));
        for (const row of rows) {
          const line = destination(row, promoted);
          section.append(line);
          if (row.id === focusId) focus = line.querySelector('[aria-pressed]');
        }
        tree.append(section);
      }
      group(t("Favorite destinations"), pinned, true);
      group(t("Recent destinations"), used, true);
      group(pinned.length || used.length ? t("Other destinations") : '', [...remaining.values()], false);
      search.oninput();
      focus?.focus();
    }
    search.oninput = () => {
      const query = search.value.trim().toLowerCase();
      for (const line of tree.querySelectorAll('.sp-destination')) line.hidden = !line.firstChild.title.toLowerCase().includes(query);
      for (const group of tree.querySelectorAll('.sp-target-group')) group.hidden = !group.querySelector('.sp-destination:not([hidden])');
      empty.hidden = !!tree.querySelector(':not([hidden]).sp-destination');
    };
    render();
    menu.append(search,tree,empty);
    (launch.closest('dialog') || document.body).append(menu);
    const place = () => {
      const rect = launch.getBoundingClientRect();
      const below = innerHeight - rect.bottom;
      const above = below < 300 && rect.top > below;
      menu.style.maxHeight = Math.max(100, (above ? rect.top : below) - 12) + 'px';
      menu.style.left = Math.max(8,Math.min(innerWidth - 8,rect.right) - menu.offsetWidth) + 'px';
      menu.style.top = above ? 'auto' : rect.bottom + 4 + 'px';
      menu.style.bottom = above ? innerHeight - rect.top + 4 + 'px' : 'auto';
    };
    menu.ontoggle = () => {
      if (menu.matches(':popover-open')) return;
      window.removeEventListener('resize',place);
      window.removeEventListener('scroll',place,true);
      launch.setAttribute('aria-expanded','false'); menu.remove();
    };
    menu.showPopover({source:launch}); place();
    window.addEventListener('resize',place);
    window.addEventListener('scroll',place,true);
    launch.setAttribute('aria-expanded','true'); search.focus();
  };
  return id => saveIds('recent', [id, ...readIds('recent').filter(value => value !== id)].slice(0, 5));
};
