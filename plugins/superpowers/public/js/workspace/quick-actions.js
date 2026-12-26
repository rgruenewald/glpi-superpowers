(window.SuperpowersOverview ??= {}).quickActions = function (ui) {
  'use strict';
  const {context, element, button, t} = ui;
  const options = context.quick;
  const native = window.SuperpowersOverview.nativeActions(ui);
  const write = window.SuperpowersOverview.quickWrite(ui);
  const actions = {
    claim: [t("Assign to me"), 'user-check'], assign: [t("Assign"), 'users'], status: [t("Status"), 'circle-dot'],
    note: [t("Internal note"), 'note'], priority: [t("Priority"), 'flag'], category: [t("Category"), 'folder'],
    observer: [t("Observer"), 'eye'], transfer: [t("Ticket transfer"), 'arrows-exchange'],
    link: [t("Link tickets"), 'link'], merge: [t("Merge tickets"), 'git-merge'], trash: [t("Move to trash"), 'trash'],
    spam: [options.spamLabel, 'shield-x'],
    native: [t("Other GLPI actions"), 'list'],
  };
  const usable = key => Object.hasOwn(actions,key) && options[key] !== false;
  const primary = options.primary.filter(usable);
  const more = options.more.filter(usable);
  const all = [...primary,...more];
  const collator = new Intl.Collator(window.SuperpowersLocale || document.documentElement.lang || 'en', {sensitivity:'base'});
  const groups = [
    [t("Ticket details"), ['status','priority','category']],
    [t("Add and link"), ['note','link','merge']],
    [t("Organize"), ['claim','assign','observer','transfer']],
    [t("Delete"), ['spam','trash']],
  ];
  const columns = {12:'status',3:'priority',5:'assign',8:'assign',7:'category',80:'transfer'};
  let previous;
  return output => {
    const table = output.querySelector('table.sp-tickets');
    if (!table || table === previous) return;
    previous = table;
    const card = table.closest('.search-card');
    const controls = card.querySelector('.search-controls');
    const original = card.querySelector('.massiveactions-control a.btn');
    if (!controls || !original || card.querySelector('[name="is_deleted"][value="1"]:checked, input[type=hidden][name="is_deleted"][value="1"]')) return;
    const entries = [];
    for (const row of table.querySelectorAll('tbody > tr.sp-open-ticket')) {
      const box = row.querySelector('input.massive_action_checkbox:not(:disabled)');
      const id = Number(box?.name.match(/^item\[Ticket\]\[(\d+)\]$/)?.[1]);
      if (Number.isSafeInteger(id) && id > 0) entries.push({row,box,id});
    }
    if (!entries.length || entries.length !== table.querySelectorAll('tbody .massive_action_checkbox').length) return;
    const selected = () => entries.filter(item => item.box.isConnected && item.box.checked);
    const bar = element('div','sp-selection');
    const count = element('strong','');
    count.setAttribute('aria-live','polite');
    const pop = element('div','sp-actions-pop dropdown-menu');
    pop.setAttribute('popover','auto');
    card.append(pop);
    let source;
    pop.addEventListener('toggle', () => source?.setAttribute('aria-expanded', String(pop.matches(':popover-open'))));
    function sync() {
      pop.hidePopover();
      const list = selected();
      const header = table.querySelector('thead .massive_action_checkbox');
      if (header) {
        header.checked = list.length > 0 && list.length === entries.filter(item => item.box.isConnected).length;
        header.indeterminate = list.length > 0 && !header.checked;
      }
      bar.hidden = !list.length;
      count.textContent = t("Selected: %d").replace('%d',list.length);
      if (options.bulk) card.classList.toggle('sp-selecting',!!list.length);
    }
    function trigger(text,icon,classes='btn btn-sm') {
      const node = button(text,classes);
      const glyph = element('i','ti ti-' + icon);
      glyph.setAttribute('aria-hidden','true');
      node.prepend(glyph);
      return node;
    }
    function run(action,items,anchor,source='bulk') {
      pop.hidePopover();
      if (!items.length || !card.isConnected) return;
      const args = {card,anchor,action,ids:items.map(item=>item.id),label:actions[action][0]};
      if (action === 'spam') {
        if (items.length > 50) {
          count.textContent = options.spamLimit;
          anchor.focus();
          return;
        }
        if (options.spam) location.assign(options.spam + '?source=' + source + '&ids=' + args.ids.join(','));
        return;
      }
      if (['claim','note','transfer'].includes(action)) write(args);
      else native(args);
    }
    function open(anchor,item) {
      if (pop.matches(':popover-open')) pop.hidePopover();
      source?.setAttribute('aria-expanded','false');
      source = anchor;
      const items = item ? [item] : selected();
      const title = item ? t("Ticket #%d").replace('%d',item.id) : count.textContent;
      pop.replaceChildren(element('strong','dropdown-header',title));
      function appendAction(key) {
        const node = trigger(...actions[key],'dropdown-item' + (['trash','spam'].includes(key) ? ' text-danger' : ''));
        node.dataset.action = key;
        node.onclick = () => run(key,items,anchor,item ? 'row' : 'bulk');
        pop.append(node);
      }
      const visible = item ? all : more;
      for (const [label,keys] of groups) {
        const entries = keys.filter(key => visible.includes(key));
        if (!entries.length) continue;
        pop.append(element('h6','dropdown-header sp-action-heading',label));
        entries.sort((a,b) => collator.compare(actions[a][0],actions[b][0])).forEach(appendAction);
      }
      if (visible.length) pop.append(element('div','dropdown-divider'));
      appendAction('native');
      pop.showPopover();
      const bounds = anchor.getBoundingClientRect();
      pop.style.left = Math.max(6,Math.min(bounds.right-pop.offsetWidth,innerWidth-pop.offsetWidth-8)) + 'px';
      pop.style.top = Math.max(6,Math.min(bounds.bottom+3,innerHeight-pop.offsetHeight-8)) + 'px';
      pop.querySelector('button').focus({preventScroll:true});
    }
    if (options.bulk) {
      bar.append(count);
      for (const key of primary) {
        const node = trigger(...actions[key]);
        node.dataset.action = key;
        if (['trash','spam'].includes(key)) node.classList.add('text-danger');
        if (key === 'claim') node.classList.add('btn-primary');
        node.onclick = () => run(key,selected(),node);
        bar.append(node);
      }
      const extra = trigger('','dots','btn btn-sm btn-icon');
      extra.title = t("More actions");
      extra.setAttribute('aria-label',extra.title);
      extra.setAttribute('aria-expanded','false');
      extra.onclick = () => open(extra);
      const clear = trigger('','x','btn btn-sm btn-icon ms-auto');
      clear.setAttribute('aria-label',t("Clear selection"));
      clear.onclick = () => {
        const first = selected()[0];
        for (const {box} of selected()) box.checked = false;
        first?.box.dispatchEvent(new Event('change',{bubbles:true}));
        first?.box.focus();
      };
      bar.append(extra,clear);
      controls.before(bar);
      table.addEventListener('sp-transferred',sync);
      table.addEventListener('change',e=>{ if (e.target.matches('.massive_action_checkbox')) queueMicrotask(sync); });
      table.addEventListener('click',e=>{ if (e.target.matches('.massive_action_checkbox')) queueMicrotask(sync); });
      sync();
    }
    if (options.row) table.tHead.rows[0].append(element('th','sp-actions-column',t("Actions")));
    for (const item of entries) {
      if (options.row) {
        const cell = item.row.insertCell();
        cell.className = 'sp-actions-column';
        const dots = trigger('','dots','btn btn-sm btn-icon btn-ghost-primary');
        dots.setAttribute('aria-label',t("Actions") + ' #' + item.id);
        dots.onclick = () => open(dots,item);
        cell.append(dots);
      }
      if (!options.inline) continue;
      for (const [column,key] of Object.entries(columns)) {
        if (!all.includes(key)) continue;
        const target = item.row.querySelector('[data-searchopt-content-id="'+column+'"]:not(.sp-merged)')
          || (key === 'transfer' && item.row.querySelector('.sp-meta-80'));
        if (!target) continue;
        const edit = trigger('','pencil','btn btn-icon btn-sm btn-ghost-primary sp-cell-edit');
        edit.setAttribute('aria-label',actions[key][0] + ' #' + item.id);
        edit.onclick = () => run(key,[item],edit);
        target.append(edit);
        target.addEventListener('click',event=>{
          if (event.target.closest('button,a,input,label,select,[data-bs-toggle]') || event.ctrlKey || event.shiftKey
              || event.metaKey || event.altKey || window.getSelection()?.toString()) return;
          event.stopPropagation();
          edit.click();
        });
      }
    }
  };
};
