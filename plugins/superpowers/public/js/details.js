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
      status.remove();
      header.querySelector('.sp-queue-toggle')?.remove();
      header.classList.remove('sp-queue-open');
    });
    requestAnimationFrame(fit);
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
      if (mounted && !mounted.card.isConnected) {
        mounted.controller.abort();
        mounted = null;
      }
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