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

  // GLPI replaces the card without refreshing the original page metadata.
  const ticket = JSON.parse(document.querySelector('meta[name=sp-ticket-details]')?.content || 'null');
  if (!ticket) return;
  let mounted;
  // Only the first card belongs to the navigation. Subsequent cards are GLPI refreshes.
  let activityMounted = false;
  // Replacing a background card must not consume the opening before first focus.
  let markAttempted = false;
  let marking = false;
  const displayedEvent = ticket.activity?.event;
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
    const leftHeight = () => {
      const timeline = host.querySelector('#itil-timeline');
      if (!timeline?.clientHeight) return value;
      // Resize the writing area, not the combined height of variable form controls.
      return Math.min(value, timeline.clientHeight * (timeline.querySelector('#superpowers-dock:not(.d-none)') ? .74 : .80));
    };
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

  function protectDrafts(card,header,signal) {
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
    header.addEventListener('click', leave, {signal});
  }

  function workspace(card,header) {
    const data = ticket;
    const sidebar = card.querySelector('.itil-right-side');
    if (!data || !sidebar || !card.querySelector('#itil-timeline') || card.classList.contains('sp-work')) return;
    const controller = new AbortController();
    const {signal} = controller;
    mounted = {card, controller};
    const remember = data.features?.remember !== false;
    const prefix = 'ticketworkspace.' + data.root + '.' + data.user + '.details.';
    const storage = {
      get(key) { if (!remember) return null; try {return localStorage.getItem(prefix + key);} catch {return null;} },
      put(key,value) { if (!remember) return; try {localStorage.setItem(prefix + key,value);} catch { /* optional */ } },
    };
    mounted.setSize = value => {
      const size = ['compact','large'].includes(value) ? value : 'standard';
      card.dataset.readingSize = size;
      if (value !== null) storage.put('readingSize',size);
    };
    const preferred = storage.get('readingSize');
    card.dataset.readingSize = ['compact','large'].includes(preferred) ? preferred : 'standard';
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
    protectDrafts(card,header,signal);
    const link = header.querySelector('a:has(.ti-list-search)');
    if (link) { link.href = overview(data); link.title = t('Back to tickets','Zur Ticketübersicht'); link.replaceChildren(icon('arrow-left')); }
    header.querySelectorAll('.sp-focus,.sp-save-state').forEach(el=>el.remove());
    const status = element('span','sp-save-state'); status.setAttribute('role','status');
    const focus = small(t('Ticket details','Ticketdetails'),'layout-sidebar-right');
    focus.classList.add('sp-focus');
    focus.classList.remove('btn-icon');
    header.querySelector('.sp-readmark')?.remove();
    if (data.activity) {
      const initial = !activityMounted;
      activityMounted = true;
      const request = read => post(data,'readmark',{
        event:displayedEvent,user:data.user,read,cursor:data.activity.cursor ?? 'none',
      });
      const hint = answered => {
        sidebar.querySelector('.sp-task-reply')?.remove();
        if (answered) sidebar.querySelector('#itil-data')?.prepend(element('p','sp-task-reply alert alert-info mb-1',
          t('A customer replied since you scheduled a task. Check whether it is still needed.',
            'Seit der Aufgabenplanung kam eine Kundenantwort. Prüfen Sie, ob die Aufgabe noch nötig ist.')));
      };
      let revision = 0;
      const refreshHint = async () => {
        const current = ++revision;
        hint(false);
        try {
          const result = await request('status');
          if (!signal.aborted && current === revision) hint(result.answered);
        } catch { /* Do not keep a stale reminder after a task or permission change. */ }
      };
      if (initial) hint(data.activity.answered); else refreshHint();
      // Ticket status and actor changes can alter the reminder without touching a task.
      card.addEventListener('sp-ticket-saved', refreshHint, {signal});
      // GLPI toggles .done after a successful task update, not on the checkbox click.
      const tasks = new MutationObserver(records => {
        if (records.some(({target}) => target.matches('.ITILTask .read-only-content, .ITILTask .task-state-checkbox'))) refreshHint();
      });
      tasks.observe(card.querySelector('#itil-timeline'),{subtree:true,attributes:true,attributeFilter:['class','aria-label']});
      signal.addEventListener('abort', () => tasks.disconnect());
      const mark = small(t('Read status','Lesestatus'), 'mail');
      mark.classList.add('sp-readmark');
      mounted.updateMark = () => {
        mark.disabled = marking;
        const unread = data.activity.unread;
        mark.title = unread ? t('Mark as read','Als gelesen markieren') : t('Mark as unread','Als ungelesen markieren');
        mark.setAttribute('aria-label',mark.title);
        mark.classList.toggle('btn-ghost-secondary',!unread);
        mark.classList.toggle('btn-secondary',unread);
        mark.replaceChildren(icon(unread ? 'mail-filled' : 'mail-opened'));
        mark.classList.toggle('btn-icon',!unread);
        if (unread) mark.append(element('span','ms-1 d-none d-xl-inline',t('Unread','Ungelesen')));
        card.querySelectorAll('.ITILFollowup[data-items-id]').forEach(item => {
          item.classList.toggle('border-start',unread && item.dataset.itemsId === String(data.activity.event));
          item.classList.toggle('border-primary',unread && item.dataset.itemsId === String(data.activity.event));
        });
      };
      mounted.updateMark();
      const save = async automatic => {
        if (marking || signal.aborted) return;
        markAttempted = true;
        marking = true;
        mark.disabled = true;
        try {
          const result = await request(automatic ? 'auto' : data.activity.unread ? '1' : '0');
          if (result.event !== displayedEvent) {
            if (!automatic) window.alert(t('New activity. Reload the ticket before marking it read.', 'Neue Nachricht. Laden Sie das Ticket neu, bevor Sie es als gelesen markieren.'));
          } else {
            data.activity.unread = result.unread;
            data.activity.cursor = result.cursor;
          }
        } catch {
          if (!automatic) window.alert(t('Could not save read status.', 'Lesestatus konnte nicht gespeichert werden.'));
        } finally {
          marking = false;
          // Refresh the current card, not the one that started the request.
          mounted?.updateMark?.();
        }
      };
      mark.onclick = () => save(false);
      // Reloading after assignment (or restoring history) is not a new ticket opening.
      if (!markAttempted && data.activity.unread && window.top === window.self
          && performance.getEntriesByType('navigation')[0]?.type === 'navigate'
          && location.pathname === data.root + '/front/ticket.form.php'
          && new URLSearchParams(location.search).get('id') === String(data.id)) {
        const entry = card.querySelector(displayedEvent
          ? '#itil-timeline .ITILFollowup[data-items-id="' + displayedEvent + '"]'
          : '#itil-timeline .ITILContent[data-items-id="' + data.id + '"]');
        const message = entry?.querySelector('.read-only-content > .rich_text_container');
        if (message) {
          let stopped = false;
          let retry;
          const stop = () => {
            stopped = true;
            clearTimeout(retry);
            watch.disconnect();
            window.removeEventListener('focus', observe);
            document.removeEventListener('visibilitychange', observe);
          };
          const observe = () => {
            clearTimeout(retry);
            if (stopped) return;
            watch.disconnect();
            if (!document.hidden && document.hasFocus() && !document.prerendering) watch.observe(message);
          };
          // Edge contact already counts as intersecting. Observe the first positive area too.
          const watch = new IntersectionObserver(entries => {
            const entry = entries.at(-1);
            if (stopped || !entry.isIntersecting || !entry.intersectionRect.height || !entry.intersectionRect.width
                || signal.aborted || !message.isConnected || document.hidden || !document.hasFocus() || document.prerendering) return;
            // CSS transitions can reveal the text without changing its intersection.
            if (!message.checkVisibility) return;
            if (!message.checkVisibility({visibilityProperty:true, opacityProperty:true, contentVisibilityAuto:true})) {
              clearTimeout(retry);
              retry = setTimeout(observe, 250);
              return;
            }
            stop();
            save(true);
          }, {threshold:[0, Number.EPSILON]});
          mark.addEventListener('click',stop,{once:true});
          signal.addEventListener('abort',stop);
          window.addEventListener('focus',observe);
          document.addEventListener('visibilitychange',observe);
          observe();
        }
      }
      header.append(mark);
    }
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
    saveDetails(card,data,status,signal);
    editor(card,data,storage);
    const fit = () => {
      if (!card.isConnected) { window.removeEventListener('resize',fit); observer.disconnect(); return; }
      if (card.offsetWidth) card.style.setProperty('--sp-space',Math.max(360,innerHeight-card.getBoundingClientRect().top-8)+'px');
    };
    const observer = new ResizeObserver(fit);
    observer.observe(header);
    window.addEventListener('resize',fit,{signal});
    signal.addEventListener('abort', () => {
      observer.disconnect();
      focus.remove();
      header.querySelector('.sp-readmark')?.remove();
      status.remove();
      header.querySelector('.sp-queue-toggle')?.remove();
      header.classList.remove('sp-queue-open');
    });
    requestAnimationFrame(fit);
  }
  // Keep GLPI's tab handlers, form targets and access checks on the original controls.
  function quickGuide(toggle) {
    const topics = [
      [t('Find a ticket','Ticket finden'), t('Start a search in the overview. Quick filters narrow the results. The worklist only filters the current page.',
        'Starten Sie eine Suche in der Übersicht. Schnellfilter grenzen die Treffer ein. Die Arbeitsliste filtert nur die aktuelle Seite.')],
      [t('Email or internal note?','E-Mail oder interne Notiz?'), t('Check the recipients before sending an email. Use an internal note for the team. The two texts stay separate in this tab. Reloading can lose them.',
        'Prüfen Sie vor dem Senden die Empfänger. Für das Team nutzen Sie eine interne Notiz. Beide Texte bleiben in diesem Tab getrennt. Beim Neuladen können sie verloren gehen.')],
      [t('Hand over a ticket','Ticket weitergeben'), t('Check who is assigned in the ticket details. Changing the entity can change who can see the ticket.',
        'Prüfen Sie in den Ticketdetails, wer zuständig ist. Wenn Sie die Einheit ändern, kann sich ändern, wer das Ticket sieht.')],
      [t('Waiting or solved?','Wartend oder gelöst?'), t('Use Waiting if you need more information. Choose Solved only when the issue is resolved.',
        'Wählen Sie Wartend, wenn Ihnen noch Informationen fehlen. Wählen Sie Gelöst erst, wenn das Anliegen erledigt ist.')],
      [t('Follow up later','Später nachsehen'), t('Plan a task with a date and check who is responsible. Mark the task done when you finish.',
        'Planen Sie eine Aufgabe mit Datum und prüfen Sie die Zuständigkeit. Markieren Sie die Aufgabe anschließend als erledigt.')],
      [t('Email alerts','E-Mail-Hinweise'), t('If available, open Preferences → Ticket notifications. Choose which events you want to hear about for each entity.',
        'Falls verfügbar, öffnen Sie Einstellungen → Ticketbenachrichtigungen. Wählen Sie je Einheit, worüber Sie informiert werden möchten.')],
    ];
    const dialog = element('dialog','sp-question sp-glass-tile');
    dialog.setAttribute('aria-label',t('Getting started','Kurze Einführung'));
    const topic = element('select','form-select mb-3');
    topic.setAttribute('aria-label',t('Topic','Thema'));
    topics.forEach(([title], index) => topic.add(new Option((index + 1) + '. ' + title, index)));
    const body = element('p','');
    body.setAttribute('aria-live','polite');
    const actions = element('div','d-flex flex-wrap justify-content-end gap-2');
    const close = button(t('Close','Schließen'),'btn');
    const next = button('', 'btn btn-primary');
    function show() {
      body.textContent = topics[topic.selectedIndex][1];
      next.textContent = topic.selectedIndex === topics.length - 1 ? t('Done','Fertig') : t('Next','Weiter');
    }
    topic.onchange = show;
    next.onclick = () => {
      if (topic.selectedIndex === topics.length - 1) return dialog.close();
      topic.selectedIndex++;
      show();
    };
    close.onclick = () => dialog.close();
    dialog.onclose = () => { dialog.remove(); toggle.focus(); };
    dialog.onkeydown = event => { if (event.key === 'Escape') event.stopPropagation(); };
    actions.append(close,next);
    dialog.append(topic,body,actions);
    if (ticket.guide && URL.canParse(ticket.guide) && new URL(ticket.guide).protocol === 'https:') {
      const link = element('a','d-inline-block mt-2',t('Open handbook','Handbuch öffnen'));
      link.href = ticket.guide;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      dialog.append(link);
    }
    document.body.append(dialog);
    show();
    dialog.showModal();
  }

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
    // With only the main tab, keep its native navigation and still offer help.
    if (!available(main) || !supported(main) || !links().every(supported)) return;
    const wrapper = element('div', 'dropdown sp-options');
    const toggle = small(t('Ticket options', 'Ticketoptionen'),'layout-grid');
    toggle.classList.remove('btn-icon');
    toggle.append(element('span','d-none d-xl-inline',toggle.title));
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
      if (mounted && !mounted.card.isConnected) {
        mounted.controller.abort();
        mounted = null;
      }
      const card = current() && document.querySelector('#itil-object-container');
      if (card) workspace(card,header);
      const compact = (!current() || !!mounted) && canCompact();
      // Keep native navigation (including GLPI's mobile selector) available.
      tabs.classList.toggle('sp-ticket-tabs', compact);
      // On first load GLPI can insert the tabs before the actual ticket card.
      wrapper.hidden = !compact && !(current() && mounted && available(main) && supported(main));
      back.hidden = !compact || current();
      if (!current()) return;
      const heading = card?.querySelector('.ITILContent .read-only-content > .card-title.card-header');
      if (heading && !heading.childElementCount) {
        const title = heading.textContent.trim();
        heading.hidden = !!title && !!header.querySelector('h1')?.textContent.includes(title);
      }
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
      const groups = [
        [t('Overview','Überblick'), ['Ticket_4','Log_1','PluginSuperpowersLogTab_1']],
        [t('Workflow','Bearbeitung'), ['TicketValidation_1','Problem_Ticket_1','Change_Ticket_1']],
        [t('Related items','Verknüpfungen'), []],
        [t('Costs and contracts','Kosten und Verträge'), ['TicketCost_1','Ticket_Contract_1']],
      ].map(([label,ids]) => ({label,ids,items:[]}));
      for (const link of (canCompact() ? links() : []).sort((a,b) => name(a).localeCompare(name(b)))) {
        if (link === main || link.classList.contains('active')) continue;
        const entry = button(name(link), 'dropdown-item');
        const glyph = link.querySelector('i.ti'); if (glyph) entry.prepend(glyph.cloneNode(true));
        entry.addEventListener('click', () => {
          if (tabs.contains(link) && available(link)) link.click();
        });
        const group = link.dataset.showAllTabs === 'true' ? groups[0]
          : groups.find(g => g.ids.some(id => link.dataset.bsTarget.startsWith('#tab-' + id + '-')));
        (group || groups[2]).items.push(entry);
      }
      const heading = label => element('h6','dropdown-header',label);
      for (const {label,items} of groups) {
        if (items.length) list.append(heading(label),...items);
      }
      const shortcuts = element('div','sp-ticket-shortcuts');
      shortcuts.hidden = true;
      list.append(heading(t('View and help','Ansicht und Hilfe')),shortcuts);
      const guide = button(t('Getting started','Kurze Einführung'),'btn btn-ghost-secondary w-100 justify-content-start');
      guide.prepend(icon('help'));
      guide.onclick = () => quickGuide(toggle);
      list.append(guide);
      if (mounted?.card.isConnected && current()) {
        const style = element('label','d-block px-3 py-2',t('Ticket display','Ticketdarstellung'));
        const select = element('select','form-select mt-1');
        select.add(new Option(t('Compact','Kompakt'),'compact'));
        select.add(new Option('Standard','standard'));
        select.add(new Option(t('Large','Groß'),'large'));
        select.value = mounted.card.dataset.readingSize;
        select.onchange = () => mounted?.setSize(select.value);
        style.append(select);
        list.append(style);
      }
    });
    sync();
  }

  const modules = window.SuperpowersDetails;
  const ui = {t, element, icon, button, small};
  const {arrange, saveDetails, styleDropdowns} = modules.fields({...ui, overview, post});
  const {worklist} = modules.worklist(ui);
  const {renderTimeline} = modules.timeline(ui);
  const {knowledgePreview, inlineMail, sharedTools} = modules.compose({...ui, context: () => ticket});
  const {editor} = modules.editor({...ui, resize, ask, inlineMail, sharedTools, renderTimeline});

  if (ticket.features?.knowledge !== false) knowledgePreview();
  // Keep the native tabs until both the tab panes and Bootstrap exist.
  if (document.readyState === 'loading' && !(document.querySelector('.card-tabs > .tab-content') && window.bootstrap?.Tab)) {
    document.addEventListener('DOMContentLoaded', ticketOptions, {once: true});
  } else ticketOptions();
})();