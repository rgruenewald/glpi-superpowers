(window.SuperpowersDetails ??= {}).timeline = function (dependencies) {
  'use strict';
  const {button, element, icon, t} = dependencies;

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
    const status = element('span','sp-log-status small');
    status.setAttribute('role','status');
    status.hidden = true;
    (card.querySelector('#itil-footer .timeline-buttons') || filter.parentElement).append(status);
    let pending = false;
    let request;
    card.addEventListener('sp-ticket-saved',() => {
      request?.abort();
      pending = true;
      status.hidden = true;
      refresh();
    });
    filter.addEventListener('change',refresh);
    async function refresh() {
      if (!filter.checked || !pending || !history.isConnected) return;
      pending = false;
      status.textContent = t("Loading …");
      status.hidden = false;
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
          const stamp = meta?.querySelector('.creator .badge > span:has(.ti-clock)');
          const time = stamp?.dataset.bsOriginalTitle || stamp?.title || stamp?.textContent.trim();
          const by = meta?.querySelector('[id^="user_"]')?.textContent.trim();
          meta?.remove();
          const log = element('div','timeline-item Log text-muted');
          log.id = entry.id;
          log.dataset.itemtype = 'Log';
          log.dataset.itemsId = entry.dataset.itemsId;
          const content = element('div','timeline-content sp-log-update');
          const header = element('div','timeline-header d-flex');
          const creator = element('div','creator d-flex');
          const badge = element('span','badge');
          const date = element('span','');
          const anchor = element('a','',time);
          anchor.href = '#' + log.id;
          date.append(icon('clock'),anchor);
          badge.append(date,element('span','',by));
          creator.append(badge);
          header.append(creator);
          content.append(header,element('span','',body.textContent.trim()));
          decorate(log,content,header,data,data.features || {});
          log.append(content);
          format(log);
          history.insertBefore(log,before);
          before = log;
        }
        status.hidden = true;
      } catch {
        if (controller.signal.aborted || !history.isConnected) return;
        pending = true;
        status.textContent = t("Saved. Reload for history.");
      } finally {
        if (request === controller) request = null;
      }
    }
  }

  // GLPI formats the absolute tooltip (or the inline date) for the current session.
  function compactDates(header,format) {
    for (const clock of header.querySelectorAll('.creator .badge > span > .ti-clock')) {
      const stamp = clock.parentElement;
      const link = stamp.querySelector('a');
      const full = (stamp.dataset.bsOriginalTitle || stamp.title || stamp.textContent).trim();
      if (!/\d{4}.*\d{2}:\d{2}/.test(full)) continue;
      const label = link ? t("Created") : t("Last update");
      let value = full.replace(/(\d{2}:\d{2}):\d{2}$/, '$1');
      if (link && (window.SuperpowersLocale || '').startsWith('de')) {
        value = value.replace(/^(\d+)[.\/-](\d+)[.\/-](\d+) /, (_,a,b,c) => {
          const [day,month,year] = a.length === 4 ? [c,b,a] : format === 2 ? [b,a,c] : [a,b,c];
          return day.padStart(2,'0')+'.'+month.padStart(2,'0')+'.'+year+' ';
        });
      }
      if (link) {
        link.textContent = value;
        stamp.replaceChildren(link);
      } else stamp.replaceChildren(icon('history'),value);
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

  // GLPI's nl2br renders one element per line. Avoid restyling thousands of
  // breaks whenever the reply dock changes the layout of the ticket.
  function compactRequest(view) {
    const body = view.querySelector(':scope > .rich_text_container');
    if (!body) return;
    for (const paragraph of body.querySelectorAll(':scope > p, :scope > .long_text > p')) {
      if (paragraph.childElementCount < 500 || paragraph.hasAttributes()) continue;
      const lines = [];
      for (const node of paragraph.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) lines.push(node.data.replace(/[\r\n]/g, ' '));
        else if (node.nodeName === 'BR' && !node.hasAttributes()) lines.push('\n');
        else break;
      }
      if (lines.length !== paragraph.childNodes.length || getComputedStyle(paragraph).whiteSpace !== 'normal') continue;
      paragraph.style.whiteSpace = 'pre-line';
      paragraph.textContent = lines.join('');
    }
  }

  function entryMetadata(item,content,header,features,dateFormat) {
    if (features.compact_dates !== false) compactDates(header,dateFormat);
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
    if (item.classList.contains('ITILContent')) compactRequest(view);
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
      heading.append(icon('list-check'),element('span','item-title',t("Open tasks")),
        element('span','badge bg-secondary text-secondary-fg ms-2',String(open.length)));
      const arrow = element('span','accordion-button-toggle align-items-center justify-content-center');
      arrow.setAttribute('aria-hidden','true');
      arrow.append(icon('chevron-down'));
      heading.append(arrow);
      summary.append(heading);
      agenda.replaceChildren(summary);
      for (const task of open) {
        const name = task.querySelector('.text-content')?.textContent.trim() || t("Task");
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
        line.title = edit ? t("Edit task") : t("Show task");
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

  function attribution(header,author) {
    const badge = header.querySelector('.creator > .badge');
    if (!badge || badge.querySelector('.sp-person')) return;
    const stamp = badge.querySelector(':scope > span:has(> a[href^="#"])');
    if (!stamp) return;
    stamp.classList.add('sp-created');
    stamp.querySelector('.ti-clock')?.remove();
    const person = element('span','sp-person');
    person.append(badge.querySelector('[id^="user_"] > .ti-user') || icon('user'));
    // Move native name links intact, including GLPI tooltips and anonymization.
    for (const node of [...badge.childNodes]) {
      if (node === stamp) continue;
      if (node.nodeType === Node.ELEMENT_NODE) person.append(node);
      else node.remove();
    }
    const name = (person.querySelector('[id^="user_"]') || person).textContent.trim();
    if (name && author?.value === name && author.source) {
      // Keep GLPI's own profile link and tooltip intact when the name is the address.
      person.title = author.source;
      person.setAttribute('aria-description',author.source);
    } else if (author?.value && author.value !== name && !(name && author.value === t("Unknown"))) {
      const address = element('bdi','sp-sender',author.value);
      if (author.source) {
        address.title = author.source;
        address.setAttribute('aria-label',author.source+': '+author.value);
      }
      if (name) person.append(' · ');
      person.append(address);
    } else if (!name) person.append(t("Unknown"));
    badge.append(person);
  }

  function decorate(item,content,header,data,features) {
    if (header.querySelector(':scope > .sp-kind')) return;
    const check = item.querySelector('.todo-list-state:has(.task-state-checkbox)');
    const meta = item.matches('.ITILFollowup') && item.querySelector(':scope > .sp-entry-author');
    const author = item.matches('.ITILContent') ? data.requestAuthor
      : meta && {value:meta.textContent,...meta.dataset};
    const kind = item.matches('.ITILTask') ? ['checkbox',t("Task"),'task']
      : item.matches('.ITILSolution') ? ['check',t("Solution"),'solution']
      : item.matches('.ITILReminder') ? ['bell',t("Reminder"),'reminder']
      : item.matches('.ITILFollowup') && header.querySelector('.is-private') ? ['lock',t("Internal note"),'private']
      : author?.direction === 'out' ? ['send',t("Outgoing email"),'public']
      : author?.direction === 'in' ? ['inbox',t("Incoming email"),'public']
      : item.matches('.ITILContent') ? ['inbox',t("Request"),'public']
      : item.matches('.ITILFollowup') ? ['message',t("Ticket reply"),'public']
      : item.matches('.Document_Item,.Document') ? ['paperclip',t("Document"),'file']
      : item.matches('.ITILValidation,.TicketValidation') ? ['clipboard-check',t("Approval"),'validation']
      : item.matches('.Log') ? ['history',t("System event"),'event']
      : ['info-circle',item.dataset.itemtype || t("Event"),'event'];
    content.classList.add('sp-glass-tile');
    const tag = element('span','sp-kind sp-kind-' + kind[2],kind[1]);
    tag.title = kind[1];
    tag.prepend(check || icon(kind[0]));
    header.prepend(tag);
    entryMetadata(item,content,header,features,data.dateFormat);
    attribution(header,author);
  }

  function renderTimeline(card, history, data, features) {
    const entries = history.querySelectorAll(':scope > .timeline-item');
    for (const item of entries) {
      const content = item.querySelector('.timeline-content');
      const header = content?.querySelector('.timeline-header');
      if (header) decorate(item,content,header,data,features);
    }
    if (features.agenda !== false) taskAgenda(history,entries,features.agenda_open !== false);

    timelineLogs(card,history,data);
  }

  return {renderTimeline};
};
