(window.SuperpowersDetails ??= {}).editor = function (dependencies) {
  'use strict';
  const {inlineMail, sharedTools, ask, button, element, icon, resize, small, t, renderTimeline} = dependencies;

  function entryControls(form,title,task) {
    const block = form.closest('.timeline-item');
    const close = block?.querySelector('.close-itil-answer');
    const target = block?.querySelector('.new-itil-answer-form');
    if (!close || (task && !target)) return;
    const minimize = small(t('Minimize','Minimieren'),'minus');
    const discard = small(t('Close and discard','Schließen und Eingaben verwerfen'),'x');
    title.append(minimize,discard);
    close.hidden = true;
    minimize.onclick = () => close.click();
    discard.onclick = async () => {
      if (!await ask(task ? t('Discard task draft?','Aufgabenentwurf verwerfen?') : t('Discard document selection?','Dokumentauswahl verwerfen?'),t('Discard','Verwerfen'))) return;
      if (!form.isConnected) return;
      if (!target) {
        // Documents are rendered eagerly. Preserve GLPI's uploader and its listeners.
        form.querySelector('[name=stop_recording]:not(.d-none)')?.click();
        form.querySelectorAll('.fileupload_info .remove_file_upload,.previews .btn-close').forEach(node=>node.click());
        form.querySelector('.sp-upload-warning')?.remove();
        form.reset();
        jQuery(form).find('select').trigger('change.select2');
        if (form.querySelector('[name^="_filename"],.previews > *')) {
          const info = element('p','text-danger sp-upload-warning',t('Remove remaining attachments before closing.','Bitte verbleibende Anhänge vor dem Schließen entfernen.'));
          form.querySelector('.sp-upload-warning')?.remove();
          form.querySelector('.fileupload')?.after(info);
          form.querySelector('.fileupload')?.scrollIntoView({block:'center'});
          return;
        }
        close.click();
        return;
      }
      block.addEventListener('hidden.bs.collapse',function reset(event) {
        if (event.target !== block) return;
        block.removeEventListener('hidden.bs.collapse',reset);
        for (const field of form.querySelectorAll('textarea[id]')) window.tinymce?.get(field.id)?.remove();
        jQuery(target).empty().attr('data-answer-loaded','false');
        close.hidden = false;
      });
      close.click();
    };
  }

  function actionBar(actions, modes) {
    const bar = element('div','sp-action-bar');
    const dropdown = element('div','dropdown dropup');
    const more = small(t('More actions','Weitere Aktionen'),'dots');
    more.dataset.bsToggle = 'dropdown';
    more.setAttribute('aria-expanded','false');
    const menu = element('div','dropdown-menu');
    dropdown.append(more,menu);
    const targets = new Map([
      ['#new-ITILFollowup-block','reply'],['#new-TicketTask-block','task'],
      ['#new-ITILSolution-block','solution'],['#new-Document_Item-block','document'],
      ['#new-TicketValidation-block','validation'],
    ]);
    const pinned = actions.querySelector('[data-pin-native]')?.dataset.pinNative.split(' ') || [];
    const buttons = new Map();
    for (const control of actions.querySelectorAll('.main-actions [data-bs-target],.superpowers-action-dropdown [data-bs-target],[data-compose-mode],.sp-direct')) {
      const key = control.dataset.composeMode === 'email' ? 'email'
        : control.dataset.composeMode === 'internal_note' || control.matches('.sp-direct') ? 'note'
        : targets.get(control.dataset.bsTarget) || control.dataset.bsTarget;
      if (!key || control.closest('[hidden]:not(.superpowers-timeline-action)')) continue;
      if (buttons.has(key)) control.hidden = true;
      else buttons.set(key,control);
    }
    const email = buttons.get('email');
    const native = buttons.get('reply');
    if (email) {
      buttons.set('reply',email);
      buttons.delete('email');
      if (native) buttons.set('alternative',native);
    }
    for (const key of new Set([...Object.keys(modes), ...buttons.keys()])) {
      const el = buttons.get(key);
      if (!el) continue;
      const mode = modes[key] === 'hide' ? 'hide' : pinned.includes(key) ? 'bar' : modes[key] || 'menu';
      if (mode === 'hide') { el.hidden = true; continue; }
      if (key === 'reply' || key === 'alternative' || key === 'solution') {
        const label = key === 'reply' ? t('Reply','Antworten') : key === 'solution' ? t('Solution','Lösung') : t('GLPI reply','GLPI-Antwort');
        el.replaceChildren(el.querySelector('i') || icon('message'),label);
        if (el === email) el.title = t('Reply by email','Per E-Mail antworten');
      }
      el.classList.remove('btn-primary','btn-outline-secondary','btn-ghost-secondary','dropdown-item','btn');
      el.classList.add(mode === 'menu' ? 'dropdown-item' : 'btn');
      (mode === 'menu' ? menu : bar).append(el);
    }
    const filter = actions.querySelector('.filter-timeline');
    if (filter) {
      for (const [selector,label] of [['.open-timeline-filter-popover',t('Filter timeline','Verlaufsfilter')],['.view-timeline-todo-list',t('To-do list','Aufgabenliste')]]) {
        const trigger = filter.querySelector(selector);
        if (!trigger) continue;
        trigger.title = label; trigger.setAttribute('aria-label',label);
        trigger.classList.remove('btn-icon','me-1','me-2');
      }
      bar.append(filter);
    }
    // Retain GLPI's menu ID and original event handlers for massive actions.
    const nativeMenu = actions.closest('#itil-footer').querySelector('#single-ma-action-menu');
    if (nativeMenu) {
      const container = nativeMenu.parentElement;
      container.classList.remove('d-none','d-sm-block','btn-group');
      container.classList.add('dropdown','dropup');
      const trigger = container.querySelector('#single-action');
      trigger.replaceChildren(icon('dots'));
      trigger.title = more.title;
      trigger.setAttribute('aria-label',more.title);
      if (buttons.has('validation')) nativeMenu.querySelector('[data-action="TicketValidation:submit_validation"]')?.remove();
      if (menu.childElementCount) nativeMenu.prepend(...menu.children,element('hr','dropdown-divider'));
      bar.append(container);
    } else if (menu.childElementCount) bar.append(dropdown);
    for (const group of actions.querySelectorAll('.main-actions,.superpowers-timeline-action')) {
      if (!group.querySelector('.dropdown-item:not([hidden]),.answer-action:not([hidden])')) group.classList.add('sp-empty-actions');
    }
    actions.prepend(bar);
    return buttons;
  }

  // Flatpickr submits wall time without an offset. Use GLPI's calendar day and hour.
  function sessionClock(timeZone) {
    if (!timeZone) return () => new Date();
    let formatter;
    try {
      formatter = new Intl.DateTimeFormat('en-US', {
        timeZone, year:'numeric', month:'numeric', day:'numeric', hour:'numeric', hourCycle:'h23',
      });
    } catch { return () => new Date(); }
    return () => {
      const parts = Object.fromEntries(formatter.formatToParts(new Date()).map(({type,value}) => [type,value]));
      return new Date(+parts.year,parts.month-1,+parts.day,+parts.hour);
    };
  }

  function scheduleShortcuts(form,now) {
    for (const field of form.querySelectorAll('.sp-plan input[name="plan[begin]"]:not(:disabled)')) {
      const picker = field.closest('.flatpickr');
      if (!picker || picker.previousElementSibling?.matches('.sp-date-shortcuts')) continue;
      const select = element('select','form-select sp-date-shortcuts mb-2');
      select.setAttribute('aria-label',t('Schedule task','Aufgabe planen'));
      for (const [value,label] of [
        ['',t('Choose a date below or use a shortcut','Datum unten wählen oder Schnellwahl nutzen')],
        ['0',t('Today at 3 pm','Heute um 15 Uhr')], ['1',t('Tomorrow','Morgen')],
        ['3',t('In 3 days','In 3 Tagen')], ['7',t('In 1 week','In 1 Woche')],
        ['14',t('In 2 weeks','In 2 Wochen')], ['month',t('In 1 month','In 1 Monat')],
      ]) select.add(new Option(label,value));
      const refresh = () => { select.options[1].disabled = now().getHours() >= 15; };
      refresh();
      select.onfocus = refresh;
      select.onchange = () => {
        const value = select.value;
        select.value = '';
        const calendar = picker._flatpickr;
        if (!calendar || field.disabled || !value) return;
        const date = now();
        date.setHours(value === '0' ? 15 : 9,0,0,0);
        if (value === 'month') {
          const day = date.getDate();
          date.setMonth(date.getMonth()+2,0);
          date.setDate(Math.min(day,date.getDate()));
        } else date.setDate(date.getDate()+Number(value));
        if (date > now()) calendar.setDate(date,true);
      };
      picker.before(select);
    }
  }

  function simplifyForms(forms,history,features,timeZone) {
    const now = sessionClock(timeZone);
    function mount() {
      const fresh = forms.querySelectorAll(':is(#new-TicketTask-block,#new-Document_Item-block) form:not(.sp-entry)');
      const edits = history.querySelectorAll('.ITILTask .edit-content form:not(.sp-entry)');
      for (const form of [...fresh,...edits]) {
        const editing = !!form.closest('.edit-content');
        const task = editing || !!form.closest('#new-TicketTask-block');
        const row = form.querySelector(':scope > .row');
        if (!row || !form.querySelector(editing ? '[name=update]' : '[name=add]')) continue;
        form.classList.add('sp-entry',task ? 'sp-task-form':'sp-file-form');
        const title = element('strong','sp-entry-title',task ? t('What needs to be done?','Was ist zu tun?') : t('Upload document','Dokument hochladen'));
        title.prepend(icon(task ? 'checkbox':'paperclip'));
        if (!editing) { form.prepend(title); entryControls(form,title,task); } else { form.closest('.timeline-item')?.classList.add('sp-task-editing'); }
        const file = form.querySelector('.fileupload input[type=file]');
        if (file?.id) {
          const browse = element('label','btn btn-sm btn-outline-secondary sp-browse',t('Attach files','Dateien anhängen'));
          browse.htmlFor = file.id;
          browse.prepend(icon('paperclip'));
          file.classList.add('sp-upload-input');
          file.before(browse);
        }
        const privacy = form.querySelector('input[type=checkbox][name=is_private]');
        if (features.private_task !== false && !editing && task && privacy && !privacy.disabled && !privacy.checked) {
          privacy.checked = true;
          privacy.dispatchEvent(new Event('change',{bubbles:true}));
        }
        if (!task) {
          const upload = form.querySelector('.upload-from-section');
          const drop = form.querySelector('.fileupload');
          if (upload && drop) drop.after(upload);
        }
        form.closest('.timeline-content')?.classList.add('sp-glass-tile');
        if (task) {
          for (const action of form.querySelectorAll('button[name=purge],button[name=unplan]')) {
            action.title = action.textContent.trim();
            if (action.name === 'unplan') {
              action.title = t('Remove schedule','Termin entfernen');
              action.onclick = async event => {
                event.preventDefault();
                const message = t('Remove the start time and duration? The task will be kept.',
                  'Termin und Dauer entfernen? Die Aufgabe bleibt bestehen.');
                if (await ask(message,action.title,'primary') && action.form === form && form.isConnected) {
                  form.requestSubmit(action);
                }
              };
            }
            action.setAttribute('aria-label',action.title);
            action.classList.add('btn-icon');
            action.querySelector('span')?.classList.add('visually-hidden');
          }
          const fields = row.querySelector(':scope > .order-first > .row');
          const plan = fields?.querySelector('button[id^=plan]');
          if (plan) {
            plan.querySelector('span').textContent = t('Schedule a date','Termin festlegen');
            plan.parentElement.classList.add('sp-plan');
            if (!plan.querySelector('i')) plan.querySelector('span').prepend(icon('calendar'));
            // GLPI loads the actual fields on demand. Do not schedule undated tasks on open.
          }
          fields?.querySelector('[name=unplan]')?.closest('.col-12:not(.form-field)')?.classList.add('sp-plan');
          if (fields) {
            const more = button(t('More options','Weitere Optionen'),'btn btn-sm btn-ghost-secondary');
            more.prepend(icon('chevron-down'));
            more.setAttribute('aria-expanded','false');
            more.onclick = () => more.setAttribute('aria-expanded',fields.classList.toggle('sp-expanded'));
            const meta = element('div','sp-task-meta');
            for (const name of ['users_id_tech','is_private']) {
              const field = fields.querySelector('[name=' + name + ']')?.closest('.form-field');
              if (!field) continue;
              if (name === 'users_id_tech') field.prepend(icon('user'));
              meta.append(field);
            }
            const knowledgeLabel = fields.querySelector('.form-field:has([name=_task_to_kb]) > label.col-form-label');
            if (knowledgeLabel) knowledgeLabel.textContent = t('Add to knowledge base','Zur Wissensdatenbank hinzufügen');
            const dateLabel = fields.querySelector('.form-field:has([name=date]) > label .visually-hidden');
            if (dateLabel) dateLabel.textContent = t('Task date','Aufgabendatum');
            const schedule = fields.querySelector('.sp-plan');
            if (schedule) meta.append(schedule);
            if (editing) form.prepend(meta); else title.after(meta);
            fields.classList.add('sp-task-fields');
            fields.append(more);
            if (features.more_task) more.click();
            const template = fields.querySelector('[name=tasktemplates_id]')?.closest('.form-field');
            if (template) sharedTools(form.querySelector('.card-footer'),[template]);
            fields.addEventListener('invalid',() => { if (!fields.classList.contains('sp-expanded')) more.click(); },true);
          }
          const pending = form.querySelector('.card-footer .input-group-text [name=pending]')?.closest('.input-group-text');
          pending?.prepend(t('Set ticket to pending','Ticket auf Wartend setzen'));
        }
        const submit = form.querySelector('[name=add] span');
        if (submit) submit.textContent = task ? t('Add task','Aufgabe hinzufügen') : t('Add document','Dokument hinzufügen');
      }
      forms.querySelectorAll('.sp-task-form').forEach(form => scheduleShortcuts(form,now));
      history.querySelectorAll('.sp-task-form').forEach(form => scheduleShortcuts(form,now));
    }
    mount();
    const observer = new MutationObserver(mount);
    observer.observe(forms,{subtree:true,childList:true});
    history.querySelectorAll('.ITILTask .edit-content').forEach(slot => observer.observe(slot,{subtree:true,childList:true}));
  }

  // GLPI's close-edit-content destroys TinyMCE. Park edits instead on a mode switch.
  function singleEditor(left,history,forms) {
    const edits = new Set();
    function activate(current) {
      for (const item of edits) item.classList.toggle('sp-parked',item !== current);
      for (const block of forms.children) {
        if (block === current || !block.matches('.collapse.show,.collapsing')) continue;
        const hide = () => bootstrap.Collapse.getOrCreateInstance(block,{toggle:false}).hide();
        if (block.matches('.collapsing')) block.addEventListener('shown.bs.collapse',hide,{once:true});
        else hide();
      }
      if (current !== left) left.querySelector('#superpowers-dock .superpowers-dock-header .btn-close')?.click();
    }
    forms.addEventListener('show.bs.collapse',event => {
      if (event.target.parentElement === forms) activate(event.target);
    });
    // The inline dock gains its ID on each open, including restored drafts.
    const observer = new MutationObserver(records => {
      if (records.some(record => record.target.id === 'superpowers-dock')) activate(left);
    });
    observer.observe(left,{subtree:true,attributes:true,attributeFilter:['id']});
    history.addEventListener('click',event => {
      const action = event.target.closest('.edit-timeline-item,.close-edit-content');
      const item = action?.closest('.timeline-item');
      if (!item) return;
      if (action.matches('.close-edit-content')) {
        edits.delete(item);
        item.classList.remove('sp-parked','sp-task-editing');
        return;
      }
      activate(item);
      if (edits.has(item)) {
        event.preventDefault();
        event.stopPropagation();
        item.scrollIntoView({block:'start'});
      } else edits.add(item);
    },true);
  }

  function editor(card, data, storage) {
    const left = card.querySelector('#itil-timeline');
    const history = left.querySelector(':scope > .itil-timeline');
    const forms = card.querySelector('#new-itilobject-form');
    const actions = card.querySelector('#itil-footer .timeline-buttons');
    if (!forms || !actions || !history) return;
    singleEditor(left,history,forms);
    const features = data.features || {};
    simplifyForms(forms,history,features,data.timeZone);
    inlineMail(left);
    const grip = resize(card,'editor',false,Math.min(720, Math.round(innerHeight * .67)),240,1200,storage);
    left.append(grip, forms);
    const addAction = (target, label, glyph) => {
      const trigger = button(label, 'btn btn-sm btn-ghost-secondary sp-direct');
      trigger.prepend(icon(glyph));
      trigger.onclick = () => {
        left.querySelector('#superpowers-dock .btn-close')?.click();
        bootstrap.Collapse.getOrCreateInstance(target,{toggle:false}).toggle();
      };
      actions.append(trigger);
      return trigger;
    };
    const reply = forms.querySelector('#new-ITILFollowup-block');
    if (reply && !actions.querySelector('[data-compose-mode=internal_note]') && actions.querySelector('[data-bs-target="#new-ITILFollowup-block"]')) {
      // A separate native lazy form keeps files and draft content apart from public replies.
      const note = reply.cloneNode(true);
      const placeholder = note.querySelector('.new-itil-answer-form[data-answer-loaded=false]');
      if (placeholder) {
        note.id = 'new-sp-note-block';
        note.classList.remove('show');
        note.querySelectorAll('[data-bs-target="#new-ITILFollowup-block"]').forEach(el => {el.dataset.bsTarget = '#' + note.id;});
        note.querySelectorAll('[id]').forEach(el => {el.id += '-sp-note';});
        const heading = element('strong','sp-note-label',t('Internal note','Interne Notiz'));
        heading.prepend(icon('lock'));
        placeholder.before(heading);
        forms.append(note);
        addAction(note,heading.textContent,'lock');
        function secure() {
          const box = note.querySelector('input[type=checkbox][name=is_private]');
          const save = note.querySelector('[name=add]');
          if (!save) return false;
          if (!box || box.disabled) { save.disabled = true; return false; }
          if (!box.checked) { box.checked = true; box.dispatchEvent(new Event('change',{bubbles:true})); }
          box.closest('.form-field')?.classList.add('sp-locked');
          return box.checked;
        }
        new MutationObserver(secure).observe(placeholder,{childList:true,subtree:true});
        note.addEventListener('change',secure);
        note.addEventListener('submit',e => { if (!secure()) {e.preventDefault();e.stopImmediatePropagation();} },true);
        note.addEventListener('formdata',e => e.formData.set('is_private','1'),true);
      }
    }
    const buttons = actionBar(actions, data.layout.actions || {});
    if (buttons.get('reply')?.dataset.composeMode === 'email' && buttons.get('note') && !buttons.get('note').hidden && !buttons.get('reply').hidden) {
      left.classList.add('sp-mode-actions');
    }

    renderTimeline(card, history, data, features);
    const remove = card.querySelector('#right-actions [name=delete]');
    const menu = card.querySelector('#single-ma-action-menu');
    if (remove && menu) {
      const item = button(t('Delete ticket','Ticket löschen'),'dropdown-item text-danger');
      item.prepend(icon('trash'));
      item.onclick = async () => { if (await ask(t('Delete this ticket?', 'Dieses Ticket löschen?'),item.textContent)) remove.click(); };
      menu.append(item); remove.hidden = true;
    }
  }

  return {editor};
};
