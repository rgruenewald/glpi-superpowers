(window.SuperpowersOverview ??= {}).previews = function (dependencies) {
  'use strict';
  const {shortField, button, element, german, root, t, ticketDate} = dependencies;

  // A single, short-lived panel; never retain contact data across requests or result changes.
  let closePreview, pendingHover;
  function closeAll() {
    clearTimeout(pendingHover);
    closePreview?.();
  }
  function showPreview(anchor, info, pointerX) {
    closeAll();
    const controller = new AbortController();
    const options = {signal: controller.signal};
    const panel = element('aside', 'sp-ticket-peek card');
    panel.id = 'sp-ticket-preview';
    panel.setAttribute('aria-label', info.caption);
    anchor.setAttribute('aria-describedby', panel.id);
    const body = element('div', 'sp-ticket-peek-body');
    body.setAttribute('aria-live', 'polite');
    const caption = element('small', 'text-secondary', info.caption);
    const ticket = info.kind === 'ticket';
    if (ticket) {
      panel.classList.add('sp-ticket-summary');
      panel.append(caption);
    }
    panel.append(element('strong', '', info.name), body);
    document.body.append(panel);
    let timer;
    function close() {
      clearTimeout(timer);
      controller.abort();
      panel.remove();
      anchor.removeAttribute('aria-describedby');
      closePreview = null;
    }
    closePreview = close;
    const place = () => {
      const rect = (info.row || anchor).getBoundingClientRect();
      panel.style.left = Math.max(8, Math.min(pointerX ?? rect.left, innerWidth - panel.offsetWidth - 8)) + 'px';
      const above = rect.top - panel.offsetHeight - 5;
      const below = rect.bottom + 5;
      panel.style.top = Math.max(8, below + panel.offsetHeight < innerHeight - 8 ? below
        : above >= 8 ? above : innerHeight - panel.offsetHeight - 8) + 'px';
    };
    const keep = () => clearTimeout(timer);
    const leave = () => {
      keep();
      timer = setTimeout(() => {
        if (!panel.matches(':hover, :focus-within') && !(info.row || anchor).matches(':hover') && !anchor.matches(':focus-visible')) close();
      }, 220);
    };
    if (info.row) info.row.addEventListener('pointerleave', leave, options);
    for (const node of [anchor, panel]) {
      node.addEventListener('pointerenter', keep, options);
      node.addEventListener('pointerleave', leave, options);
      node.addEventListener('focusout', leave, options);
    }
    document.addEventListener('pointerdown', e => {
      if (!panel.contains(e.target) && !anchor.contains(e.target)) close();
    }, options);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (panel.contains(document.activeElement)) anchor.focus();
        closeAll();
      } else if (e.key === 'Tab' && panel.contains(document.activeElement)) {
        // The single preview link sits at the end of body, outside the row's tab order.
        anchor.focus();
        if (e.shiftKey) e.preventDefault();
      } else if (e.key === 'Tab' && !e.shiftKey && document.activeElement === anchor && panel.querySelector('a')) {
        e.preventDefault();
        panel.querySelector('a').focus();
      }
    }, options);
    window.addEventListener('resize', close, options);
    document.addEventListener('scroll', e => { if (!panel.contains(e.target)) close(); }, {...options, capture: true});
    function line(label, value) {
      if (!value) return;
      const entry = element('div', label ? 'sp-peek-detail' : '');
      if (label) entry.append(element('span', 'text-secondary', label + ': '));
      entry.append(String(value));
      body.append(entry);
    }
    function action(text, href) {
      const link = element('a', 'sp-ticket-peek-link', text);
      link.setAttribute('href', href);
      body.append(link);
    }
    if (info.kind === 'person' && !info.user) {
      place();
      return;
    }
    if (info.kind === 'date') {
      const date = ticketDate(info.name);
      if (!date) return place();
      const minutes = (date.getTime() - Date.now()) / 60000;
      const format = new Intl.RelativeTimeFormat(german ? 'de' : 'en', {numeric: 'auto'});
      if (Number.isFinite(minutes)) {
        const [scale, unit] = Math.abs(minutes) < 60 ? [1, 'minute'] : Math.abs(minutes) < 1440 ? [60, 'hour'] : [1440, 'day'];
        line('', format.format(Math.round(minutes / scale), unit));
      }
      place();
      return;
    }
    body.textContent = t('Loading …', 'Wird geladen …');
    place();
    const params = new URLSearchParams({kind: info.kind, id: info.id});
    if (info.user) {
      params.set('user', info.user);
      params.set('field', info.field);
    }
    fetch(root + '/plugins/superpowers/ajax/ticket_preview.php?' + params, {...options, cache: 'no-store', redirect: 'error'})
      .then(response => {
        if (!response.ok) throw new Error('Preview unavailable');
        return response.json();
      }).then(data => {
        if (controller.signal.aborted) return;
        body.replaceChildren();
        if (info.kind === 'ticket') {
          caption.textContent = [info.caption, data.type, data.status].filter(Boolean).join(' · ');
          line('', data.description);
          line(shortField('4'), info.requesters);
          line(shortField('5'), info.assignee);
          line(shortField('80'), info.entity);
          line(shortField('3'), data.priority);
          line(shortField('15'), data.created);
          line(shortField('19'), data.updated);
          action(t('Open ticket', 'Ticket öffnen'), info.href);
        } else if (info.kind === 'person') {
          if (data.reauth) line('', t('Sign in again in GLPI to view contact details.', 'Für Kontaktdaten bitte erneut in GLPI anmelden.'));
          if (data.allowed) {
            line(t('Email', 'E-Mail'), data.email);
            line(t('Phone', 'Telefon'), data.phone);
            line(t('Mobile', 'Mobil'), data.mobile);
          }
          if (data.allowed || data.reauth) action(t('Open profile in GLPI', 'Benutzerprofil in GLPI öffnen'), info.href);
          else line('', t('No access to contact details.', 'Kein Zugriff auf Kontaktdaten.'));
        } else {
          if (data.path !== info.name) line('', data.path);
          line(t('City', 'Ort'), data.town);
        }
        place();
      }).catch(() => {
        if (!controller.signal.aborted) {
          body.textContent = t('Preview unavailable.', 'Vorschau nicht verfügbar.');
          place();
        }
      });
  }

  function previewTarget(anchor, info) {
    let timer;
    let touch = false;
    const cancel = () => clearTimeout(timer);
    const show = x => {
      cancel();
      if (anchor.isConnected && !anchor.hasAttribute('aria-describedby')) showPreview(anchor, info, x);
    };
    if (!anchor.matches('a,button')) anchor.tabIndex = 0;
    anchor.classList.add('sp-ticket-peek-target');
    if (info.row) {
      // Moving inside one row must not restart the delay or mask a more specific card.
      const specific = node => node instanceof Element && node.closest('.sp-ticket-peek-target')
        && !anchor.contains(node);
      info.row.addEventListener('pointerover', e => {
        if (e.pointerType !== 'mouse') return;
        if (specific(e.target)) return cancel();
        if (!info.row.contains(e.relatedTarget) || specific(e.relatedTarget)) {
          cancel();
          timer = pendingHover = setTimeout(() => show(e.clientX), 350);
        }
      });
      info.row.addEventListener('pointerleave', cancel);
    } else {
      anchor.addEventListener('pointerenter', e => {
        if (e.pointerType === 'mouse') timer = pendingHover = setTimeout(show, 350);
      });
      anchor.addEventListener('pointerleave', cancel);
    }
    anchor.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; });
    anchor.addEventListener('focus', () => { if (!anchor.matches('a') || anchor.matches(':focus-visible')) show(); });
    anchor.addEventListener('click', e => {
      if (touch || anchor.matches('button')) {
        touch = false;
        e.preventDefault();
        e.stopPropagation();
        show();
      }
    });
  }

  function rowPreviews(row, link, get) {
    const id = new URL(link.href).searchParams.get('id');
    if (!id) return;
    // Native qTip would otherwise trigger a second request on hover.
    const disableTooltip = () => {
      if (link.hasAttribute('data-hasqtip')) window.jQuery?.(link).qtip?.('destroy', true);
    };
    disableTooltip();
    link.addEventListener('pointerenter', disableTooltip, {capture: true});
    link.addEventListener('focus', disableTooltip, {capture: true});
    const people = {'4': [], '5': []};
    for (const field of ['4', '5']) {
      const cell = row.querySelector('.sp-meta-' + field) || get(row, field);
      if (!cell) continue;
      if (!cell.querySelector('a, button, script')) {
        const name = [...cell.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').trim();
        if (name) {
          people[field].push(name);
          previewTarget(cell, {id, kind:'person', name, caption:shortField(field)});
        }
      }
      for (const icon of cell.querySelectorAll('a.dropdown_tooltip[href]')) {
        const url = new URL(icon.href);
        const user = url.searchParams.get('id');
        if (url.origin !== location.origin || url.pathname !== root + '/front/user.form.php' || !user) continue;
        const text = icon.previousSibling;
        const name = text?.nodeType === 3 && text.textContent.trim();
        const caption = shortField(field);
        const trigger = button(name || caption, 'sp-person');
        if (name) text.remove();
        if (name) people[field].push(name);
        icon.replaceWith(trigger);
        previewTarget(trigger, {id, kind:'person', name:name || caption, caption, field, user, href:icon.getAttribute('href')});
      }
    }
    const entity = (row.querySelector('.sp-meta-80') || get(row, '80'))?.querySelector('.glpi-badge');
    previewTarget(link, {id, row, kind:'ticket', caption:'Ticket #' + id, name:link.textContent.trim(),
      href:link.getAttribute('href'), requesters:people['4'].join(', '), assignee:people['5'].join(', '),
      entity:entity?.title || entity?.textContent.trim()});
    if (entity) {
      const name = entity.title || entity.textContent.trim();
      entity.removeAttribute('title');
      previewTarget(entity, {id, kind:'entity', caption:shortField('80'), name});
    }
    const date = get(row, '19')?.querySelector('span.text-nowrap');
    if (date) {
      const name = date.title || date.textContent.trim();
      date.removeAttribute('title');
      previewTarget(date, {id, kind:'date', caption:shortField('19'), name});
    }
    return link;
  }

  return {rowPreviews, close: closeAll};
};
