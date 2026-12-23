(window.SuperpowersOverview ??= {}).quickWrite = function (ui) {
  'use strict';
  const {context, root, t, button, element} = ui;
  const prefix = 'ticketworkspace.' + root + '.' + context.user + '.details.transfer.';
  function read(key) {
    if (!context.quick.remember) return [];
    try {
      const ids = JSON.parse(localStorage.getItem(prefix + key));
      if (Array.isArray(ids)) return ids.filter(Number.isSafeInteger);
    } catch { /* Optional local preference. */ }
    return [];
  }
  return async function ({card, action, ids, anchor, label}) {
    const transfer = action === 'transfer';
    const dialog = element('dialog','sp-quick-dialog');
    dialog.setAttribute('aria-label',label);
    const request = async (id, fields) => {
      const path = transfer ? 'transfer' : 'quick';
      const res = await fetch(root+'/plugins/superpowers/front/'+path+'.php', {
        method:'POST', redirect:'error', headers:{'X-Requested-With':'XMLHttpRequest'},
        body:new URLSearchParams({id,action,...fields}),signal:AbortSignal.timeout(20000),
      });
      if (!res.ok) throw Error();
      return res.json();
    };
    const info = element('div','text-break',t("Affected tickets")+': '+ids.length+' · #'+ids.join(', #'));
    const status = element('div','text-secondary',t("Checking permissions …"));
    status.setAttribute('role','status');
    const impact = element('div','sp-impact');
    const note = element('textarea','form-control');
    note.rows = 4;
    note.maxLength = 4000;
    note.setAttribute('aria-label',label);
    const cancel = button(t("Cancel"),'btn');
    const confirm = button(label,'btn btn-primary');
    confirm.disabled = true;
    const footer = element('div','d-flex flex-wrap gap-2 justify-content-end');
    footer.append(cancel,confirm);
    dialog.append(element('h3','mb-0',label),info);
    if (action === 'note') dialog.append(note);
    dialog.append(status,impact,footer);
    document.body.append(dialog);
    dialog.showModal();
    let savedNote = false;
    const dirty = () => !savedNote && note.value !== '';
    const warn = event => {
      if (dirty()) { event.preventDefault(); event.returnValue = true; }
    };
    if (action === 'note') window.addEventListener('beforeunload', warn);
    const close = () => {
      if (!cancel.disabled && (!dirty() || window.confirm(t("Discard your changes?")))) dialog.close();
    };
    cancel.onclick = close;
    dialog.oncancel = e => { e.preventDefault(); close(); };
    dialog.onclose = () => {
      window.removeEventListener('beforeunload', warn);
      dialog.remove();
      anchor.focus({preventScroll:true});
    };
    const plans = new Map();
    const failed = t("Check permissions and reload the ticket.");
    for (const id of ids) {
      if (!dialog.open) return;
      try {
        const plan = await request(id,transfer ? {action:'choices'} : {});
        if (!plan.revision) throw Error();
        plans.set(id,plan);
      } catch {
        status.textContent = '#' + id + ': ' + failed;
        return;
      }
    }
    if (!dialog.open) return;
    status.textContent = '';
    let target, select, confirmedOption;
    if (transfer) {
      select = element('select','form-select');
      select.setAttribute('aria-label',label);
      select.add(new Option(t("Move ticket to another entity"),''));
      const choices = plans.get(ids[0]).targets;
      const common = [...plans.values()].map(plan=>new Set(plan.targets.map(row=>row.id)));
      const favorites = read('favorites');
      const rank = new Map([...new Set([...favorites,...read('recent')])].map((id,i)=>[id,i]));
      choices.sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity));
      for (const row of choices) {
        if (common.every(set=>set.has(row.id))) select.add(new Option((favorites.includes(row.id)?'★ ':'')+row.name,row.id));
      }
      if (select.length === 1) status.textContent = t("No matches");
      status.before(select);
      select.onchange = async () => {
        if (select.disabled) return;
        confirmedOption = null;
        confirm.disabled = true;
        impact.replaceChildren();
        status.textContent = '';
        const option = select.selectedOptions[0];
        if (!option || option.disabled || !select.value) return;
        target = Number(select.value);
        if (String(target) !== select.value || !common.every(set=>set.has(target))) return;
        select.disabled = true;
        status.textContent = t("Checking assignments …");
        try {
          for (const [id,plan] of plans) {
            if (!dialog.open) return;
            const change = await request(id,{action:'preview',target,revision:plan.revision});
            if (!change.confirmation) throw Error();
            plan.confirmation = change.confirmation;
            impact.append(element('strong','d-block mt-1','#'+id+' · '+plan.source),
              element('div','',t("Assignees kept: %d of %d").replace('%d',change.users).replace('%d',change.totalUsers)),
              element('div','',t("Groups kept: %d of %d").replace('%d',change.groups).replace('%d',change.totalGroups)),
              element('div','',t("Status after transfer: ")+change.status));
            if (change.losesCategory) impact.append(element('strong','text-danger',t("The current category will be removed.")));
          }
          if (select.selectedOptions[0] !== option || select.value !== String(target)) {
            impact.replaceChildren();
            throw Error();
          }
          confirmedOption = option;
          status.textContent = choices.find(row=>row.id===target).mayLoseAccess
            ? t("You may lose access to this ticket with your current profile.") : '';
          confirm.disabled = false;
        } catch { status.textContent = failed; }
        finally { select.disabled = false; }
      };
    } else if (action === 'note') {
      note.oninput = () => { confirm.disabled = !note.value.trim(); };
      confirm.disabled = !note.value.trim();
    } else confirm.disabled = false;
    confirm.onclick = async () => {
      if (transfer && (!confirmedOption || !dialog.contains(select) || select.disabled || select.multiple
        || select.selectedOptions[0] !== confirmedOption || confirmedOption.matches(':disabled')
        || select.value !== String(target))) {
        confirmedOption = null;
        confirm.disabled = true;
        impact.replaceChildren();
        select.value = '';
        status.textContent = failed;
        return;
      }
      confirm.disabled = cancel.disabled = note.readOnly = true;
      if (select) select.disabled = true;
      const done = new Set();
      for (const [id,{revision,confirmation}] of plans) {
        status.textContent = t("Saving …")+' #'+id;
        try {
          const result = await request(id,transfer ? {action:'move',revision,confirmation,target,note:''} : {revision,note:note.value});
          if (transfer ? result.moved !== id : action === 'note' ? result.noted !== id : !result.revision) throw Error();
          done.add(id);
          if (transfer) card.querySelector('input[name="item[Ticket]['+id+']"]')?.closest('tr')?.remove();
        } catch { /* Do not retry unconfirmed writes. */ }
      }
      if (transfer && done.size && context.quick.remember) {
        try { localStorage.setItem(prefix+'recent',JSON.stringify([target,...read('recent').filter(id=>id!==target)].slice(0,5))); }
        catch { /* Optional local preference. */ }
      }
      for (const id of done) {
        const box = card.querySelector('input[name="item[Ticket]['+id+']"]:checked');
        if (box) { box.checked=false; box.dispatchEvent(new Event('change',{bubbles:true})); }
      }
      if (transfer && done.size) card.querySelector('table.sp-tickets')?.dispatchEvent(new Event('sp-transferred'));
      const missing = ids.filter(id=>!done.has(id));
      status.textContent = t("Saved")+': '+done.size+'/'+ids.length+(missing.length?' · '+t("Not confirmed")+': #'+missing.join(', #'):'');
      savedNote = missing.length === 0;
      confirm.remove();
      cancel.disabled = false;
      cancel.textContent = t("Close");
      cancel.focus();
      dialog.addEventListener('close',()=>{
        if (!done.size || !card.isConnected) return;
        const output = card.closest('.search-display-data');
        const view = output && window.jQuery?.(output).data('js_class')?.getView();
        if (!view) return;
        // Refresh changed rows even after a partial write. Sorting may move them.
        const selected = new Set([...card.querySelectorAll('tbody .massive_action_checkbox:checked')].map(box=>box.name));
        if (selected.size) {
          const observer = new MutationObserver(() => {
            if (card.isConnected) return;
            observer.disconnect();
            clearTimeout(timer);
            let first;
            for (const box of output.querySelectorAll('tbody .massive_action_checkbox:enabled')) {
              box.checked = selected.has(box.name);
              if (box.checked) first ??= box;
            }
            first?.dispatchEvent(new Event('change',{bubbles:true}));
          });
          const timer = setTimeout(()=>observer.disconnect(), 15000);
          observer.observe(output,{childList:true});
        }
        view.refreshResults();
      },{once:true});
    };
  };
};
