(window.SuperpowersOverview ??= {}).results = function (dependencies) {
  'use strict';
  const {mountEntity, quickFilters, shortField, ticketGroups, rowPreviews, insertAction, reduceTools,
    button, context, element, preference, root, t, ticketDate} = dependencies;

  function shortenDate(cell, today, yesterday) {
    const value = cell?.querySelector(':scope > span.text-nowrap');
    const full = value?.textContent.trim();
    const date = ticketDate(full)?.toDateString();
    if (!date || value.childElementCount) return;
    const time = full.split(' ')[1].slice(0, 5);
    value.classList.toggle('sp-today', date === today);
    const label = date === today ? t("Today") : date === yesterday ? t("Yesterday") : '';
    if (!label) return;
    value.title = full;
    value.setAttribute('aria-label', full);
    value.textContent = label + ', ' + time;
  }

  function selectField(label, choices) {
    const select = element('select', 'form-select form-select-sm');
    select.setAttribute('aria-label', label);
    for (const [value, name] of choices) select.add(new Option(name, value));
    return select;
  }

  function statusStyle(table, menu, targets) {
    const label = t("Status display");
    const modes = [['both', t("Icon and text")], ['icon', t("Icon only")],
      ['text', t("Text only")]];
    if (targets.length) modes.unshift(['subject', t("Icon before subject")]);
    const style = selectField(label, modes);
    const saved = preference('statusStyle');
    style.value = modes.some(([id]) => id === saved) ? saved : 'both';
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
    // Resolve direct cells once per render; never cache across GLPI updates.
    const cells = new Map();
    const subjects = new Map();
    for (const row of rows) {
      const fields = new Map();
      for (const cell of row.cells) {
        const id = cell.dataset.searchoptContentId;
        if (id && cell.tagName === 'TD' && !fields.has(id)) fields.set(id, cell);
      }
      cells.set(row, fields);
      subjects.set(row, fields.get('1')?.querySelector(ticketLink));
    }
    const get = (row, id) => cells.get(row).get(id);
    table.classList.add('sp-tickets');
    const names = {'1': t("Subject"), '2': t("No."), '4': shortField('4'),
      '5': shortField('5'), '19': shortField('19'), '15': shortField('15')};
    for (const [id, text] of Object.entries(names)) {
      const th = header(id);
      const node = th && [...th.childNodes].find(n => n.nodeType === 3 && n.data.trim());
      if (node && /^(de|en|fr)(?:[-_]|$)/i.test(document.documentElement.lang)) {
        th.title = node.data.trim();
        node.data = text + ' ';
      }
    }
    // Keep sorted columns available as native sort targets, including their direction.
    const merge = ['4', '80'].filter(id => header(id)?.dataset.sortOrder === 'nosort'
      && rows.every(row => subjects.get(row) && get(row, id)));
    for (const id of merge) header(id).classList.add('sp-merged');
    const now = new Date();
    const today = now.toDateString();
    now.setDate(now.getDate() - 1);
    const yesterday = now.toDateString();
    const statusTargets = [];
    for (const row of rows) {
      const title = get(row, '1');
      const link = subjects.get(row);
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
          part.append(element('span', 'visually-hidden', (names[id] || t("Entity")) + ': '));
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
        assignee.append(element('span', 'visually-hidden', t("Unassigned")));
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
      if (badge.querySelector('.assigned') && badge.lastChild?.nodeType === 3 && /^(de|en|fr)(?:[-_]|$)/i.test(document.documentElement.lang)) {
        badge.lastChild.data = t("In progress");
      }
    }
    statusStyle(table, card.querySelector('.sp-tools'), statusTargets.length === rows.length ? statusTargets : []);
    table.addEventListener('click', event => {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey
        || event.target.closest('a, button, input, label, select, textarea, [role="button"], [contenteditable], [data-bs-toggle]')
        || window.getSelection()?.toString()) return;
      const cell = event.target.closest('td[data-searchopt-content-id]');
      const row = cell?.closest('tr.sp-open-ticket');
      if (row) row.querySelector(':scope > td[data-searchopt-content-id="1"]')?.querySelector(ticketLink)?.click();
    });
    const info = card.querySelector('.page-infos');
    const range = info?.textContent.trim().match(/^(?:Zeige|Showing|Affichage de) ([0-9]+) (?:bis|to|à) ([0-9]+) (?:von|of|sur) ([0-9]+) (?:Zeilen|rows|entries|lignes|entrées)$/i);
    if (range) info.textContent = range[1] + '–' + range[2] + t(" of ") + range[3] + t(" Tickets");
    const limit = card.querySelector('span[id^="list_limit"][id$="_label"]');
    if (limit) limit.textContent = t("Tickets per page");
    ticketGroups(table, card, rows);
  }

  function compactPager(card) {
    const pager = card.querySelector('.search-footer .search-pager');
    if (!pager || pager.classList.contains('sp-pager')) return;
    pager.classList.add('sp-pager');
    for (const select of pager.querySelectorAll('.search-limit-dropdown')) {
      select.setAttribute('aria-label', t("Tickets per page"));
      for (const option of select.options) {
        option.textContent = option.textContent.trim() + ' ' + t("per page");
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
        const prefix = t("Sorted by ");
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
    if (!alert.querySelector('.sp-empty') && alert.textContent.trim() !== t("No results found")) return;
    const hint = element('div', 'sp-empty', context.all || !context.multiple
        ? t("No matching tickets. Check the filters or choose a different list.")
        : t("No matching tickets in the selected entity."));
    const selectAll = controls?.querySelector('.sp-entity-quick button:has(.ti-eye)');
    if (!context.all && selectAll) {
      const reset = button(t("Show all entities"), 'btn btn-sm ms-2');
      reset.addEventListener('click', () => selectAll.click());
      hint.append(reset);
    }
    alert.replaceChildren(hint);
  }

  return {updateResults};
};
