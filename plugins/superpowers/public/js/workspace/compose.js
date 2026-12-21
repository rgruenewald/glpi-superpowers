(window.SuperpowersDetails ??= {}).compose = function (dependencies) {
  'use strict';
  const {button, context, element, icon, small, t} = dependencies;

  function templateBrowser(tools) {
    const menu = tools?.querySelector('.superpowers-tools');
    const summary = menu?.querySelector('summary');
    if (!summary) return;
    summary.prepend(icon('template'));
    summary.onclick = event => {
      const selects = [...menu.querySelectorAll('select')];
      if (!selects.length || !selects.every(s => window.jQuery?.(s).data('select2')?.dataAdapter?.query)) return;
      event.preventDefault();
      const dialog = element('dialog','sp-template-browser');
      const search = element('input','form-control');
      search.type = 'search';
      search.placeholder = t('Find a template','Vorlage suchen');
      search.setAttribute('aria-label',search.placeholder);
      const close = small(t('Close','Schließen'),'x');
      const head = element('div','d-flex align-items-center gap-2');
      head.append(element('strong','me-auto',summary.textContent),close);
      dialog.setAttribute('aria-label',summary.textContent);
      dialog.append(head,search);
      const columns = element('div','sp-template-lists');
      const queries = selects.map(select => {
        const title = select.name === 'tasktemplates_id' ? t('Task templates','Aufgabenvorlagen') : select.name === 'solutiontemplates_id' ? t('Solution templates','Lösungsvorlagen') : t('Answer templates','Antwortvorlagen');
        const pane = element('section');
        const heading = element('div','d-flex align-items-center');
        heading.append(element('strong','me-auto',title));
        const create = select.parentElement.querySelector('button');
        if (create) {
          const add = small(create.title || title,'plus');
          add.onclick = () => { dialog.close(); create.click(); };
          heading.append(add);
        }
        const list = element('div','sp-template-results');
        pane.append(heading,list);
        columns.append(pane);
        const native = window.jQuery(select).data('select2');
        let revision = 0;
        function render(rows) {
          for (const row of rows) {
            if (row.children?.length) {
              list.append(element('small','text-muted',row.text));
              render(row.children);
            } else if (Number(row.id) > 0) {
              const pick = button(row.text,'btn btn-ghost-secondary');
              pick.disabled = !!row.disabled;
              pick.onclick = () => {
                dialog.close();
                if (![...select.options].some(o => o.value === String(row.id))) select.add(new Option(row.text,row.id));
                window.jQuery(select).val(row.id).trigger('change');
              };
              list.append(pick);
            }
          }
        }
        return function query(page = 1) {
          const current = ++revision;
          if (page === 1) list.replaceChildren();
          const loading = element('small','',t('Loading…','Laden…'));
          list.append(loading);
          // Keep the configured entity, permissions and pagination of each GLPI picker.
          const timeout = setTimeout(() => {
            if (dialog.open && current === revision) loading.textContent = t('Unable to load templates. Try searching again.','Vorlagen nicht geladen. Bitte erneut suchen.');
          },10000);
          native.dataAdapter.query({term:search.value,page},data => {
            clearTimeout(timeout);
            if (!dialog.open || current !== revision) return;
            loading.remove();
            render(data.results || []);
            if (data.pagination?.more) {
              const more = button(t('Show more','Mehr anzeigen'),'btn btn-sm');
              more.onclick = () => { more.remove(); query(page+1); };
              list.append(more);
            }
            if (!list.childElementCount) list.textContent = t('No results','Keine Treffer');
          });
        };
      });
      dialog.append(columns);
      document.body.append(dialog);
      dialog.onkeydown = e => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        dialog.close();
      };
      close.onclick = () => dialog.close();
      dialog.onclose = () => { dialog.remove(); summary.focus(); };
      dialog.showModal();
      search.focus();
      search.oninput = () => queries.forEach(query => query());
      search.oninput();
    };
  }

  function sharedTools(footer,fields,knowledge) {
    if (!footer) return;
    const tools = element('div','sp-shared-tools');
    const selects = fields.filter(field => field.querySelector('select:not(:disabled)') && !field.hidden);
    if (selects.length) {
      const menu = element('details','superpowers-tools');
      menu.append(element('summary','',t('Templates','Vorlagen')));
      for (const field of selects) menu.append(field);
      tools.append(menu);
      templateBrowser(tools);
    }
    if (knowledge) {
      const open = button(t('Knowledge base','Wissensdatenbank'),'btn superpowers-knowledge-search');
      open.prepend(icon('book'));
      open.onclick = () => knowledge.click();
      tools.append(open);
      knowledge.closest('.form-field').hidden = true;
    }
    if (tools.childElementCount) footer.prepend(tools);
  }

  function composeStatus(left,dock) {
    const card = left.closest('.sp-work');
    const status = card.querySelector('#item-main select[name=status]');
    const states = {assigned:2,waiting:4,solved:5};
    for (const select of dock.querySelectorAll('.superpowers-status select')) {
      const trigger = button('','btn sp-after-status');
      const menu = element('div','sp-work-menu card sp-glass-tile');
      menu.popover = 'auto';
      menu.onkeydown = e => { if (e.key === 'Escape') e.stopPropagation(); };
      trigger.popoverTargetElement = menu;
      trigger.onkeydown = e => { if (e.key === 'Escape' && menu.matches(':popover-open')) e.stopPropagation(); };
      select.hidden = true;
      select.after(trigger,menu);
      trigger.setAttribute('aria-label',t('Status afterwards','Status danach'));
      const render = () => {
        const current = status?.value || dock.querySelector('[name=expected_status]')?.value;
        trigger.disabled = select.disabled;
        menu.replaceChildren();
        for (const option of select.options) {
          const state = states[option.value] || current;
          const label = !option.value && status?.selectedOptions[0] ? status.selectedOptions[0].text : option.text;
          const mark = icon(({5:'circle',6:'circle-check-filled',10:'help-circle'})[state] || 'circle-filled');
          mark.dataset.state = state;
          if (option.selected) {
            trigger.replaceChildren(mark.cloneNode(),label,icon('chevron-down'));
            trigger.setAttribute('aria-label',t('Status afterwards: ','Status danach: ')+label);
          }
          if (option.value && String(state) === current && !option.selected) continue;
          const item = button(label,'dropdown-item');
          item.prepend(mark);
          item.disabled = option.disabled;
          item.setAttribute('aria-pressed',String(option.selected));
          item.onclick = () => {
            menu.hidePopover();
            select.value = option.value;
            select.dispatchEvent(new Event('change',{bubbles:true}));
            trigger.focus();
          };
          menu.append(item);
        }
      };
      menu.addEventListener('beforetoggle',e => {
        if (e.newState !== 'open') return;
        render();
        const box = trigger.getBoundingClientRect();
        menu.style.width = Math.min(256,innerWidth-16)+'px';
        menu.style.right = Math.max(8,Math.min(innerWidth-264,innerWidth-box.right))+'px';
        menu.style.bottom = innerHeight-box.top+4+'px';
        menu.style.maxHeight = Math.max(80,box.top-12)+'px';
      });
      select.addEventListener('change',render);
      dock.addEventListener('change',e => { if (e.target.matches('input[type=checkbox]')) queueMicrotask(render); });
      new MutationObserver(render).observe(select,{attributes:true,attributeFilter:['disabled']});
      select.addEventListener('sp-refresh-status',render);
      render();
    }
  }

  function knowledgePreview() {
    let timer, request;
    function preview(event) {
      const row = event.target.closest('#modal_search_knowbaseitem .search-card .list-group-item[data-knowbaseitem-id]');
      if (!row || (event.relatedTarget instanceof Node && row.contains(event.relatedTarget)) || !document.querySelector('.sp-work #superpowers-dock')) return;
      const id = Number(row.dataset.knowbaseitemId);
      if (!Number.isSafeInteger(id) || id < 1) return;
      const card = row.closest('.search-card');
      const list = row.parentElement;
      if (row.classList.contains('sp-previewing')) return;
      card.querySelector('.sp-previewing')?.classList.remove('sp-previewing');
      row.classList.add('sp-previewing');
      clearTimeout(timer);
      request?.abort();
      const pane = card.querySelector('.sp-kb-preview') || element('aside','sp-kb-preview');
      if (!pane.isConnected) {
        const observer = new MutationObserver(() => {
          if (card.querySelector('.sp-previewing')) return;
          pane.remove();
          observer.disconnect();
        });
        observer.observe(card,{childList:true,subtree:true});
      }
      list.after(pane);
      const text = element('div','',t('Loading…','Laden…'));
      pane.replaceChildren(element('strong','',row.querySelector('.fs-2')?.textContent.trim()),text);
      const controller = new AbortController();
      request = controller;
      timer = setTimeout(async () => {
        if (!row.isConnected) return;
        try {
          const res = await fetch(context().root+'/Knowbase/KnowbaseItem/'+id+'/Content',{
            headers:{'X-Requested-With':'XMLHttpRequest'},redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])
          });
          if (!res.ok) throw Error();
          const template = document.createElement('template');
          template.innerHTML = await res.text();
          if (controller.signal.aborted || !row.isConnected) return;
          template.content.querySelectorAll('script,style').forEach(node => node.remove());
          template.content.querySelectorAll('br,p,li,div,h1,h2,h3,h4,h5,h6,tr').forEach(node => node.after(String.fromCharCode(10)));
          text.textContent = template.content.textContent.trim() || t('Open the full preview for media.','Medien in der Vollansicht öffnen.');
        } catch {
          if (!controller.signal.aborted) text.textContent = t('Preview unavailable','Vorschau nicht verfügbar');
        }
      },250);
    }
    document.addEventListener('mouseover',preview);
    document.addEventListener('focusin',preview);
    document.addEventListener('hidden.bs.modal',event => {
      if (event.target.id !== 'modal_search_knowbaseitem') return;
      clearTimeout(timer);
      request?.abort();
      event.target.querySelector('.sp-kb-preview')?.remove();
      event.target.querySelector('.sp-previewing')?.classList.remove('sp-previewing');
    });
  }

  function inlineMail(left) {
    left.addEventListener('superpowers:compose-mounted', event => {
      const dock = event.target.closest('.superpowers-dock');
      const form = dock?.querySelector('.superpowers-compose');
      if (!form || dock.querySelector('.sp-minimize')) return;
      const hide = dock.querySelector('.superpowers-dock-header .btn-close');
      const minimize = small(t('Minimize editor','Editor minimieren'),'minus');
      minimize.classList.add('sp-minimize');
      minimize.onclick = () => hide.click();
      const dismiss = small(t('Close and discard','Schließen und Eingaben verwerfen'),'x');
      hide.before(minimize,dismiss);
      hide.hidden = true;
      dismiss.onclick = () => {
        const discard = dock.querySelector('[data-discard]:not([hidden])');
        if (discard) discard.click(); else hide.click();
      };
      const footer = form.querySelector('.superpowers-actions');
      const tools = form.querySelector('.superpowers-compose-tools');
      if (tools && footer) {
        footer.prepend(tools);
        templateBrowser(tools);
        tools.querySelector('.superpowers-options summary')?.prepend(icon('adjustments'));
      }
      const send = footer?.querySelector('button[type=submit] span:not([data-send-solved])');
      if (send) send.textContent = t('Send','Senden');
      const files = form.querySelector('.superpowers-attach');
      const hint = files?.querySelector(':scope > .superpowers-help');
      if (hint) files.querySelector('.superpowers-choose-files')?.after(hint);
      const label = files?.querySelector('[name=include_history]')?.closest('label');
      const caption = [...label?.childNodes || []].find(n => n.nodeType === 3 && n.textContent.trim());
      if (caption) caption.textContent = t('Append history below','Verlauf unten anhängen');
      // GLPI and Ticketmailer finish initializing both forms on document first.
      queueMicrotask(() => {
        const note = dock.querySelector('[data-superpowers-panel=internal_note]');
        const attach = note?.querySelector('.superpowers-choose-files');
        if (attach) attach.replaceChildren(icon('paperclip'),t('Attach files','Dateien anhängen'));
        if (note) sharedTools(note.querySelector('.superpowers-note-actions'),
          [...note.querySelectorAll('.superpowers-note-template,.superpowers-note-solution-template')],
          note.querySelector('.superpowers-note-knowledge button'));
        composeStatus(left,dock);
      });
    });
  }

  return {knowledgePreview, inlineMail, sharedTools};
};
