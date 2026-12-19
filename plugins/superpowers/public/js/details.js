// Ergänzt die native GLPI-Ticketansicht. Berechtigungen und Filter bleiben bei GLPI.
(() => {
  'use strict';

  const german = /^de(?:[-_]|$)/i.test(document.documentElement.lang);
  const t = (en, de) => german ? de : en;
  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function icon(name) {
    const node = element('i', 'ti ti-' + name);
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function button(label, classes) {
    const control = element('button', classes, label);
    control.type = 'button';
    return control;
  }

  const context = () => JSON.parse(document.querySelector('meta[name=sp-ticket-details]')?.content || 'null');
  const small = (label, glyph) => {
    const control = button('', 'btn btn-icon btn-sm btn-ghost-secondary');
    control.title = label;
    control.setAttribute('aria-label', label);
    control.append(icon(glyph));
    return control;
  };
  function overview(data) {
    const path = data.root + '/front/ticket.php';
    if (document.referrer) {
      const from = new URL(document.referrer);
      if (from.origin === location.origin && from.pathname === path) return path + from.search;
    }
    return path;
  }
  async function post(data, action, values) {
    const response = await fetch(data.root + '/plugins/superpowers/front/' + action + '.php', {
      method: 'POST', redirect: 'error', headers: {'X-Requested-With':'XMLHttpRequest'},
      body: new URLSearchParams({id:data.id, ...values}), signal:AbortSignal.timeout(20000),
    });
    if (response.status === 403) throw Error('denied');
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    return result;
  }
  function transfer(data, host) {
    if (!data.transfer) return;
    const label = t('Transfer ticket', 'Ticket transferieren');
    const badge = host.querySelector('.glpi-badge');
    const launch = button('', 'form-select sp-transfer');
    launch.append(element('span', '', badge?.textContent.trim() || data.transfer.source));
    launch.title = label;
    launch.setAttribute('aria-haspopup','dialog');
    launch.setAttribute('aria-expanded','false');
    if (badge) badge.replaceWith(launch); else host.append(launch);
    const info = (href, name) => {
      const link = element('a','btn btn-icon btn-ghost-secondary');
      link.href = href;
      link.target = '_blank'; link.rel = 'noopener';
      link.title = t('Entity details: ', 'Einheitendetails: ') + name;
      link.setAttribute('aria-label',link.title);
      link.append(icon('info-circle'));
      return link;
    };
    const current = badge?.querySelector('a[href]');

    launch.onclick = () => {
      const menu = element('div','sp-entity-choices dropdown-menu');
      menu.popover = 'auto';
      menu.setAttribute('role','dialog'); menu.setAttribute('aria-label',label);
      const search = element('input', 'form-control');
      search.type = 'search';
      search.placeholder = t('Find entity', 'Einheit finden');
      search.setAttribute('aria-label', search.placeholder);
      const tree = element('div','sp-target-tree');
      const empty = element('div','p-2 text-secondary',t('No matches','Keine Treffer'));
      const {targets,source} = data.transfer;
      const here = element('div','sp-destination');
      const selected = button(source + t(' (current)',' (aktuell)'), 'dropdown-item');
      selected.disabled = true;
      selected.title = source;
      selected.prepend(icon('check'));
      here.append(selected);
      if (current) here.append(info(current.href,source));
      tree.append(here);
      const parents = new Set(targets.map(row => Number(row.parent)));
      for (const row of targets) {
        const line = element('div','sp-destination');
        const option = button(row.label || row.name, 'dropdown-item');
        option.title = row.name;
        option.style.paddingInlineStart = (8 + 16 * Math.min(7, row.name.split(' > ').length - 1)) + 'px';
        option.prepend(icon(parents.has(row.id) ? 'building-community' : 'building'));
        option.onclick = () => { menu.hidePopover(); confirmMove(row); };
        line.append(option);
        if (!row.outside) line.append(info(data.root + '/front/entity.form.php?id=' + row.id, row.name));
        tree.append(line);
      }
      search.oninput = () => {
        const query = search.value.trim().toLowerCase();
        for (const line of tree.children) line.hidden = !line.firstChild.title.toLowerCase().includes(query);
        empty.hidden = !!tree.querySelector(':not([hidden]).sp-destination');
      };
      search.oninput();
      menu.append(search,tree,empty);
      document.body.append(menu);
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
    function confirmMove(row) {
      const {source, note, revision} = data.transfer;
      const modal = element('dialog', 'sp-transfer-dialog');
      const title = element('h3', '', label + ' #' + data.id);
      modal.setAttribute('aria-label', title.textContent);
      const reason = element('textarea', 'form-control');
      reason.placeholder = t('Internal note (optional)', 'Interne Notiz (optional)');
      reason.setAttribute('aria-label', reason.placeholder);
      reason.maxLength = 4000;
      reason.hidden = !note;
      const warning = element('div', 'alert alert-warning mb-0', t('You may lose access to this ticket with your current profile.', 'Mit deinem aktuellen Profil kannst du nach dem Transfer den Zugriff auf dieses Ticket verlieren.'));
      warning.hidden = true;
      const error = element('div', 'text-danger');
      error.setAttribute('role','alert');
      const cancel = button(t('Cancel','Abbrechen'), 'btn');
      const confirm = button(label, 'btn btn-primary');
      const footer = element('div','d-flex justify-content-end gap-2 flex-wrap');
      footer.append(cancel, confirm);
      const destination = element('strong','',t('To: ', 'Nach: ') + row.name);
      warning.hidden = !row.mayLoseAccess;
      modal.append(title, element('div','text-secondary', t('From: ','Von: ') + source), destination, reason, warning, error, footer);
      cancel.onclick = () => modal.close();
      modal.oncancel = e => { if (cancel.disabled) e.preventDefault(); };
      modal.onclose = () => { modal.remove(); launch.focus(); };
      document.body.append(modal);
      modal.showModal();
      cancel.focus();
      confirm.onclick = async () => {
        cancel.disabled = confirm.disabled = reason.readOnly = true;
        confirm.textContent = t('Transferring …','Transfer läuft …');
        try {
          const result = await post(data,'transfer',{action:'move',target:row.id,note:reason.value,revision});
          if (result.moved !== data.id) throw Error();
          location.replace(overview(data));
        } catch (e) {
          cancel.disabled = false;
          confirm.textContent = label;
          error.textContent = ({
            links:t('Check linked items, agreements and suppliers.','Bitte Verknüpfungen, Service-Levels und Lieferanten prüfen.'),
            category:t('A valid category is required.','Die Zieleinheit benötigt eine gültige Kategorie.'),
            denied:t('Check permissions and reload the ticket.','Bitte Rechte prüfen und das Ticket neu laden.'),
          })[e.message] || t('Transfer not confirmed. Check the ticket before trying again.', 'Transfer nicht bestätigt. Bitte vor einem neuen Versuch das Ticket prüfen.');
        }
      };
    }
  }

  function resize(host, key, vertical, initial, min, max, storage) {
    const rail = element('div', 'sp-resize sp-' + key);
    rail.tabIndex = 0;
    rail.setAttribute('role','separator');
    rail.setAttribute('aria-orientation',vertical ? 'vertical' : 'horizontal');
    rail.setAttribute('aria-label',vertical ? t('Sidebar width','Seitenleistenbreite') : t('Editor height','Editorhöhe'));
    let value, drag;
    const set = n => {
      value = Math.max(min, Math.min(max, n));
      rail.setAttribute('aria-valuenow',value);
      host.style.setProperty('--sp-' + key, value + 'px');
    };
    set(Number(storage.get(key)) || initial);
    const save = n => { set(n); storage.put(key, value); };
    const point = e => vertical ? e.clientX : e.clientY;
    const leftHeight = () => host.querySelector('#superpowers-dock:not(.d-none), #new-itilobject-form')?.offsetHeight || value;
    rail.onpointerdown = e => { drag = (vertical ? value : leftHeight()) + point(e); rail.setPointerCapture(e.pointerId); };
    rail.onpointermove = e => { if (drag) set(drag - point(e)); };
    rail.onlostpointercapture = () => { drag = null; save(value); };
    rail.ondblclick = () => save(initial);
    rail.onkeydown = e => {
      if (e.key === 'Home') save(initial);
      else if (['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'].includes(e.key)) save(value + (['ArrowLeft','ArrowUp'].includes(e.key) ? 16 : -16));
      else return;
      e.preventDefault();
    };
    return rail;
  }

  function arrange(card, data) {
    const sidebar = card.querySelector('.itil-right-side');
    const required = '[required],.required,.is-invalid,[aria-invalid=true],[aria-required=true],:invalid,.alert-danger,[role=alert]';
    const body = sidebar.querySelector('#item-main .accordion-body');
    if (!body) return;
    const more = button(t('More details','Weitere Angaben'), 'btn btn-sm btn-ghost-secondary sp-fields-toggle');
    const panel = body.parentElement;
    const show = expanded => {
      more.replaceChildren(t('More details','Weitere Angaben'), icon(expanded ? 'chevron-up' : 'chevron-down'));
      more.setAttribute('aria-expanded', expanded);
      panel.classList.toggle('sp-fields-compact', !expanded);
    };
    more.onclick = () => show(panel.classList.contains('sp-fields-compact'));
    more.style.order = 50;
    const fields = Object.keys(data.layout.fields);
    for (const field of body.querySelectorAll('.form-field')) {
      const control = field.querySelector('[name]');
      const name = control?.name || (field.querySelector('.glpi-badge') ? 'entity' : '');
      if (!fields.includes(name)) continue;
      let wrapper = field;
      while (wrapper.parentElement !== body) wrapper = wrapper.parentElement;
      const state = data.layout.fields[name];
      wrapper.style.order = fields.indexOf(name) + (state === 'more' ? 100 : 0);
      if (state === 'more') wrapper.classList.add('sp-secondary-field');
      if (state === 'hide') wrapper.classList.add('sp-optional-hidden');
      if (name === 'entity') transfer(data,field.lastElementChild);
    }
    if (body.querySelector('.sp-secondary-field')) { body.append(more); show(false); }
    if (!sidebar.querySelector('.sp-transfer') && data.layout.fields.entity !== 'hide') transfer(data,body);
    const groups = Object.keys(data.layout.groups);
    for (const key of groups) {
      const section = sidebar.querySelector('#' + key);
      if (!section) continue;
      const group = section.closest('.accordion-item');
      group.style.order = groups.indexOf(key);
      const state = data.layout.groups[key];
      if (state === 'hide') group.classList.add('sp-optional-hidden');
      const open = state === 'open' || !!section.querySelector(required);
      section.classList.toggle('show',open);
      const toggle = group.querySelector('.accordion-button');
      toggle.classList.toggle('collapsed', !open);
      toggle.setAttribute('aria-expanded',open);
    }
    sidebar.addEventListener('invalid', e => {
      show(true);
      const parent = e.target.closest('.accordion-collapse');
      if (parent) bootstrap.Collapse.getOrCreateInstance(parent,{toggle:false}).show();
    },true);
  }

  function titleEditor(header, data, schedule) {
    const subject = header.querySelector('.sp-subject');
    if (!subject || !data.name) return null;
    subject.setAttribute('role','button');
    subject.tabIndex = 0;
    subject.onkeydown = event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      subject.click();
    };
    const field = element('input','form-control form-control-sm sp-title-field');
    field.maxLength = 255;
    field.setAttribute('aria-label',t('Edit title','Titel bearbeiten'));
    field.hidden = true;
    subject.after(field);
    let value = data.name;
    subject.onclick = () => {
      subject.hidden = true;
      field.hidden = false;
      field.value = value;
      field.focus();
      field.select();
    };
    field.onkeydown = event => {
      if (!['Enter','Escape'].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape') field.value = value;
      field.blur();
      subject.focus();
    };
    field.onblur = () => {
      field.hidden = true;
      subject.hidden = false;
      const next = field.value.trim();
      if (!next || next === value) return;
      value = next;
      subject.title = subject.textContent = value;
      schedule();
    };
    return () => value;
  }

  function timelineLogs(card,history,data) {
    const filter = card.querySelector('#timeline-filter-logs');
    if (!filter) return;
    filter.checked = data.features?.logs === true;
    function format(log) {
      const clock = log.querySelector('span:has(> .ti-clock)');
      const time = clock?.dataset.bsOriginalTitle || clock?.title;
      const link = clock?.querySelector('a');
      if (link && time) link.textContent = time;
      log.classList.toggle('d-none',!filter.checked);
    }
    history.querySelectorAll(':scope > .Log').forEach(format);
    let request;
    card.addEventListener('sp-ticket-saved',async () => {
      request?.abort();
      const controller = request = new AbortController();
      const params = new URLSearchParams({_glpi_tab:'Ticket$main',_target:data.root+'/front/ticket.form.php',_itemtype:'Ticket',id:data.id});
      try {
        const response = await fetch(data.root+'/ajax/common.tabs.php?'+params,{cache:'no-store',redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])});
        if (!response.ok) throw Error();
        // Never mount the tab or execute its scripts. Only copy new log text, in GLPI order.
        const template = document.createElement('template');
        template.innerHTML = await response.text();
        if (controller.signal.aborted || !history.isConnected) return;
        const entries = [...template.content.querySelectorAll('#itil-timeline > .itil-timeline > .timeline-item[data-itemtype]')];
        if (!entries.length) throw Error();
        const known = new Map([...history.children].map(node=>[node.id || node.dataset.itemtype,node]));
        let before = null;
        for (const entry of entries.reverse()) {
          const existing = known.get(entry.id || entry.dataset.itemtype);
          if (existing) { before = existing; continue; }
          if (!entry.matches('.Log') || !/^Log_\d+$/.test(entry.id)) continue;
          format(entry);
          const body = entry.querySelector('.timeline-content .card-body');
          if (!body) continue;
          body.querySelectorAll('script,style,.tooltip-invisible,.timeline-item-buttons,.visually-hidden').forEach(node=>node.remove());
          const meta = body.querySelector('.timeline-header');
          const by = meta?.textContent;
          meta?.remove();
          const log = element('div','timeline-item Log text-muted');
          log.id = entry.id;
          log.dataset.itemtype = 'Log';
          log.dataset.itemsId = entry.dataset.itemsId;
          const content = element('div','timeline-content sp-log-update');
          content.append(icon('history'),element('span','',body.textContent.trim()),element('span','',by?.trim()));
          log.append(content);
          format(log);
          history.insertBefore(log,before);
          before = log;
        }
      } catch {
        if (!controller.signal.aborted && card.isConnected) document.querySelector('#navigationheader .sp-save-state').textContent = t('Saved. Reload for history.','Gespeichert. Für Verlauf neu laden.');
      }
    });
  }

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

  function saveDetails(card, data, status) {
    const form = card.querySelector('.itil-right-side form');
    const update = card.querySelector('#right-actions [name=update]');
    if (!form || !data.revision || !update || !window.jQuery) return;
    const keys = new Set([...Object.keys(data.layout.fields),'_actors']);
    const title = data.features?.title !== false && titleEditor(status.parentElement,data,() => run());
    const read = () => {
      const fields = Object.fromEntries([...new FormData(form)].filter(([k]) => keys.has(k)));
      if (title) fields.name = title();
      return fields;
    };
    let saved = read(), pending = false, timer, blocked = false;
    const launch = form.querySelector('.sp-transfer');
    const native = () => { update.hidden = false; update.classList.add('sp-extra-save'); };
    update.hidden = true;
    const run = async () => {
      if (pending || blocked || !card.isConnected) return;
      const current = read();
      const changes = Object.fromEntries(Object.entries(current).filter(([k,v]) => v !== saved[k]));
      if (!Object.keys(changes).length) return;
      pending = true;
      status.classList.remove('text-danger');
      status.textContent = t('Saving …','Wird gespeichert …');
      if (launch) launch.disabled = true;
      try {
        if (changes._actors) changes._actors = JSON.parse(changes._actors);
        const result = await post(data,'detail_update',{revision:data.revision,fields:JSON.stringify(changes)});
        if (!result.revision) throw Error();
        saved = current;
        data.revision = result.revision;
        for (const key of ['priority','status']) {
          const control = form.querySelector('select[name=' + key + ']');
          if (control && control.value === saved[key] && control.querySelector('option[value="' + result[key] + '"]')) {
            saved[key] = String(result[key]);
            jQuery(control).val(saved[key]).trigger('change.select2');
          }
        }

        if (launch) {
          data.transfer.revision = result.transferRevision;
          launch.disabled = !result.transferRevision;
        }
        card.querySelectorAll('.superpowers-status select').forEach(el => el.dispatchEvent(new Event('sp-refresh-status')));
        card.dispatchEvent(new Event('sp-ticket-saved'));
        status.textContent = t('Saved','Gespeichert');
      } catch (error) {
        blocked = true;
        status.classList.add('text-danger');
        status.textContent = error.message === 'conflict' ? t('Ticket changed. Reload before editing.','Ticket wurde geändert. Bitte neu laden.')
          : t('Save not confirmed. Check fields and permissions.','Speichern nicht bestätigt. Felder und Rechte prüfen.');
      } finally {
        pending = false;
        if (!blocked) run();
      }
    };
    const schedule = () => { clearTimeout(timer); timer = setTimeout(run,180); };
    jQuery(form).on('change.sp', '#item-main [name], #actors select[data-actor-type]', schedule);
    form.querySelector('#saveActorNotifySettings')?.addEventListener('click',schedule);
    const actors = form.querySelector('#_actors');
    if (actors) new MutationObserver(schedule).observe(actors,{attributes:true,attributeFilter:['value']});
    jQuery(form).on('change.sp', '#items :input,#service-levels :input,#linked_itilobjects :input',native);
    form.addEventListener('submit',e => { if (update.hidden && (!e.submitter || e.submitter === update)) { e.preventDefault(); schedule(); } });
    window.addEventListener('beforeunload', e => {
      if (card.isConnected && (pending || blocked || Object.entries(read()).some(([k,v])=>v !== saved[k]))) { e.preventDefault(); e.returnValue = true; }
    });
  }
  function queueGroup(row, group) {
    switch (group) {
      case 'none': return '';
      case 'state': return row.status;
      case 'priority': return row.priorityLabel;
      default: return row[group]?.slice(0,10) || '–';
    }
  }

  // Project only the supplied GLPI page. Recent visits stay outside search and sorting.
  function queuePage(rows, visibleRecent, {search, filter, group, sort, reverse}) {
    const query = search.trim().toLowerCase();
    const shown = new Set(visibleRecent.map(row => row.id));
    const matched = rows.filter(row => (filter === 'all' || filter === 's'+row.state
      || (filter === 'mine' && row.mine) || (filter === 'free' && row.free)
      || (filter === 'high' && row.high)) && ('#'+row.id+' '+row.title).toLowerCase().includes(query));
    const items = matched.filter(row => !shown.has(row.id));
    const descending = ['priority','updated','created','id'].includes(sort) !== reverse;
    if (sort !== 'none') {
      items.sort((a,b) => (descending ? -1 : 1) * String(a[sort]).localeCompare(String(b[sort]),undefined,{numeric:true}));
    }

    const groups = new Map();
    for (const row of items) {
      const name = queueGroup(row, group);
      if (!groups.has(name)) groups.set(name,[]);
      groups.get(name).push(row);
    }
    return {groups, descending, count:items.length, hasMatches:matched.length > 0};
  }

  function queueView(nav, list, result, data, storage) {
    let {page: rows, recent} = result;
    let groupHeading = window.SuperpowersView?.heading(data, result);
    const tools = element('div','sp-queue-tools');
    const search = element('input','form-control form-control-sm');
    search.type = 'search';
    search.placeholder = t('Find ticket','Ticket finden');
    search.setAttribute('aria-label',search.placeholder);
    const controls = element('div','sp-queue-controls d-flex gap-1');
    const features = data.features || {};
    if (features.queue_search !== false) tools.append(search);
    if (features.queue_tools !== false) tools.append(controls);
    tools.hidden = !tools.childElementCount;
    list.before(tools);
    const status = t('Status','Status'), priority = t('Priority','Priorität');
    const fields = {state:status,priority,updated:t('Last update','Änderungsdatum'),created:t('Created','Erstellungsdatum')};
    function choice(key, label, glyph, options) {
      const trigger = button(label,'sp-queue-choice');
      trigger.prepend(icon(glyph));
      const panel = element('div','sp-work-menu card sp-glass-tile');
      panel.onkeydown = event => { if (event.key === 'Escape') event.stopPropagation(); };
      panel.popover = 'auto';
      panel.setAttribute('role','group');
      panel.setAttribute('aria-label',label);
      trigger.popoverTargetElement = panel;
      const wrap = element('div','sp-queue-control');
      wrap.append(trigger,panel);
      controls.append(wrap);
      const fallback = Object.keys(options)[0];
      const stored = features.queue_tools !== false && storage.get('work.' + key);
      const model = {label, options, value: Object.hasOwn(options,stored) ? stored : fallback, trigger, fallback};
      model.set = value => {
        model.value = value;
        storage.put('work.' + key,value);
        if (key === 'sort' && value === fallback) {
          reverse = false;
          storage.put('work.reverse','0');
        }
        panel.hidePopover();
        trigger.focus();
        render();
      };
      panel.addEventListener('beforetoggle',event => {
        if (event.newState !== 'open') return;
        const box = tools.getBoundingClientRect();
        panel.style.left = box.left + 'px';
        panel.style.top = trigger.getBoundingClientRect().bottom + 4 + 'px';
        panel.style.width = box.width + 'px';
        panel.replaceChildren();
        for (const [value,name] of Object.entries(options)) {
          const item = button(name,'dropdown-item');
          item.setAttribute('aria-pressed',value === model.value);
          item.prepend(icon(value === model.value ? 'check' : value === fallback ? 'restore' : glyph));
          item.onclick = () => model.set(value);
          panel.append(item);
        }
      });
      return model;
    }
    const filters = {all:t('All tickets','Alle Tickets'),mine:t('Assigned to me','Mir zugewiesen'),free:t('Unassigned','Nicht zugeteilt'),high:t('High priority or higher','Hohe Priorität oder höher')};
    for (const row of rows) filters['s'+row.state] = row.status;
    const filter = choice('filter',t('Filter','Filter'),'filter',filters);
    const group = choice('group',t('Group','Gruppieren'),'layout-list',{none:t('No grouping','Ohne Gruppierung'),...fields});
    const sort = choice('sort',t('Sort','Sortieren'),'arrows-sort',{none:t('Overview order','Wie Übersicht'),...fields,title:t('Subject','Anliegen'),id:t('Ticket number','Ticketnummer')});
    const direction = small(t('Reverse order','Reihenfolge umkehren'),'arrows-sort');
    let reverse = storage.get('work.reverse') === '1';
    direction.onclick = () => { reverse = !reverse; storage.put('work.reverse',reverse ? '1':'0'); render(); };
    controls.append(direction);
    const expanded = {page:storage.get('work.page') !== '0',recent:storage.get('work.recent') === '1'};
    function section(key,label,size) {
      const block = element('details','sp-list-part');
      block.open = expanded[key];
      block.ontoggle = () => {
        if (!block.isConnected || expanded[key] === block.open) return;
        expanded[key] = block.open;
        storage.put('work.'+key,block.open ? '1':'0');
        if (key === 'recent') {
          render();
          list.querySelector('summary').focus({preventScroll:true});
        }
      };
      block.append(element('summary','',label+' · '+size));
      list.append(block);
      return block;
    }
    function addRow(parent,row) {
      const link = element('a','');
      link.href = data.root + '/front/ticket.form.php?id=' + row.id;
      const mark = icon(({5:'circle',6:'circle-check-filled',10:'help-circle'})[row.state] || 'circle-filled');
      mark.dataset.state = row.state; mark.title = row.status;
      link.append(mark,element('small','','#' + row.id),element('span','',row.title));
      link.title = row.status + ' · ' + row.title;
      link.setAttribute('aria-label','#' + row.id + ', ' + row.status + ', ' + row.title);
      if (row.id === data.id) { link.setAttribute('aria-current','page'); link.removeAttribute('href'); }
      parent.append(link);
    }
    function render() {
      const visibleRecent = features.recent !== false && expanded.recent ? recent : [];
      const {groups, descending, count, hasMatches} = queuePage(rows, visibleRecent, {
        search:search.value, filter:filter.value, group:group.value, sort:sort.value, reverse,
      });
      direction.replaceChildren(icon(descending ? 'sort-descending':'sort-ascending'));
      direction.hidden = sort.value === 'none';

      for (const control of [filter,group,sort]) {
        const active = control.value !== control.fallback;
        control.trigger.classList.toggle('active',active);
        const wrap = control.trigger.parentElement;
        wrap.querySelector('.sp-clear-choice')?.remove();
        const caption = active ? control.options[control.value] : control.label;
        control.trigger.lastChild.textContent = caption;
        control.trigger.title = active ? control.label+': '+caption : caption;
        control.trigger.setAttribute('aria-label',control.trigger.title);
        if (!active) continue;
        const label = control.label+': '+control.options[control.value];
        const chip = button('','sp-clear-choice');
        chip.setAttribute('aria-label',t('Clear ','Zurücksetzen: ')+label);
        chip.append(icon('x'));
        chip.onclick = () => control.set(control.fallback);
        wrap.append(chip);
      }

      list.replaceChildren();
      if (features.recent !== false) {
        const last = section('recent',t('Recently opened','Zuletzt geöffnet'),recent.length);
        recent.forEach(row => addRow(last,row));
      }
      const page = section('page',groupHeading || t('Search results','Suchergebnis'),count);
      for (const [name,entries] of groups) {
        let parent = page;
        if (name) {
          parent = element('details',''); parent.open = true;
          const caption = /^\d{4}-/.test(name) ? new Date(name+'T12:00:00').toLocaleDateString(document.documentElement.lang.replace('_','-')) : name;
          parent.append(element('summary','',caption+' · '+entries.length)); page.append(parent);
        }
        entries.forEach(row => addRow(parent,row));
      }
      if (!count) page.append(element('p','p-2',hasMatches ? t('All matches are listed above.','Alle Treffer stehen oben.') : t('No matches','Keine Treffer')));
    }
    search.oninput = render;
    nav.closest('.sp-work').addEventListener('sp-ticket-saved',async () => {
      const refreshed = await loadQueue(data).catch(() => null);
      if (!refreshed) return;
      groupHeading = window.SuperpowersView?.heading(data, refreshed);
      rows = refreshed.page;
      recent = refreshed.recent;
      for (const row of rows) filters['s'+row.state] = row.status;
      render();
    });
    render();
  }

  async function loadQueue(data) {
    const res = await fetch(data.root + '/plugins/superpowers/ajax/worklist.php?recent=1&id=' + data.id,
      {cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
    if (!res.ok) throw Error();
    return res.json();
  }

  function worklist(card, header, data, storage) {
    const toggle = small(t('Worklist','Arbeitsliste'),'layout-sidebar-left');
    toggle.classList.add('sp-queue-toggle');
    const nav = element('nav','card sp-glass-tile sp-queue');
    nav.setAttribute('aria-label',toggle.title);
    const list = element('div','sp-queue-rows');
    nav.append(list);
    card.prepend(nav);
    header.prepend(toggle);
    toggle.append(t('Worklist','Arbeitsliste'));
    toggle.classList.remove('btn-icon');
    toggle.firstChild.className = 'ti ti-list-details me-1';
    let loaded = false;
    async function show(open) {
      toggle.setAttribute('aria-expanded',open);
      nav.hidden = !open;
      header.classList.toggle('sp-queue-open',open);
      if (!open || loaded) return;
      loaded = true;
      list.textContent = t('Loading…','Laden …');
      try {
        const rows = await loadQueue(data);
        list.replaceChildren();
        queueView(nav,list,rows,data,storage);
        const active = list.querySelector('.sp-list-part:last-child[open] [aria-current]');
        if (active && active.offsetTop > list.clientHeight - active.offsetHeight) list.scrollTop = active.offsetTop - list.clientHeight / 3;
      } catch {
        loaded = false;
        list.textContent = t('Open a ticket from the ticket list first.','Öffne zuerst ein Ticket aus der Übersicht.');
      }
    }
    toggle.onclick = () => {
      storage.put('queue', nav.hidden ? 1 : 0);
      show(nav.hidden);
      toggle.focus();
    };
    show(innerWidth >= 1200 && storage.get('queue') === '1');
  }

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
          template.content.querySelectorAll('br,p,li,div,h1,h2,h3,tr').forEach(node => node.after(String.fromCharCode(10)));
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
      const mode = modes[key] || 'menu';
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

  function styleDropdowns(sidebar) {
    if (!window.jQuery?.fn.select2) return;
    jQuery(sidebar).on('select2:open', '#item-main select', function () {
      const panel = jQuery(this).data('select2')?.$dropdown?.[0];
      if (!panel) return;
      panel.classList.add('sp-field-menu');
      if (this.name === 'status') panel.classList.add('sp-status-menu');
      const type = {itilcategories_id:'itilcategory',locations_id:'location',requesttypes_id:'requesttype'}[this.name];
      if (!type) return;
      const field = this.closest('.form-field');
      const add = field.querySelector('button[data-bs-toggle=modal]');
      const details = field.querySelector('a.dropdown_tooltip');
      if (add && !panel.querySelector('.sp-add-category')) {
        const create = button(add.title || t('Add','Hinzufügen'),'dropdown-item sp-add-category');
        create.prepend(icon('plus'));
        create.onclick = () => { jQuery(this).select2('close'); add.click(); };
        panel.append(create);
      }
      const map = field.querySelector('[role=button]:has(.ti-map)');
      if (map && !panel.querySelector('.sp-map')) {
        const open = button(map.getAttribute('aria-label'),'dropdown-item sp-map');
        open.prepend(icon('map'));
        open.onclick = () => { jQuery(this).select2('close'); map.click(); };
        panel.append(open);
      }
      if (!details) return;
      const url = new URL(details.href,location.href);
      if (url.origin !== location.origin || ![type+'.php',type+'.form.php'].includes(url.pathname.split('/').pop())) return;
      url.pathname = url.pathname.replace('/'+type+'.php','/'+type+'.form.php');
      const list = panel.querySelector('.select2-results');
      const decorate = () => {
        for (const row of list.querySelectorAll('li[role=option]:not(:has(.sp-category-info))')) {
          const id = row.id.split('-').pop();
          if (!/^[1-9][0-9]*$/.test(id)) continue;
          url.searchParams.set('id',id);
          const link = element('a','sp-category-info');
          link.href = url.href; link.target = '_blank'; link.rel = 'noopener';
          link.title = t('Details: ','Details: ') + row.textContent.trim();
          link.setAttribute('aria-label',link.title);
          link.append(icon('info-circle'));
          for (const event of ['mousedown','mouseup','click']) link.addEventListener(event,e => e.stopPropagation());
          row.append(link);
        }
      };
      const observer = new MutationObserver(decorate);
      observer.observe(list,{childList:true,subtree:true}); decorate();
      jQuery(this).one('select2:close',() => observer.disconnect());
    });
  }

  function ask(message, action, tone = 'danger') {
    const dialog = element('dialog','sp-question sp-glass-tile');
    const cancel = button(t('Cancel','Abbrechen'),'btn');
    const accept = button(action,'btn btn-'+tone);
    const footer = element('div','d-flex justify-content-end gap-2');
    footer.append(cancel,accept);
    dialog.setAttribute('aria-label',message);
    dialog.append(element('p','',message),footer);
    document.body.append(dialog);
    return new Promise(resolve => {
      dialog.onkeydown = event => { if (event.key === 'Escape') event.stopPropagation(); };
      cancel.onclick = () => dialog.close();
      accept.onclick = () => dialog.close('yes');
      dialog.onclose = () => { dialog.remove(); resolve(dialog.returnValue === 'yes'); };
      dialog.showModal();
      cancel.focus();
    });
  }

  function protectDrafts(card,header) {
    const discard = t('Discard draft','Entwurf verwerfen');
    card.addEventListener('click',async event => {
      const target = event.target.closest('[data-discard]');
      const delivery = target?.closest('[data-superpowers-delivery]');
      if (!delivery?.superpowersDirty?.()) return;
      event.preventDefault();
      event.stopPropagation();
      if (await ask(t('Discard unsaved changes in the email and note editors?', 'Ungespeicherte Eingaben in E-Mail und Notiz verwerfen?'),discard) && target.isConnected) {
        delivery.dispatchEvent(new CustomEvent('superpowers:discard',{bubbles:true}));
      }
    },true);
    async function leave(event) {
      const link = event.target.closest('.sp-queue-rows a[href],a.sp-back,a:has(.ti-arrow-left)');
      if (!link || link.target || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const delivery = card.querySelector('[data-superpowers-delivery]');
      if (!delivery?.superpowersDirty?.()) return;
      event.preventDefault();
      if (await ask(t('Switch tickets and discard unsaved drafts?', 'Ticket verlassen und ungespeicherte Entwürfe verwerfen?'),discard) && link.isConnected) {
        delivery.dispatchEvent(new CustomEvent('superpowers:discard',{bubbles:true}));
        location.assign(link.href);
      }
    }
    card.addEventListener('click',leave);
    header.addEventListener('click',event => { if (card.isConnected) leave(event); });
  }

  // GLPI formats the absolute tooltip (or the inline date) for the current session.
  function compactDates(header) {
    for (const clock of header.querySelectorAll('.creator .badge > span > .ti-clock')) {
      const stamp = clock.parentElement;
      const link = stamp.querySelector('a');
      const full = (stamp.dataset.bsOriginalTitle || stamp.title || stamp.textContent).trim();
      if (!/\d{4}.*\d{2}:\d{2}/.test(full)) continue;
      const label = link ? t('Created','Erstellt') : t('Last update','Letzte Aktualisierung');
      const glyph = icon(link ? 'calendar-plus' : 'history');
      glyph.classList.add('me-1');
      const value = full.replace(/(\d{2}:\d{2}):\d{2}$/, '$1');
      if (link) link.textContent = value;
      stamp.replaceChildren(glyph,link || value);
      stamp.setAttribute('aria-label',label+': '+full);
      if (stamp.hasAttribute('data-bs-original-title')) stamp.dataset.bsOriginalTitle = label+': '+full;
      else stamp.title = label+': '+full;
      for (const node of [...stamp.parentElement.childNodes]) {
        if (node.nodeType === Node.TEXT_NODE) node.remove();
      }
    }
  }

  function plannedTime(range, format) {
    const [start,end] = range.split(/\s*⇒\s*/);
    function minutes(value) {
      const parts = value?.match(/^(\d+)[.\/-](\d+)[.\/-](\d+) (\d+):(\d+)(?::\d+)?$/);
      if (!parts) return NaN;
      const [,a,b,c,h,m] = parts;
      const [year,month,day] = a.length === 4 ? [a,b,c] : format === 2 ? [c,a,b] : [c,b,a];
      return Date.UTC(+year,month-1,+day,+h,+m)/60000;
    }
    const duration = minutes(end)-minutes(start);
    if (!(duration > 0)) return range;
    const pad = n => String(n).padStart(2,'0');
    return start.replace(/(\d{2}:\d{2}):\d{2}$/, '$1')+' +'+pad(Math.floor(duration/60))+':'+pad(duration%60);
  }

  function entryMetadata(item,content,header,features,dateFormat) {
    if (features.compact_dates !== false) compactDates(header);
    // Keep the original GLPI actions, including their permissions and handlers.
    for (const menu of features.direct_actions === false ? [] : header.querySelectorAll('.timeline-item-buttons .dropdown-menu')) {
      for (const link of menu.querySelectorAll('a.edit-timeline-item,a[href*="_promoted_task_id="],a[href*="_promoted_fup_id="]')) {
        const label = link.textContent.trim();
        link.title = label;
        link.setAttribute('aria-label',label);
        link.classList.remove('dropdown-item');
        link.classList.add('btn','btn-sm','btn-icon','btn-ghost-secondary','sp-entry-action');
        link.querySelector('span')?.classList.add('visually-hidden');
        const li = link.closest('li');
        menu.closest('.timeline-item-buttons').append(link);
        if (li && !li.children.length) li.remove();
      }
      if (!menu.querySelector('a,button,form,.dropdown-item')) menu.parentElement.hidden = true;
    }
    const view = content.querySelector('.read-only-content');
    if (!view) return;
    const badges = view.querySelector(':scope > .timeline-badges');
    if (badges) {
      const plan = badges.querySelector('.planification');
      if (features.short_plan !== false && plan && item.matches('.ITILTask')) {
        const range = plan.textContent.trim().replace(/\s+/g,' ');
        const short = plannedTime(range,dateFormat);
        if (short !== range) {
          plan.title = range;
          plan.replaceChildren(icon('calendar'),short);
          badges.querySelector('.actiontime')?.remove();
        }
      }
      if (item.matches('.ITILFollowup')) {
        badges.querySelectorAll('.badge:has(.ti-inbox)').forEach(source => source.remove());
      }
      if (badges.querySelector('.badge')) header.insertBefore(badges,header.querySelector(':scope > .timeline-item-buttons'));
      else badges.remove();
    }
    if (features.compact_mail === false) return;
    const mail = view.querySelector(':scope > .rich_text_container > .superpowers-followup');
    const envelope = mail?.querySelector(':scope > dl');
    if (!envelope || !mail.querySelector(':scope > .superpowers-followup-body')) return;
    const heading = mail.querySelector(':scope > p:first-child');
    if (heading?.textContent.trim() === 'GLPI Superpowers') heading.remove();
    for (const label of envelope.querySelectorAll(':scope > dt')) {
      const value = label.nextElementSibling;
      if (!value?.matches('dd')) continue;
      if (['CC','BCC'].includes(label.textContent.trim().toUpperCase()) && value.textContent.trim() === '—') {
        label.remove(); value.remove();
        continue;
      }
      const pair = element('div','sp-mail-pair');
      label.before(pair);
      pair.append(label,value);
    }
    envelope.classList.add('sp-mail-meta');

  }

  function taskAgenda(history,entries,expanded) {
    const tasks = [...entries].filter(item => item.matches('.ITILTask') && item.querySelector('.task-state-checkbox'));
    if (!tasks.length) return;
    const agenda = element('details','sp-agenda sp-glass-tile card accordion-item');
    agenda.open = expanded;
    history.closest('.sp-work').querySelector('#itil-data').prepend(agenda);
    function update() {
      const open = tasks.filter(task => !task.querySelector('.task-state-checkbox')?.checked && !task.classList.contains('d-none'));
      agenda.hidden = !open.length;
      const summary = element('summary','accordion-header');
      const heading = element('span','accordion-button');
      heading.classList.toggle('collapsed',!agenda.open);
      agenda.ontoggle = () => heading.classList.toggle('collapsed',!agenda.open);
      heading.append(icon('list-check'),element('span','item-title',t('Open tasks','Offene Aufgaben')),
        element('span','badge bg-secondary text-secondary-fg ms-2',String(open.length)));
      const arrow = element('span','accordion-button-toggle align-items-center justify-content-center');
      arrow.setAttribute('aria-hidden','true');
      arrow.append(icon('chevron-down'));
      heading.append(arrow);
      summary.append(heading);
      agenda.replaceChildren(summary);
      for (const task of open) {
        const name = task.querySelector('.text-content')?.textContent.trim() || t('Task','Aufgabe');
        const line = button(name.length > 86 ? name.slice(0,83)+'…' : name,'');
        const date = task.querySelector('.planification')?.textContent.trim().replace(/\s+/g,' ');
        const row = element('div','sp-agenda-line');
        row.append(line);
        const info = element('span','sp-task-info');
        line.append(info);
        for (const badge of task.querySelectorAll('.timeline-badges .badge:has(.ti-user,.ti-users)')) {
          const copy = badge.cloneNode(true);
          copy.querySelectorAll('script,.tooltip-invisible,.visually-hidden').forEach(n=>n.remove());
          const owner = element('span','',copy.textContent.trim());
          owner.prepend(icon(badge.querySelector('.ti-users') ? 'users':'user'));
          info.append(owner);
        }
        if (date) {
          const when = element('span','',date);
          when.title = task.querySelector('.planification').title || date;
          when.prepend(icon('calendar'));
          info.append(when);
        }
        const edit = task.querySelector('.edit-timeline-item:not([disabled],[aria-disabled=true])');
        line.title = edit ? t('Edit task','Aufgabe bearbeiten') : t('Show task','Aufgabe anzeigen');
        line.onclick = () => {
          task.scrollIntoView({block:'center'});
          if (!edit) task.querySelector('.task-state-checkbox')?.focus({preventScroll:true});
          else edit.click();
        };
        agenda.append(row);
      }
    }
    const observer = new MutationObserver(update);
    for (const task of tasks) {
      task.addEventListener('change',update);
      observer.observe(task,{attributes:true,attributeFilter:['class']});
    }
    update();
  }

  function simplifyForms(forms,history,features) {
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
    simplifyForms(forms,history,features);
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
    const entries = history.querySelectorAll(':scope > .timeline-item');
    for (const item of entries) {
      const content = item.querySelector('.timeline-content');
      const header = content?.querySelector('.timeline-header');
      if (!header) continue;
      const check = item.querySelector('.todo-list-state:has(.task-state-checkbox)');

      const kind = item.classList.contains('ITILTask') ? ['checkbox',t('Task','Aufgabe'),'task']
        : item.classList.contains('ITILSolution') ? ['check',t('Solution','Lösung'),'solution']
        : item.matches('.ITILReminder') ? ['bell',t('Reminder','Erinnerung'),'reminder']
        : item.matches('.ITILFollowup') && header.querySelector('.is-private') ? ['lock',t('Internal note','Interne Notiz'),'private']
        : item.classList.contains('ITILContent') ? ['inbox',t('Request','Anfrage'),'public']
        : content.querySelector('.superpowers-followup') ? ['mail',t('Email','E-Mail'),'public']
        : item.classList.contains('ITILFollowup') ? ['message',t('Reply','Antwort'),'public']
        : item.matches('.Document_Item,.Document') ? ['paperclip',t('Document','Dokument'),'file']
        : item.matches('.ITILValidation,.TicketValidation') ? ['clipboard-check',t('Approval','Genehmigung'),'validation']
        : item.matches('.Log') ? null : ['info-circle',item.dataset.itemtype || t('Event','Ereignis'),'event'];
      content.classList.add('sp-glass-tile');
      if (kind) {
        const tag = element('span','sp-kind sp-kind-' + kind[2]);
        tag.title = kind[1];
        tag.append(element('span','visually-hidden',kind[1]));
        tag.prepend(check || icon(kind[0])); header.prepend(tag);
        entryMetadata(item,content,header,features,data.dateFormat);
      }
    }
    if (features.agenda !== false) taskAgenda(history,entries,features.agenda_open !== false);

    timelineLogs(card,history,data);
    const remove = card.querySelector('#right-actions [name=delete]');
    const menu = card.querySelector('#single-ma-action-menu');
    if (remove && menu) {
      const item = button(t('Delete ticket','Ticket löschen'),'dropdown-item text-danger');
      item.prepend(icon('trash'));
      item.onclick = async () => { if (await ask(t('Delete this ticket?', 'Dieses Ticket löschen?'),item.textContent)) remove.click(); };
      menu.append(item); remove.hidden = true;
    }
  }

  function workspace(card,header) {
    const data = context();
    const sidebar = card.querySelector('.itil-right-side');
    if (!data || !sidebar || !card.querySelector('#itil-timeline') || card.classList.contains('sp-work')) return;
    const remember = data.features?.remember !== false;
    const prefix = 'ticketworkspace.' + data.root + '.' + data.user + '.details.';
    const storage = {
      get(key) { if (!remember) return null; try {return localStorage.getItem(prefix + key);} catch {return null;} },
      put(key,value) { if (!remember) return; try {localStorage.setItem(prefix + key,value);} catch { /* optional */ } },
    };
    card.classList.add('sp-work');
    card.classList.toggle('sp-highlight',data.features?.active_outline !== false);
    sidebar.querySelectorAll('#itil-data > .accordion-item').forEach(group => group.classList.add('card','sp-glass-tile'));
    const title = header.querySelector('h1');
    if (title && !title.querySelector('.sp-number')) {
      const text = [...title.childNodes].filter(n => n.nodeType === 3).map(n=>n.textContent).join('').trim();
      if (text) {
        const suffix = '(' + data.id + ')';
        const subject = element('span','sp-subject',text.endsWith(suffix) ? text.slice(0,-suffix.length).trim() : text);
        subject.title = subject.textContent;
        title.replaceChildren(element('span','sp-number','#' + data.id),subject);
      }
    }
    header.classList.add('sp-glass-tile');
    header.querySelectorAll('.sp-queue-toggle').forEach(el => el.remove());
    header.classList.remove('sp-queue-open');
    if (data.features?.worklist !== false) worklist(card,header,data,storage);
    protectDrafts(card,header);
    const link = header.querySelector('a:has(.ti-list-search)');
    if (link) { link.href = overview(data); link.title = t('Back to tickets','Zur Ticketübersicht'); link.replaceChildren(icon('arrow-left')); }
    header.querySelectorAll('.sp-focus,.sp-save-state').forEach(el=>el.remove());
    const status = element('span','sp-save-state'); status.setAttribute('role','status');
    const focus = small(t('Ticket details','Ticketdetails'),'layout-sidebar-right');
    focus.classList.add('sp-focus');
    focus.classList.remove('btn-icon');
    header.append(focus);
    header.append(status);
    arrange(card,data);
    styleDropdowns(sidebar);
    const collapse = hidden => {
      card.classList.toggle('sp-focus-mode',hidden);

      focus.setAttribute('aria-expanded', !hidden);
      focus.title = hidden ? t('Show sidebar','Seitenleiste einblenden') : t('Hide sidebar','Seitenleiste ausblenden');
      focus.setAttribute('aria-label',focus.title);
      focus.replaceChildren(icon('layout-sidebar-right'),t('Details','Details'));
    };
    collapse(storage.get('hidden') === '1');
    focus.onclick = () => {
      const hidden = !card.classList.contains('sp-focus-mode');
      collapse(hidden); focus.focus({preventScroll:true}); storage.put('hidden',hidden ? 1 : 0);
    };
    sidebar.before(resize(card,'side',true,360,280,620,storage));
    saveDetails(card,data,status);
    editor(card,data,storage);
    const fit = () => {
      if (!card.isConnected) { window.removeEventListener('resize',fit); observer.disconnect(); return; }
      if (card.offsetWidth) card.style.setProperty('--sp-space',Math.max(360,innerHeight-card.getBoundingClientRect().top-8)+'px');
    };
    const observer = new ResizeObserver(fit);
    observer.observe(header); window.addEventListener('resize',fit); requestAnimationFrame(fit);
  }
  // Keep GLPI's tab handlers, form targets and access checks on the original controls.
  function ticketOptions() {
    const header = document.querySelector('#navigationheader');
    const tabs = document.querySelector('.card-tabs > #tabspanel');
    const main = tabs?.querySelector('[data-bs-target^="#tab-Ticket_main-"]');
    const content = tabs?.parentElement.querySelector(':scope > .tab-content');
    if (typeof window.bootstrap?.Dropdown !== 'function' || typeof window.bootstrap?.Tab !== 'function'
      || !header || !main || !content || header.querySelector('.sp-options')) return;
    const available = link => !link.closest('[hidden], .nav-item.d-none, .nav-link.d-none, .disabled, [aria-disabled=true], [disabled]');
    const name = link => (link.getAttribute('aria-label') || link.textContent).trim().replace(/\s+/g, ' ');
    const links = () => [...tabs.querySelectorAll('a, button')].filter(available);
    const supported = link => {
      if (!name(link) || link.dataset.bsToggle !== 'tab') return false;
      if (link.dataset.showAllTabs === 'true') return true;
      const target = link.dataset.bsTarget;
      return target?.startsWith('#') && content.contains(document.getElementById(target.slice(1)));
    };
    const canCompact = () => {
      const items = links();
      return items.includes(main) && items.length > 1 && items.every(supported);
    };
    if (!canCompact()) return;
    const wrapper = element('div', 'dropdown sp-options');
    const toggle = small(t('Ticket options', 'Ticketoptionen'),'dots');
    toggle.dataset.bsToggle = 'dropdown';
    toggle.setAttribute('aria-expanded', 'false');
    const list = element('div', 'dropdown-menu dropdown-menu-end');
    wrapper.append(toggle, list);
    header.append(wrapper);
    const back = button(t('Back to ticket', 'Zum Ticket'), 'btn btn-sm btn-outline-secondary sp-back');
    back.prepend(icon('arrow-left'));
    back.addEventListener('click', () => main.click());
    wrapper.before(back);
    const current = () => main.classList.contains('active');
    const sync = () => {
      const compact = canCompact();
      // Keep native navigation (including GLPI's mobile selector) available.
      tabs.classList.toggle('sp-ticket-tabs', compact);
      wrapper.hidden = !compact;
      back.hidden = !compact || current();
      if (!current()) return;
      const card = document.querySelector('#itil-object-container');
      const heading = card?.querySelector('.ITILContent .read-only-content > .card-title.card-header');
      if (heading && !heading.childElementCount) {
        const title = heading.textContent.trim();
        heading.hidden = !!title && !!header.querySelector('h1')?.textContent.includes(title);
      }
      if (card) workspace(card,header);
    };
    tabs.addEventListener('shown.bs.tab', sync);
    const observer = new MutationObserver(sync);
    observer.observe(content, {childList: true, subtree: true});
    observer.observe(tabs, {childList: true, subtree: true, attributes: true,
      attributeFilter: ['class', 'hidden', 'disabled', 'aria-disabled', 'data-bs-target', 'data-bs-toggle']});
    toggle.addEventListener('show.bs.dropdown', () => {
      list.replaceChildren();
      const footerTop = document.querySelector('#itil-footer')?.getBoundingClientRect().top || innerHeight;
      const room = Math.min(innerHeight, footerTop) - toggle.getBoundingClientRect().bottom - 12;
      list.style.setProperty('--sp-room', Math.max(130, room) + 'px');
      for (const link of links().sort((a,b) => name(a).localeCompare(name(b)))) {
        if (link === main || link.classList.contains('active')) continue;
        const entry = button(name(link), 'dropdown-item');
        const glyph = link.querySelector('i.ti'); if (glyph) entry.prepend(glyph.cloneNode(true));
        entry.addEventListener('click', () => {
          if (tabs.contains(link) && available(link)) link.click();
        });
        list.append(entry);
      }
    });
    sync();
  }

  if (!context()) return;
  if (context().features?.knowledge !== false) knowledgePreview();
  // Keep the native tabs until both the tab panes and Bootstrap exist.
  if (document.readyState === 'loading' && !(document.querySelector('.card-tabs > .tab-content') && window.bootstrap?.Tab)) {
    document.addEventListener('DOMContentLoaded', ticketOptions, {once: true});
  } else ticketOptions();
})();
