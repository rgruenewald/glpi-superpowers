(() => {
  'use strict';

  const german = /^de(?:[-_]|$)/i.test(document.documentElement.lang);
  const t = (en, de) => german ? de : en;

  function element(tag, classes, text = '') {
    const node = document.createElement(tag);
    node.className = classes;
    node.textContent = text;
    return node;
  }

  function button(label, action, classes = 'btn btn-outline-secondary') {
    const node = element('button', classes, label);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  // Keep the text authoritative. Never rebuild a partial or ambiguous configuration.
  function parse(raw) {
    let data;
    try {
      data = JSON.parse(raw);
    } catch {
      throw new Error(t('Invalid JSON. Check quotes, commas and brackets.', 'Ungültiges JSON. Anführungszeichen, Kommas und Klammern prüfen.'));
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)
        || Object.keys(data).some(key => !['landing', 'groups'].includes(key))
        || ('groups' in data && !Array.isArray(data.groups))) {
      throw new Error(t('Use an object with optional landing and groups fields.', 'Ein Objekt mit den optionalen Feldern landing und groups verwenden.'));
    }
    // JSON.parse collapses duplicate keys and PHP rejects floating-point IDs (even 1.0).
    let keys = 0;
    for (const [token] of raw.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g)) {
      if (token.endsWith(':')) keys++;
      if (!token.startsWith('"') && /[.eE]/.test(token)) {
        throw new Error(t('Use integer IDs without decimals or exponents.', 'Ganze IDs ohne Nachkommastellen oder Exponenten verwenden.'));
      }
    }
    if ('landing' in data && (!Number.isSafeInteger(data.landing) || data.landing < 0)) {
      throw new Error(t('Set landing to 0 or a positive search ID.', 'Für landing 0 oder eine positive Such-ID angeben.'));
    }
    const seen = new Set();
    for (const [index, group] of (data.groups || []).entries()) {
      if (typeof group?.label !== 'string' || /[\uD800-\uDFFF]/u.test(group.label)
          || !Array.isArray(group.ids) || Object.keys(group).length !== 2) {
        throw new Error(t('Expected label (text) and ids (list) in group ', 'Erwartet: label (Text) und ids (Liste) in Gruppe ') + (index + 1));
      }
      for (const id of group.ids) {
        if (!Number.isSafeInteger(id) || id < 1) {
          throw new Error(t('Use positive integer IDs in group ', 'Positive ganzzahlige IDs verwenden in Gruppe ') + (index + 1));
        }
        if (seen.has(id)) throw new Error(t('Assign each search only once: #', 'Jede Suche nur einmal zuordnen: #') + id);
        seen.add(id);
      }
    }
    if (keys !== Object.keys(data).length + 2 * (data.groups?.length || 0)) {
      throw new Error(t('Remove duplicate JSON keys.', 'Doppelte JSON-Schlüssel entfernen.'));
    }
    return data;
  }

  function init() {
    const root = document.getElementById('sp-group-editor');
    const raw = document.getElementById('sp-searches');
    const advanced = document.getElementById('sp-advanced');
    if (!root || !raw || !advanced) return;
    const searches = JSON.parse(root.dataset.searches);
    const field = raw.form.querySelector('[data-standard-editor]');
    const config = field ? JSON.parse(field.dataset.standardEditor) : {groups:{}, defaults:{}, matches:{}};
    const separateLanding = Boolean(document.getElementById('sp-groups'));
    let presets, branches, hidden;
    function loadPresets() {
      presets = JSON.parse(field?.value || '{}');
      branches = presets._groups || {};
      delete presets._groups;
      hidden = new Set(presets._hidden || []);
      delete presets._hidden;
      for (const [key, row] of Object.entries(config.defaults)) presets[key] ??= {...row};
      for (const key of Object.keys(config.groups)) branches[key] ??= {enabled:true, ids:[]};
    }
    function storePresets() {
      if (!field) return;
      field.value = JSON.stringify({...presets, _groups:branches, _hidden:[...hidden]});
      field.disabled = false;
    }
    const name = id => searches[id] ? searches[id] + ' (#' + id + ')' : '#' + id;
    // GLPI records are independent of the editable sidebar tree and its redraws.
    const management = document.getElementById('sp-search-management');
    if (management) {
      raw.addEventListener('sp-search-tokens', ({detail}) => {
        for (const [id, token] of Object.entries(config.deletable || {})) {
          if (detail[token]) config.deletable[id] = detail[token];
        }
      });
      for (const id of Object.keys(searches).map(Number)) {
        if (!Number.isSafeInteger(id) || id <= 0) continue;
        const leaf = element('div', 'd-flex flex-wrap gap-2 align-items-center border-top py-2');
        const link = element('a', 'text-break flex-grow-1', name(id));
        link.href = (window.CFG_GLPI?.root_doc || '') + '/front/savedsearch.form.php?id=' + id;
        link.title = t('Edit in GLPI', 'In GLPI bearbeiten');
        leaf.append(link);
        if (config.deletable?.[id]) {
          const label = t('Delete permanently: ', 'Endgültig löschen: ') + name(id);
          const trash = button(t('Delete permanently', 'Endgültig löschen'), async event => {
            event.stopPropagation();
            if (raw.form.dataset.saving || raw.form.querySelector('[data-unsaved]:not([hidden])')
                || document.querySelector('#sp-save-status:is(.bg-warning,.bg-danger):not([hidden])')) {
              window.alert(t('Save your changes first.', 'Bitte zuerst die Änderungen speichern.'));
              return;
            }
            const warning = t('Delete this shared search for everyone?', 'Diese freigegebene Suche für alle endgültig löschen?');
            const note = t('Assignments, alerts and empty custom groups will also be removed. Tickets are kept.',
              'Zuordnungen, Benachrichtigungen und dadurch leere eigene Gruppen werden ebenfalls entfernt. Tickets bleiben erhalten.');
            if (!window.confirm(warning + '\n\n' + name(id) + '\n\n' + note)) return;
            raw.form.inert = true;
            try {
              const response = await fetch((window.CFG_GLPI?.root_doc || '') + '/plugins/superpowers/front/remove_search.php', {
                method:'POST', redirect:'error', body:new URLSearchParams({id, expected:config.deletable[id]}),
              });
              if (!response.ok || (await response.json()).removed !== id) throw new Error();
              window.location.reload();
            } catch {
              raw.form.inert = false;
              window.alert(t('Deletion not confirmed. Reload to check.', 'Löschung nicht bestätigt. Bitte Seite neu laden und prüfen.'));
            }
          }, 'btn btn-sm btn-outline-danger sp-delete-search');
          trash.setAttribute('aria-label', label);
          leaf.append(trash);
        }
        management.append(leaf);
      }
      if (management.childElementCount) management.closest('details')?.removeAttribute('hidden');
    }
    const error = element('div', 'text-danger mt-1');
    error.id = 'sp-searches-error';
    error.setAttribute('role', 'alert');
    raw.setAttribute('aria-errormessage', error.id);
    raw.after(error);
    const section = root.closest('details');
    const serverError = raw.getAttribute('aria-invalid') === 'true';
    function reveal() {
      if (section) section.open = true;
    }
    root.addEventListener('invalid', reveal, true);
    raw.addEventListener('invalid', () => {
      reveal();
      advanced.open = true;
    });
    let data;
    const demo = document.getElementById('sp-sidebar-demo');
    function updateDemo(event) {
      if (!demo) return;
      const fields = raw.form.elements;
      demo.classList.toggle('sp-dense', fields.sidebar_compact.checked);
      demo.classList.toggle('sp-no-totals', !fields.sidebar_counts.checked);
      const panel = demo.querySelector('.sp-sidebar-window');
      const wide = fields.sidebar_width.checked;
      panel.classList.toggle('sp-remember', wide);
      if (event?.target === fields.sidebar_width && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        panel.getAnimations().forEach(animation => animation.cancel());
        panel.animate([{width:'72%'}, {width:'100%',offset:.4}, {width:'100%',offset:.65}, {width:wide ? '100%' : '72%'}], {duration:1550});
      }
      const mode = fields.sidebar_filter.value;
      demo.querySelector('[data-filter-sample]').hidden = mode === 'never' || (mode === 'auto' && demo.querySelectorAll('#sp-group-preview .ps-3').length < 8);
      const memory = [];
      if (fields.sidebar_width.checked) memory.push(t('width', 'Breite'));
      if (fields.sidebar_visibility.checked) memory.push(t('open or closed state', 'geöffneter Zustand'));
      demo.querySelector('[data-memory]').textContent = t('Example counts. ', 'Beispielzahlen. ')
        + (memory.length ? t('Remembered: ', 'Gespeichert: ') + memory.join(', ') : t('No layout saved.', 'Keine Speicherung der Ansicht.'));
    }
    if (demo) {
      raw.form.addEventListener('change', updateDemo);
      updateDemo();
    }

    function validate(message = '') {
      // Textarea newlines are submitted as CRLF; WorkspaceSettings limits bytes, not characters.
      if (!message && new TextEncoder().encode(raw.value.replace(/\n/g, '\r\n')).length > 12000) {
        message = t('Shorten the JSON to 12,000 bytes or less.', 'JSON auf höchstens 12.000 Byte kürzen.');
      }
      error.textContent = message;
      raw.setCustomValidity(message);
      raw.setAttribute('aria-invalid', String(Boolean(message)));
      if (message) {
        reveal();
        advanced.open = true;
      }
    }

    function sync(focus) {
      storePresets();
      raw.value = JSON.stringify(data);
      validate();
      raw.dispatchEvent(new Event('change', {bubbles:true}));
      if (focus) {
        render();
        document.getElementById(focus)?.focus();
        raw.dispatchEvent(new Event('sp-group-commit', {bubbles:true}));
      }
    }

    // Preserve stored assignments outside the current administrator's scope.
    const unavailable = new Map();
    const legacyLabels = new Set();
    let originalLanding = 0;
    function checkAssignments(config, initial) {
      if (initial) originalLanding = config.landing ?? 0;
      if (separateLanding && 'landing' in config && config.landing !== originalLanding) {
        throw new Error(t('Change the start view under Start page.', 'Die Startansicht unter „Startseite“ ändern.'));
      }
      const remaining = new Set(unavailable.keys());
      for (const [index, group] of (config.groups || []).entries()) {
        if (initial) legacyLabels.add(group.label);
        if (!/[^\0\s]/.test(group.label) || (/[\r\n\v\f\u0085\u2028\u2029]/.test(group.label) && !legacyLabels.has(group.label))) {
          throw new Error(t('Enter a single-line name for group ', 'Einzeiligen Namen eingeben für Gruppe ') + (index + 1));
        }
        if (separateLanding && !group.ids.length) throw new Error(t('Add a filter to group ', 'Mindestens einen Filter hinzufügen zu Gruppe ') + (index + 1));
        for (const id of group.ids) {
          if (Object.values(branches).some(branch => branch.ids.includes(id))) {
            throw new Error(t('Already in a standard group: #', 'Bereits in einer Standardgruppe: #') + id);
          }
          if (!separateLanding || Object.hasOwn(searches, id)) continue;
          if (initial) unavailable.set(id, group.label);
          if (unavailable.get(id) !== group.label) {
            throw new Error(t('Ticket filter not available for this group: #', 'Ticketfilter für diese Gruppe nicht verfügbar: #') + id);
          }
          remaining.delete(id);
        }
      }
      if (remaining.size) throw new Error(t('Keep unavailable filter in its original group: #', 'Nicht verfügbaren Filter in seiner Gruppe belassen: #') + remaining.values().next().value);
    }

    function load(initial = false) {
      root.replaceChildren();
      document.getElementById('sp-group-preview')?.replaceChildren();
      try {
        loadPresets();
        data = parse(raw.value);
        checkAssignments(data, initial === true);
      } catch (problem) {
        validate(problem.message);
        return;
      }
      validate();
      storePresets();
      render();
    }

    function render() {
      root.replaceChildren();
      const groups = data.groups || [];
      const owners = new Map();
      groups.forEach(group => group.ids.forEach(id => owners.set(id, group)));
      const ids = new Set(Object.keys(searches).map(Number).filter(id => Number.isSafeInteger(id) && id > 0));
      if (!separateLanding) {
        const landing = element('select', 'form-select mb-2');
        if (!field) for (const id of owners.keys()) ids.add(id);
        landing.id = 'sp-landing';
        landing.setAttribute('aria-label', t('Start view', 'Startansicht'));
        landing.add(new Option(t('Ticket list', 'Ticketliste'), '0'));
        for (const id of new Set([...ids, ...owners.keys(), data.landing])) {
          if (id) landing.add(new Option(name(id), id));
        }
        landing.value = String(data.landing || 0);
        landing.addEventListener('change', () => { data.landing = Number(landing.value); sync('sp-landing'); });
        const label = element('label', 'form-label', t('Start view', 'Startansicht'));
        label.htmlFor = landing.id;
        root.append(label, landing);
      }
      for (const branch of Object.values(branches)) {
        for (const id of branch.ids) owners.set(id, branch);
      }
      // Do not list a backing GLPI search again when its preset or group is disabled.
      for (const id of Object.values(config.matches)) if (!owners.has(id)) ids.delete(id);
      const preview = document.getElementById('sp-group-preview');
      preview?.replaceChildren();
      function sample(title, items) {
        items = items.filter(id => !hidden.has(id));
        if (!preview || !items.length) return;
        const heading = element('div', 'fw-semibold mb-1', title);
        preview.append(heading);
        for (const id of items) {
          const preset = presets[id];
          const caption = preset ? preset.label || config.labels[id].replace('%d', preset.days) : searches[id] || '#' + id;
          const item = element('div', 'ps-3 mb-2', caption);
          if (demo) item.append(element('em', '', String(1 + preview.childElementCount % 17)));
          if (!preview.querySelector('.sp-example')) item.classList.add('sp-example');
          preview.append(item);
        }
        return heading;
      }
      let drag;
      const targets = new Map();
      function draggable(node, item) {
        // Touch browsers do not reliably emit native HTML drop events.
        if (node.classList.contains('sp-grip')) {
          let hovered;
          function clear() {
            hovered?.classList.remove('border-primary');
            hovered = null;
          }
          node.addEventListener('pointerdown', event => {
            if (event.pointerType === 'touch' && event.isPrimary) node.setPointerCapture(event.pointerId);
          });
          node.addEventListener('pointermove', event => {
            if (!node.hasPointerCapture(event.pointerId)) return;
            clear();
            if (event.clientY < 70 || event.clientY > innerHeight - 80) {
              window.scrollBy(0, event.clientY < 70 ? -16 : 16);
            }
            const hit = document.elementFromPoint(event.clientX, event.clientY);
            hovered = hit?.closest(item.kind === 'group' ? 'fieldset.sp-branch' : '.sp-leaf, .sp-branch');
            hovered?.classList.add('border-primary');
          });
          node.addEventListener('pointerup', event => {
            if (node.hasPointerCapture(event.pointerId)) targets.get(hovered)?.[item.kind]?.(item.value);
            clear();
          });
          node.addEventListener('lostpointercapture', clear);
        }
        node.draggable = true;
        node.addEventListener('dragstart', event => {
          drag = item;
          event.dataTransfer.setData('text/plain', node.id);
          event.dataTransfer.effectAllowed = 'move';
        });
        node.addEventListener('dragend', () => { drag = null; });
      }
      function target(node, kind, place) {
        if (!targets.has(node)) targets.set(node, {});
        targets.get(node)[kind] = place;
        node.addEventListener('dragover', event => {
          if (drag?.kind !== kind) return;
          event.preventDefault();
          event.stopPropagation();
          node.classList.add('border-primary');
        });
        node.addEventListener('dragleave', () => node.classList.remove('border-primary'));
        node.addEventListener('drop', event => {
          if (drag?.kind !== kind) return;
          event.preventDefault();
          event.stopPropagation();
          node.classList.remove('border-primary');
          place(drag.value);
          drag = null;
        });
      }
      function sourceName(owner) {
        if (!owner) return '';
        const key = Object.keys(branches).find(key => branches[key] === owner);
        return ' · ' + (owner.label || config.groups[key] || t('Group', 'Gruppe'));
      }
      function assign(id, group, index) {
        const source = owners.get(id);
        if (source && source !== group && groups.includes(source) && source.ids.length === 1 && field) {
          if (!window.confirm(t('Move the last filter and remove the empty group?', 'Letzten Filter verschieben und die leere Gruppe entfernen?'))) {
            render();
            return;
          }
          groups.splice(groups.indexOf(source), 1);
        }
        if (source) source.ids.splice(source.ids.indexOf(id), 1);
        group?.ids.splice(index ?? group.ids.length, 0, id);
        sync('sp-search-' + id);
      }

      function action(symbol, title, run) {
        const control = button(symbol, run, 'sp-tree-action');
        control.title = title;
        control.setAttribute('aria-label', title);
        return control;
      }
      function grip(item, label, list, index, focus) {
        const node = element('span', 'sp-grip', '⠿');
        node.tabIndex = 0;
        node.title = t('Drag or use Alt + Up/Down', 'Ziehen oder Alt + ↑/↓') + ': ' + label;
        node.setAttribute('aria-label', node.title);
        node.addEventListener('keydown', event => {
          if (!event.altKey || !['ArrowUp','ArrowDown'].includes(event.key)) return;
          event.preventDefault();
          const to = index + (event.key === 'ArrowUp' ? -1 : 1);
          if (to < 0 || to >= list.length) return;
          [list[index], list[to]] = [list[to], list[index]];
          if (item.kind === 'preset') {
            const order = Object.keys(presets);
            const a = order.indexOf(list[index]), b = order.indexOf(list[to]);
            [order[a], order[b]] = [order[b], order[a]];
            presets = Object.fromEntries(order.map(id => [id, presets[id]]));
          }
          sync(focus(to));
        });
        draggable(node, item);
        return node;
      }
      const toolbar = element('div', 'sp-tree-heading');
      const create = action('+', t('Add group', 'Gruppe hinzufügen'), () => {
        data.groups = groups;
        groups.push({label:'', ids:[]});
        sync('sp-label-' + (groups.length - 1));
      });
      create.id = 'sp-add-group';
      create.disabled = !ids.size;
      toolbar.append(element('strong', '', t('Search filters', 'Suchfilter')), create);
      root.append(toolbar);
      function toggle(label, enabled, change) {
        const wrap = element('label', 'form-check form-switch m-0');
        const input = element('input', 'form-check-input');
        input.type = 'checkbox';
        input.checked = enabled;
        input.setAttribute('role', 'switch');
        input.setAttribute('aria-label', label);
        input.title = label;
        input.addEventListener('change', () => change(input.checked));
        wrap.append(input);
        return wrap;
      }
      function sharedTitle(id) {
        const title = element('span', 'text-break flex-grow-1', name(id));
        if (hidden.has(id)) title.classList.add('text-secondary');
        return title;
      }
      function sharedToggle(leaf, id) {
        if (!field || !ids.has(id)) return;
        const visibility = toggle(name(id), !hidden.has(id), enabled => {
          if (enabled) hidden.delete(id);
          else hidden.add(id);
          sync('sp-shared-' + id);
        });
        visibility.firstChild.id = 'sp-shared-' + id;
        leaf.append(visibility);
      }
      function presetRow(block, id, group, keys, index) {
        const row = presets[id];
        const text = config.labels[id].replace('%d', row.days);
        const caption = row.label || text;
        const leaf = element('div', 'sp-leaf');
        const handle = grip({kind:'preset', value:id}, caption, keys, index, () => 'sp-grip-' + id);
        handle.id = 'sp-grip-' + id;
        function move(source, position) {
          const order = Object.keys(presets).filter(key => key !== source);
          if (presets[source].group !== group) return;
          order.splice(position, 0, source);
          presets = Object.fromEntries(order.map(key => [key, presets[key]]));
          sync('sp-grip-' + source);
        }
        target(leaf, 'preset', source => move(source, Object.keys(presets).indexOf(id)));
        const title = element('span', 'text-break flex-grow-1', caption);
        title.title = text;
        if (!row.enabled || !branches[group].enabled) title.classList.add('text-secondary');
        const visibility = toggle(caption, row.enabled, enabled => {
          row.enabled = enabled;
          sync('sp-toggle-' + id);
        });
        visibility.firstChild.id = 'sp-toggle-' + id;
        visibility.firstChild.dataset.preset = id;
        leaf.append(handle, title, visibility);
        block.append(leaf);
      }
      for (const [key, title] of Object.entries(config.groups)) {
        const branch = branches[key];
        const block = element('fieldset', 'sp-branch');
        block.dataset.standardGroup = key;
        const header = element('div', 'sp-standard-heading');
        const heading = element('strong', 'flex-grow-1', title);
        if (!branch.enabled) heading.classList.add('text-secondary');
        const visibility = toggle(title, branch.enabled, enabled => {
          branch.enabled = enabled;
          sync('sp-group-toggle-' + key);
        });
        visibility.firstChild.dataset.groupToggle = key;
        visibility.firstChild.id = 'sp-group-toggle-' + key;
        const picker = element('select', 'form-select');
        picker.id = 'sp-picker-' + key;
        picker.setAttribute('aria-label', t('Choose a search: ', 'Suche auswählen: ') + title);
        picker.add(new Option(t('Choose a search', 'Suche auswählen'), ''));
        for (const id of ids) {
          const owner = owners.get(id);
          if (owner !== branch) picker.add(new Option(name(id) + sourceName(owner), id));
        }
        const footer = element('div', 'sp-assignment');
        footer.hidden = true;
        const plus = action('+', t('Add filter: ', 'Filter hinzufügen: ') + title, () => {
          footer.hidden = !footer.hidden;
          plus.setAttribute('aria-expanded', String(!footer.hidden));
          if (!footer.hidden) picker.focus();
        });
        plus.id = 'sp-plus-' + key;
        plus.disabled = picker.options.length === 1;
        plus.setAttribute('aria-expanded', 'false');
        picker.addEventListener('change', () => { if (picker.value) assign(Number(picker.value), branch); });
        footer.append(picker);
        header.append(element('i','ti ti-folder'), heading, plus, visibility);
        block.append(header, footer);
        const keys = Object.keys(presets).filter(id => presets[id].group === key);
        target(block, 'search', id => assign(id, branch));
        keys.forEach((id, index) => presetRow(block, id, key, keys, index));
        branch.ids.forEach((id, index) => {
          const leaf = element('div', 'sp-leaf');
          leaf.id = 'sp-search-' + id;
          leaf.tabIndex = -1;
          if (ids.has(id)) {
            const handle = grip({kind:'search', value:id}, name(id), branch.ids, index, () => 'sp-grip-' + id);
            handle.id = 'sp-grip-' + id;
            leaf.append(handle);
          }
          leaf.append(sharedTitle(id));
          if (ids.has(id)) leaf.append(action('×', t('Unassign: ', 'Zuordnung aufheben: ') + name(id), () => assign(id, null)));
          sharedToggle(leaf, id);
          target(leaf, 'search', source => assign(source, branch, index));
          block.append(leaf);
        });
        root.append(block);
        // As in StandardFilters::catalog, explicit assignments replace the matching preset.
        const visible = keys.filter(id => presets[id].enabled && !owners.has(config.matches[id]))
          .concat(branch.ids.filter(id => ids.has(id)));
        if (branch.enabled && visible.length) sample(title, visible);
      }

      groups.forEach((group, i) => {
        const block = element('fieldset', 'sp-branch');
        const groupName = t('Group ', 'Gruppe ') + (i + 1);
        const heading = sample(group.label || groupName, group.ids.filter(id => ids.has(id)));
        const header = element('div', 'sp-tree-heading');
        const handle = grip({kind:'group', value:i}, groupName, groups, i, n => 'sp-handle-' + n);
        handle.id = 'sp-handle-' + i;
        target(block, 'group', source => {
          groups.splice(i, 0, ...groups.splice(source, 1));
          sync('sp-handle-' + i);
        });
        target(block, 'search', id => assign(id, group));
        const label = element('input', 'form-control');
        label.type = 'text';
        label.addEventListener('keydown', event => {
          if (event.key === 'Enter' && !event.isComposing) {
            event.preventDefault();
            label.blur();
          }
        });
        label.id = 'sp-label-' + i;
        label.placeholder = t('Group name', 'Gruppenname');
        label.setAttribute('aria-label', label.placeholder);
        label.value = group.label;
        // WorkspaceSettings::mergeGroups binds unavailable IDs to their stored label.
        label.readOnly = group.ids.some(id => unavailable.has(id));
        const plus = action('+', t('Add filter', 'Filter hinzufügen') + ': ' + groupName, () => {
          footer.hidden = !footer.hidden;
          plus.setAttribute('aria-expanded', String(!footer.hidden));
          if (!footer.hidden) picker.focus();
        });
        plus.id = 'sp-plus-' + i;
        const remove = t('Remove', 'Entfernen') + ': ';
        const drop = action('×', remove + groupName, () => {
          if (group.ids.length && !window.confirm(t('Remove group and its assignments?', 'Gruppe und ihre Zuordnungen entfernen?'))) return;
          groups.splice(i, 1);
          sync(groups.length ? 'sp-label-' + Math.min(i, groups.length - 1) : 'sp-add-group');
        });
        drop.disabled = label.readOnly;
        header.append(handle, element('i','ti ti-folder'), label, plus, drop);
        const hint = element('div', 'text-danger');
        function checkName() {
          hint.textContent = /[^\s\0]/.test(group.label) ? '' : t('Enter a group name.', 'Gruppennamen eingeben.');
          label.setCustomValidity(hint.textContent);
        }
        checkName();
        label.addEventListener('input', () => {
          group.label = label.value;
          if (heading) heading.textContent = group.label || groupName;
          checkName();
          sync();
        });
        label.addEventListener('change', () => raw.dispatchEvent(new Event('sp-group-commit', {bubbles:true})));
        block.append(header, hint);
        group.ids.forEach((id, j) => {
          const row = element('div', 'sp-leaf');
          row.id = 'sp-search-' + id;
          row.tabIndex = -1;
          const item = {kind:'search', value:id};
          const handle = grip(item, name(id), group.ids, j, () => 'sp-grip-' + id);
          handle.id = 'sp-grip-' + id;
          const title = sharedTitle(id);
          if (ids.has(id)) draggable(title, item);
          else {
            handle.draggable = false;
            handle.style.pointerEvents = 'none';
          }
          target(row, 'search', source => assign(source, group, j));
          row.append(handle, title);
          if (!unavailable.has(id)) row.append(action('×', remove + name(id), () => {
            group.ids.splice(j, 1);
            sync('sp-plus-' + i);
          }));
          sharedToggle(row, id);
          block.append(row);
        });
        const picker = element('select', 'form-select w-100');
        picker.add(new Option(t('Choose a search', 'Suche auswählen'), ''));
        for (const id of ids) {
          const owner = owners.get(id);
          if (owner === group) continue;
          picker.add(new Option(name(id) + sourceName(owner), id));
        }
        picker.id = 'sp-picker-' + i;
        picker.setAttribute('aria-label', t('Choose a search', 'Suche auswählen') + ': ' + groupName);
        picker.options[0].disabled = true;
        picker.required = !group.ids.length;
        picker.addEventListener('change', () => {
          if (picker.value) assign(Number(picker.value), group);
        });
        plus.disabled = picker.options.length === 1;
        const footer = element('div', 'sp-assignment');
        footer.hidden = Boolean(group.ids.length);
        plus.setAttribute('aria-expanded', String(!footer.hidden));
        picker.addEventListener('invalid', () => {
          footer.hidden = false;
          plus.setAttribute('aria-expanded', 'true');
        });
        footer.append(picker);
        block.append(footer);
        root.append(block);

      });
      const other = t('Other searches', 'Weitere Suchen');
      const available = [...ids].filter(id => !owners.has(id));
      if (available.length) sample(other, available);
      if (!field && demo && !preview.childElementCount) {
        preview.append(element('div', 'fw-semibold', 'Service Desk'));
        for (const text of [t('Open tickets', 'Offene Tickets'), t('Assigned to me', 'Mir zugewiesen')]) {
          const row = element('div', 'ps-3', text);
          row.append(element('em', '', String(preview.childElementCount * 4)));
          preview.append(row);
        }
      }
      if (!field && preview && !preview.childElementCount) {
        preview.append(element('p', 'text-secondary mb-0', t('Save a shared ticket search in GLPI to group it here.', 'Speichern Sie in GLPI eine gemeinsame Ticketsuche, um sie hier zu gruppieren.')));
      }
      const list = element('div', 'sp-branch');
      list.append(element('h4', 'mb-2', other));
      target(list, 'search', id => assign(id, null));
      for (const id of available) {
        const row = element('div', 'd-flex gap-2 flex-wrap align-items-center mb-2');
        row.id = 'sp-search-' + id;
        row.tabIndex = -1;
        const handle = element('span', 'sp-grip', '⠿');
        const title = sharedTitle(id);
        draggable(handle, {kind:'search', value:id});
        draggable(title, {kind:'search', value:id});
        row.append(handle, title);
        sharedToggle(row, id);
        list.append(row);
      }
      if (available.length) root.append(list);
      updateDemo();
      if (!field && !ids.size) root.append(element('p', 'form-hint', t('No shared ticket searches available.', 'Keine gemeinsamen Ticketsuchen verfügbar.')));
    }

    raw.addEventListener('input', load);
    raw.form.addEventListener('reset', () => setTimeout(load));
    load(!serverError);
    advanced.open = serverError || !raw.validity.valid;
    if (serverError) raw.setAttribute('aria-invalid', 'true');
  }

  // Initialize the hidden fields before autosave.js takes its unsaved-changes snapshot.
  if (!document.getElementById('sp-group-editor') && document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
