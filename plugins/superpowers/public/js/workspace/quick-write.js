(window.SuperpowersOverview ??= {}).quickWrite = function (ui) {
  'use strict';
  const {context, root, t, button, element} = ui;
  return async function ({card, action, ids, anchor, label}) {
    const transfer = action === 'transfer';
    const dialog = element('dialog','sp-quick-dialog');
    dialog.setAttribute('aria-label',label);
    const request = async (id, fields) => {
      const path = transfer ? 'transfer' : 'quick';
      const res = await fetch(root+'/plugins/superpowers/front/'+path+'.php', {
        method:'POST', redirect:'error', headers:{'X-Requested-With':'XMLHttpRequest'},
        body:new URLSearchParams(id === null ? {action,...fields} : {id,action,...fields}),signal:AbortSignal.timeout(20000),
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
    const batchSize = transfer ? 1 : 10;
    for (let start = 0; start < ids.length; start += batchSize) {
      if (!dialog.open) return;
      const batch = ids.slice(start,start + batchSize);
      let id = batch[0];
      try {
        const rows = batch.length === 1
          ? [await request(id,transfer ? {action:'choices'} : {})]
          : (await request(null,{ids:batch.join(',')})).plans;
        if (!dialog.open) return;
        if (!Array.isArray(rows) || rows.length > batch.length) throw Error();
        for (const [index,ticket] of batch.entries()) {
          id = ticket;
          const plan = rows[index];
          if (batch.length > 1 && plan?.id !== id) throw Error();
          if (action === 'claim' && plan.unavailable) {
            status.textContent = '#' + id + ': ' + plan.unavailable;
            return;
          }
          if (!plan.revision || (batch.length > 1 && typeof plan.revision !== 'string')) throw Error();
          plans.set(id,plan);
        }
      } catch {
        status.textContent = '#' + id + ': ' + failed;
        return;
      }
    }
    if (!dialog.open) return;
    status.textContent = '';
    let target, select, confirmedName, rememberMove;
    if (transfer) {
      const all = [...plans.values()];
      const common = all.map(plan => new Set(plan.targets.map(row => row.id)));
      const targets = all[0].targets.filter(row => common.every(set => set.has(row.id)));
      const sources = [...new Set(all.map(plan => plan.source))];
      select = button(t("Move ticket to another entity"),'form-select text-start text-wrap');
      select.setAttribute('aria-haspopup','dialog');
      select.setAttribute('aria-expanded','false');
      select.disabled = !targets.length;
      if (!targets.length) status.textContent = t("No matches");
      status.before(select);
      const data = {root, user:context.user, features:context.quick, transfer:{targets}};
      rememberMove = window.SuperpowersEntityPicker(ui, data, select, preview, null, sources);
      async function preview(row) {
        if (select.disabled || !targets.includes(row)) return;
        confirmedName = null;
        confirm.disabled = true;
        impact.replaceChildren();
        target = row.id;
        select.value = String(target);
        select.textContent = row.name;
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
          if (select.textContent !== row.name || select.value !== String(target)) {
            impact.replaceChildren();
            throw Error();
          }
          confirmedName = row.name;
          status.textContent = row.mayLoseAccess
            ? t("You may lose access to this ticket with your current profile.") : '';
          confirm.disabled = false;
        } catch { status.textContent = failed; }
        finally { select.disabled = false; }
      }
    } else if (action === 'note') {
      note.oninput = () => { confirm.disabled = !note.value.trim(); };
      confirm.disabled = !note.value.trim();
    } else confirm.disabled = false;
    confirm.onclick = async () => {
      if (transfer && (!confirmedName || !dialog.contains(select) || select.disabled
        || select.textContent !== confirmedName || select.value !== String(target))) {
        confirmedName = null;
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
      if (transfer && done.size) rememberMove(target);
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
        // A deferred history replay refreshes the destination instead.
        if (!done.size || !card.isConnected || dialog.dataset.spReplay) return;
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
