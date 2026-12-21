(window.SuperpowersOverview ??= {}).search = function (dependencies) {
  'use strict';
  const {button, context, element, root, storagePrefix, t} = dependencies;

  // Die action der aktuellen GLPI-Ergebniskarte enthält die angewandten Kriterien
  // und Sortierung, auch nach AJAX und bei einer URL ohne Suchparameter.
  function copyFlags(native, params) {
    for (const key of ['is_deleted', 'as_map', 'browse', 'unpublished']) {
      const flag = native.querySelector('input[type="hidden"][name="' + key + '"]');
      if (flag) params.set(key, flag.value);
    }
  }

  function copyView(native, params) {
    const view = new URL(native.action).searchParams;
    for (const [key, value] of view) {
      if (key.startsWith('criteria[')) {
        // (bestehende Ansicht inklusive ODER) UND (Betreff ODER Beschreibung)
        params.append(key.replace(/^criteria/, 'criteria[0][criteria]'), value);
      } else if (/^(sort|order|metacriteria)\[/.test(key)) {
        params.append(key, value);
      }
    }
    copyFlags(native, params);
    params.set('criteria[0][link]', 'AND');
  }

  // Kriterien identifizieren die Ansicht unabhängig von Sortierung und Seite.
  function criteriaKey(params) {
    const criteria = new URLSearchParams();
    for (const [key, value] of params) {
      if (/^(meta)?criteria\[/.test(key)) criteria.append(key, value);
    }
    criteria.sort();
    return criteria.toString();
  }

  function originalView(native) {
    const saved = native.querySelector('input[name="savedsearches_id"]')?.value;
    if (Number(saved) > 0) return {saved};
    const params = new URL(native.action).searchParams;
    copyFlags(native, params);
    params.set('reset', 'reset');
    return {query: params.toString()};
  }

  // Auch bei Direktlinks und nach GLPI-Aktualisierungen ohne passenden Tab-Speicher
  // die tatsächlich angewandte Schnellabfrage aus dem Ergebnisformular lesen.
  function appliedSearch(params) {
    const group = 'criteria[1][criteria]';
    const filtered = params.has(group + '[0][field]');
    if (!filtered && (params.get('criteria[0][field]') !== '12' || params.get('criteria[0][value]') !== 'all')) return;
    const first = filtered ? group + '[0]' : 'criteria[1]';
    const second = filtered ? group + '[1]' : 'criteria[2]';
    const term = params.get(first + '[value]');
    const field = params.get(first + '[field]');
    const id = field === '2' && params.get(first + '[searchtype]') === 'equals';
    const text = field === '1' && params.get(first + '[searchtype]') === 'contains'
      && params.get(second + '[field]') === '21' && params.get(second + '[link]') === 'OR'
      && params.get(second + '[value]') === term;
    if (!term || (!id && !text)) return;
    // Only unwrap the exact quick search. Native rules must survive clearing a draft.
    if (filtered && ![...params.keys()].some(key => key.startsWith('criteria[0][criteria]['))) return;
    if (!filtered && (params.get('criteria[0][searchtype]') ?? 'equals') !== 'equals') return;
    if (text && params.get(second + '[searchtype]') !== 'contains') return;
    const allowed = new Set(['criteria[0][link]']);
    const rules = filtered ? [first] : ['criteria[0]', first];
    if (filtered) allowed.add('criteria[1][link]');
    if (text) rules.push(second);
    for (const rule of rules) {
      for (const key of ['link', 'field', 'searchtype', 'value']) allowed.add(rule + '[' + key + ']');
    }
    for (const key of params.keys()) {
      if (!key.startsWith('criteria[') || (filtered && key.startsWith('criteria[0][criteria]['))) continue;
      if (!allowed.delete(key)) return;
      if (key.endsWith('[link]') && key !== second + '[link]' && params.get(key) !== 'AND') return;
    }
    const base = new URLSearchParams({reset: 'reset'});
    for (const [key, value] of params) {
      if (filtered && key.startsWith('criteria[0][criteria][')) {
        base.append(key.replace('criteria[0][criteria]', 'criteria'), value);
      } else if (!key.startsWith('criteria[')) base.append(key, value);
    }
    if (!filtered) {
      base.set('criteria[0][link]', 'AND');
      base.set('criteria[0][field]', '12');
      base.set('criteria[0][searchtype]', 'equals');
      base.set('criteria[0][value]', 'all');
    }
    return {term, filtered, view: {query: base.toString()}};
  }

  function createTicketSearch(container) {
    const form = element('form', 'sp-query');
    form.role = 'search';
    const input = element('input', 'form-control form-control-sm');
    input.type = 'search';
    const storageKey = storagePrefix + 'search';
    const nativeForm = () => {
      const native = container.querySelector('.search-controls form.search-form-container[action]');
      if (!native) return;
      try {
        const url = new URL(native.action);
        if (url.origin === location.origin && url.pathname === location.pathname) return native;
      } catch { /* Leave an unrecognized form to GLPI. */ }
    };
    const canFilter = native => native && [...new URL(native.action).searchParams.keys()].some(key => key.startsWith('criteria[0]['));
    const field = element('div', 'sp-query-field');
    const clear = button('', 'sp-query-clear');
    clear.title = t('Clear search term', 'Suchbegriff zurücksetzen');
    clear.setAttribute('aria-label', clear.title);
    clear.append(element('i', 'ti ti-x'));
    field.append(input, clear);
    let state;
    const sync = () => {
      const native = nativeForm();
      filter.disabled = !canFilter(native);
      if (!native) {
        // A two-step AJAX replacement can briefly leave the result container empty.
        // Compare the next card with the last applied search, not with a draft.
        clear.hidden = !state && !input.value;
        return;
      }
      const params = new URL(native.action).searchParams;
      const key = criteriaKey(params);
      if (key && state?.key === key) return;
      if (state) input.value = '';
      state = null;
      try {
        const last = JSON.parse(sessionStorage.getItem(storageKey));
        if (key && last?.key === key && last.view && typeof last.term === 'string') state = last;
      } catch { /* Browser ohne Sitzungsspeicher */ }
      copyFlags(native, params);
      const applied = appliedSearch(params);
      if (!state && applied) state = {...applied, key};
      if (state) {
        input.value = state.term;
        form.dataset.active = (state.filtered ?? applied?.filtered) ? 'filter' : 'search';
      } else delete form.dataset.active;
      clear.hidden = !state && !input.value;
    };
    const reset = () => {
      input.value = '';
      if (!state) {
        clear.hidden = true;
        input.focus();
        return;
      }
      const {saved, query} = state.view;
      try { sessionStorage.removeItem(storageKey); } catch { /* optional */ }
      if (Number(saved) > 0) location.assign(root + '/front/savedsearch.php?action=load&id=' + Number(saved));
      else location.assign(root + '/front/ticket.php?' + query);
    };
    clear.addEventListener('click', reset);
    input.addEventListener('input', () => { clear.hidden = !state && !input.value; });
    input.addEventListener('search', () => {
      if (!input.value && state) reset();
    });
    input.placeholder = t('Ticket number or search term …', 'Ticketnummer oder Suchbegriff …');
    input.setAttribute('aria-label', t('Ticket number or search term', 'Ticketnummer oder Suchbegriff'));
    const submit = element('button', 'btn btn-sm btn-primary', t('Search', 'Suchen'));
    submit.title = t('Search all non-deleted tickets in active entities', 'Alle nicht gelöschten Tickets der aktiven Einheiten durchsuchen');
    const filter = element('button', 'btn btn-sm btn-outline-secondary', t('Filter', 'Filtern'));
    filter.type = 'submit';
    filter.title = t('Filter the current view across all pages', 'Nur die aktuelle Ansicht filtern, über alle Seiten');
    submit.type = 'submit';
    for (const [action, icon] of [[submit, 'search'], [filter, 'filter']]) {
      const label = action.textContent;
      action.setAttribute('aria-label', label);
      action.textContent = '';
      action.append(element('i', 'ti ti-' + icon), element('span', '', label));
    }
    form.append(field, submit, filter);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const term = input.value.trim();
      if (!term) return reset();
      const native = nativeForm();
      const url = new URL(root + '/front/ticket.php', location.origin);
      const params = url.searchParams;
      params.set('reset', 'reset');
      const grouped = event.submitter === filter;
      if (grouped) {
        if (!canFilter(native)) {
          input.setCustomValidity(t('Cannot read the current view. Reload the list and try again.', 'Die aktuelle Ansicht konnte nicht gelesen werden. Bitte lade die Liste neu.'));
          input.reportValidity();
          input.setCustomValidity('');
          return;
        }
        copyView(native, params);
        params.set('criteria[1][link]', 'AND');
      } else {
        params.set('is_deleted', '0');
        params.set('sort[0]', '19');
        params.set('order[0]', 'DESC');
        params.set('criteria[0][link]', 'AND');
        params.set('criteria[0][field]', '12');
        params.set('criteria[0][searchtype]', 'equals');
        params.set('criteria[0][value]', 'all');
      }
      const criteria = /^#?\d+$/.test(term)
        ? [[2, 'equals', term.replace('#', '')]]
        : [[1, 'contains', term], [21, 'contains', term]];
      criteria.forEach(([field, searchtype, value], i) => {
        const prefix = grouped ? 'criteria[1][criteria][' + i + ']' : 'criteria[' + (i + 1) + ']';
        const values = {link: i === 1 ? 'OR' : 'AND', field, searchtype, value};
        for (const [key, val] of Object.entries(values)) params.set(prefix + '[' + key + ']', val);
      });
      if (native) {
        const view = state?.view || originalView(native);
        try {
          sessionStorage.setItem(storageKey, JSON.stringify({key: criteriaKey(params), term, view, filtered: grouped}));
        } catch { /* Suche bleibt auch ohne Sitzungsspeicher möglich. */ }
      }
      location.assign(url);
    });
    return {form, sync, get activeTerm() { return state?.term; }};
  }

  function saveViewButton(controls, native, search) {
    if (!native || controls.querySelector('.sp-save-view') || !('scope' in context)) return;
    const url = new URL(native.action);
    if (url.origin !== location.origin || url.pathname !== location.pathname
      || ![...url.searchParams.keys()].some(k => k.startsWith('criteria['))) return;
    const star = button('', 'btn btn-sm btn-icon sp-save-view');
    const title = t('Save as private filter', 'Als eigenen Suchfilter speichern');
    star.title = title;
    star.setAttribute('aria-label', title);
    star.append(element('i', 'ti ti-star'));
    search.form.after(star);
    star.addEventListener('click', () => {
      const term = search.form.querySelector('input');
      if (term.value.trim() !== (search.activeTerm || '')) {
        term.setCustomValidity(t('Apply or clear your search first.', 'Bitte den Suchbegriff zuerst anwenden oder löschen.'));
        term.reportValidity();
        term.setCustomValidity('');
        term.focus();
        return;
      }
      const params = new URLSearchParams();
      for (const [key, value] of listUrl(native).searchParams) {
        if (/^(criteria|metacriteria|sort|order)\[/.test(key) || ['is_deleted', 'as_map', 'browse', 'unpublished'].includes(key)) {
          params.append(key, value);
        }
      }
      params.set('sp_scope', context.scope);
      params.set('sp_group', controls.querySelector('.sp-group-label')?.dataset.field || 'none');
      const dialog = element('dialog', 'sp-save-dialog');
      dialog.setAttribute('aria-label', title);
      const form = element('form', '');
      const input = element('input', 'form-control');
      input.required = true;
      input.maxLength = 255;
      input.placeholder = t('Filter name', 'Name des Suchfilters');
      input.setAttribute('aria-label', input.placeholder);
      input.autofocus = true;
      const actions = element('div', 'btn-list');
      const cancel = button(t('Cancel', 'Abbrechen'), 'btn');
      const save = element('button', 'btn btn-primary', t('Save', 'Speichern'));
      save.type = 'submit';
      const message = element('div', 'text-secondary');
      input.pattern = '.*\\S.*';
      message.setAttribute('role', 'status');
      actions.append(cancel, save);
      form.append(element('strong', '', title), input, message, actions);
      dialog.append(form);
      document.body.append(dialog);
      cancel.addEventListener('click', () => dialog.close());
      dialog.addEventListener('cancel', event => { if (cancel.disabled) event.preventDefault(); });
      dialog.addEventListener('close', () => dialog.remove(), {once:true});
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const name = input.value.trim();
        if (!name || save.disabled) return input.focus();
        input.disabled = save.disabled = cancel.disabled = true;
        save.textContent = t('Saving …', 'Speichere …');
        try {
          const response = await fetch(root + '/ajax/savedsearch.php', {
            signal:AbortSignal.timeout(15000),
            method:'POST', redirect:'error', headers:{'X-Requested-With':'XMLHttpRequest'},
            body:new URLSearchParams({name, type:'1', itemtype:'Ticket', is_private:'1', users_id:context.user,
              entities_id:context.activeEntity, is_recursive:'1', url:location.pathname + '?' + params}),
          });
          if (!response.ok || !(await response.json()).success) throw new Error('Save failed');
          save.textContent = t('Saved', 'Gespeichert');
          cancel.disabled = false;
          cancel.textContent = t('Close', 'Schließen');
          location.reload();
        } catch {
          save.hidden = true;
          cancel.textContent = t('Close', 'Schließen');
          cancel.disabled = false;
          message.textContent = t('Save not confirmed. Check your filters before retrying.',
            'Speichern nicht bestätigt. Bitte vor einem neuen Versuch die Suchfilter prüfen.');
        }
      });
      dialog.showModal();
    });
  }

  function listUrl(native) {
    const url = new URL(native.action);
    copyFlags(native, url.searchParams);
    url.searchParams.set('reset', 'reset');
    url.searchParams.delete('start');
    return url;
  }

  return {createTicketSearch, criteriaKey, saveViewButton, listUrl, appliedSearch, copyView};
};
