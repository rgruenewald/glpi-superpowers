(window.SuperpowersDetails ??= {}).fields = function (dependencies) {
  'use strict';
  const {button, element, icon, overview, post, t} = dependencies;

  function transfer(data, host) {
    if (!data.transfer) return;
    const label = t("Move ticket to another entity");
    const remember = data.features?.remember !== false && Number(data.user) > 0;
    const prefix = 'ticketworkspace.' + data.root + '.' + data.user + '.details.transfer.';
    function readIds(key) {
      if (!remember) return [];
      try {
        const ids = JSON.parse(localStorage.getItem(prefix + key));
        if (Array.isArray(ids)) return [...new Set(ids.filter(id => Number.isSafeInteger(id) && id >= 0))];
      } catch { /* Browser storage is optional. */ }
      return [];
    }
    function saveIds(key, ids) {
      if (!remember) return;
      try { localStorage.setItem(prefix + key, JSON.stringify(ids)); } catch { /* optional */ }
    }
    const badge = host.querySelector('.glpi-badge');
    const launch = button('', 'glpi-badge sp-transfer');
    launch.append(element('span', '', data.transfer.source), icon('chevron-down'));
    launch.title = label + ': ' + data.transfer.source;
    launch.setAttribute('aria-haspopup','dialog');
    launch.setAttribute('aria-expanded','false');
    if (badge) badge.replaceWith(launch); else host.append(launch);
    const info = (href, name) => {
      const link = element('a','btn btn-icon btn-ghost-secondary');
      link.href = href;
      link.target = '_blank'; link.rel = 'noopener';
      link.title = t("Entity details: ") + name;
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
      search.placeholder = t("Find entity");
      search.setAttribute('aria-label', search.placeholder);
      const tree = element('div','sp-target-tree');
      const empty = element('div','p-2 text-secondary',t("No matches"));
      const {targets,source} = data.transfer;
      const here = element('div','sp-destination');
      const selected = button(source + t(" (current)"), 'dropdown-item');
      selected.disabled = true;
      selected.title = source;
      selected.prepend(icon('check'));
      here.append(selected);
      if (current) here.append(info(current.href,source));
      tree.append(here);
      const parents = new Set(targets.map(row => Number(row.parent)));
      const favorites = new Set(readIds('favorites'));
      const recent = readIds('recent').slice(0, 5);
      function destination(row, promoted) {
        const line = element('div','sp-destination');
        const option = button(promoted ? row.name : row.label || row.name, 'dropdown-item');
        option.title = row.name;
        const depth = promoted ? 0 : Math.min(7, row.name.split(' > ').length - 1);
        option.style.paddingInlineStart = (8 + 16 * depth) + 'px';
        option.prepend(icon(parents.has(row.id) ? 'building-community' : 'building'));
        option.onclick = () => { menu.hidePopover(); confirmMove(row); };
        line.append(option);
        if (remember) {
          const favorite = favorites.has(row.id);
          const star = button('', 'btn btn-icon btn-ghost-secondary flex-shrink-0');
          star.style.flex = 'none';
          star.title = t("Favorite destination: %s").replace('%s', () => row.name);
          star.setAttribute('aria-label', star.title);
          star.setAttribute('aria-pressed', favorite);
          star.append(icon(favorite ? 'star-filled' : 'star'));
          star.onclick = () => {
            if (favorite) favorites.delete(row.id); else favorites.add(row.id);
            saveIds('favorites', [...favorites]);
            render(row.id);
          };
          line.append(star);
        }
        if (!row.outside) line.append(info(data.root + '/front/entity.form.php?id=' + row.id, row.name));
        return line;
      }
      function render(focusId) {
        // Stored IDs only reorder the current server choices, never add targets.
        const remaining = new Map(targets.map(row => [row.id, row]));
        const take = ids => {
          const rows = [];
          for (const id of ids) {
            if (remaining.has(id)) rows.push(remaining.get(id));
            remaining.delete(id);
          }
          return rows;
        };
        const pinned = take(favorites);
        const used = take(recent);
        tree.replaceChildren(here);
        let focus;
        function group(label, rows, promoted) {
          if (!rows.length) return;
          const section = element('div', 'sp-target-group');
          if (label) section.append(element('div', 'dropdown-header', label));
          for (const row of rows) {
            const line = destination(row, promoted);
            section.append(line);
            if (row.id === focusId) focus = line.querySelector('[aria-pressed]');
          }
          tree.append(section);
        }
        group(t("Favorite destinations"), pinned, true);
        group(t("Recent destinations"), used, true);
        group(pinned.length || used.length ? t("Other destinations") : '', [...remaining.values()], false);
        search.oninput();
        focus?.focus();
      }
      search.oninput = () => {
        const query = search.value.trim().toLowerCase();
        for (const line of tree.querySelectorAll('.sp-destination')) line.hidden = !line.firstChild.title.toLowerCase().includes(query);
        for (const group of tree.querySelectorAll('.sp-target-group')) group.hidden = !group.querySelector('.sp-destination:not([hidden])');
        empty.hidden = !!tree.querySelector(':not([hidden]).sp-destination');
      };
      render();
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
      reason.placeholder = t("Internal note (optional)");
      reason.setAttribute('aria-label', reason.placeholder);
      reason.maxLength = 4000;
      reason.hidden = !note;
      const warning = element('div', 'alert alert-warning mb-0', t("You may lose access to this ticket with your current profile."));
      warning.hidden = true;
      const error = element('div', 'text-danger');
      error.setAttribute('role','alert');
      const cancel = button(t("Cancel"), 'btn');
      const confirm = button(label, 'btn btn-primary');
      const footer = element('div','d-flex justify-content-end gap-2 flex-wrap');
      footer.append(cancel, confirm);
      const destination = element('strong','',t("To: ") + row.name);
      warning.hidden = !row.mayLoseAccess;
      const impact = element('div', 'sp-transfer-impact', t("Checking assignments …"));
      impact.setAttribute('role', 'status');
      confirm.disabled = true;
      modal.append(title, element('div','text-secondary', t("From: ") + source), destination, impact, reason, warning, error, footer);
      const dirty = () => modal.open && reason.value !== '';
      const warn = event => {
        if (dirty()) { event.preventDefault(); event.returnValue = true; }
      };
      const close = () => {
        if (!cancel.disabled && (!dirty() || window.confirm(t("Discard your changes?")))) modal.close();
      };
      if (note) window.addEventListener('beforeunload', warn);
      cancel.onclick = close;
      modal.oncancel = e => { e.preventDefault(); close(); };
      modal.onclose = () => {
        window.removeEventListener('beforeunload', warn);
        modal.remove();
        launch.focus();
      };
      document.body.append(modal);
      modal.showModal();
      cancel.focus();
      let confirmation;
      post(data,'transfer',{action:'preview',target:row.id,revision}).then(plan => {
        if (!plan.confirmation) throw Error();
        confirmation = plan.confirmation;
        impact.replaceChildren(
          element('div', '', t("Assignees kept: %d of %d").replace('%d', plan.users).replace('%d', plan.totalUsers)),
          element('div', '', t("Groups kept: %d of %d").replace('%d', plan.groups).replace('%d', plan.totalGroups)),
          element('div', '', t("Status after transfer: ") + plan.status),
        );
        if (plan.losesCategory) impact.append(element('strong','text-danger',t("The current category will be removed.")));
        confirm.disabled = false;
      }).catch(() => {
        impact.remove();
        error.textContent = t("Check permissions and reload the ticket.");
      });
      confirm.onclick = async () => {
        cancel.disabled = confirm.disabled = reason.readOnly = true;
        confirm.textContent = t("Transferring …");
        try {
          const result = await post(data,'transfer',{action:'move',target:row.id,note:reason.value,revision,confirmation});
          if (result.moved !== data.id) throw Error();
          saveIds('recent', [row.id, ...readIds('recent').filter(id => id !== row.id)].slice(0, 5));
          // A draft's beforeunload prompt can keep the agent on this page.
          modal.close();
          const status = element('span', '', t("Ticket #%d transferred.").replace('%d', data.id));
          status.setAttribute('role','status');
          launch.replaceWith(status);
          data.transfer = null;
          location.replace(overview(data));
        } catch (e) {
          cancel.disabled = false;
          confirm.textContent = label;
          error.textContent = ({
            links:t("Check linked items, agreements and suppliers."),
            category:t("A valid category is required."),
            denied:t("Check permissions and reload the ticket."),
          })[e.message] || t("Transfer not confirmed. Check the ticket before trying again.");
        }
      };
    }
  }

  function arrange(card, data) {
    const sidebar = card.querySelector('.itil-right-side');
    const required = '[required],.required,.is-invalid,[aria-invalid=true],[aria-required=true],:invalid,.alert-danger,[role=alert]';
    const body = sidebar.querySelector('#item-main .accordion-body');
    if (!body) return;
    const more = button(t("More details"), 'btn btn-sm btn-ghost-secondary sp-fields-toggle');
    const panel = body.parentElement;
    const show = expanded => {
      more.replaceChildren(t("More details"), icon(expanded ? 'chevron-up' : 'chevron-down'));
      more.setAttribute('aria-expanded', expanded);
      panel.classList.toggle('sp-fields-compact', !expanded);
    };
    more.onclick = () => show(panel.classList.contains('sp-fields-compact'));
    more.style.order = 50;
    const fields = Object.keys(data.layout.fields);
    for (const field of body.querySelectorAll('.form-field')) {
      const control = field.querySelector('[name]');
      // GLPI keeps the field identifier even when it renders only a read-only value.
      const badge = field.querySelector('.glpi-badge');
      const name = badge && (!control || control.name === 'entities_id') ? 'entity'
        : control?.name || field.dataset.testid?.match(/^form-field-(.+)$/)?.[1];
      if (!fields.includes(name)) continue;
      let wrapper = field;
      while (wrapper.parentElement !== body) wrapper = wrapper.parentElement;
      const state = data.layout.fields[name];
      wrapper.style.order = fields.indexOf(name) + (state === 'more' ? 100 : 0);
      if (state === 'more') wrapper.classList.add('sp-secondary-field');
      if (state === 'hide') wrapper.classList.add('sp-optional-hidden');
      if (name === 'entity' && !sidebar.querySelector('.sp-transfer')) transfer(data, badge?.parentElement || field.lastElementChild);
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

  function titleEditor(header, data, schedule, signal) {
    const subject = header.querySelector('.sp-subject');
    if (!subject || !data.name) return null;
    subject.title = subject.textContent = data.name;
    subject.setAttribute('role','button');
    subject.tabIndex = 0;
    subject.onkeydown = event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      subject.click();
    };
    const field = element('input','form-control form-control-sm sp-title-field');
    field.maxLength = 255;
    field.setAttribute('aria-label',t("Edit title"));
    field.hidden = true;
    subject.after(field);
    const stopEditing = () => {
      field.onblur = null;
      field.remove();
      subject.hidden = false;
      subject.onclick = subject.onkeydown = null;
      subject.removeAttribute('role');
      subject.removeAttribute('tabindex');
      subject.title = subject.textContent = data.name;
    };
    signal.addEventListener('abort', stopEditing);
    header.addEventListener('sp-reload-required', stopEditing, {once:true,signal});
    let value = data.name;
    subject.onclick = () => {
      if (data.reloadPending || data.needsReload) return;
      subject.hidden = true;
      field.hidden = false;
      field.value = value;
      field.focus();
      field.select();
    };
    field.onkeydown = event => {
      if (event.isComposing || !['Enter','Escape'].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape') field.value = value;
      field.blur();
      subject.focus();
    };
    field.onblur = () => {
      field.hidden = true;
      subject.hidden = false;
      if (field.value === value) return;
      const next = field.value.trim();
      if (!next || next === value) return;
      value = next;
      subject.title = subject.textContent = value;
      schedule();
    };
    return (includeDraft = false) => includeDraft && !field.hidden ? field.value : value;
  }

  const sidebarDirty = new WeakMap();
  function readyForReload(form, data, status) {
    if (data.reloadPending || data.needsReload) return false;
    if (sidebarDirty.get(form)?.() === false && !data.nativeDraft?.()) return true;
    status.textContent = t("Save your changes first.");
    return false;
  }

  // Both writes replace the actor list. The header is outside the native form.
  function lockForReload(form, data, status) {
    const subject = status.parentElement?.querySelector('.sp-subject');
    const inert = form.inert;
    data.reloadPending = true;
    form.inert = true;
    if (subject) subject.inert = true;
    return () => {
      data.reloadPending = false;
      if (subject) subject.inert = false;
      if (!data.needsReload) form.inert = inert;
    };
  }

  // A draft elsewhere can cancel navigation. Never submit the pre-change actor list.
  function requireReload(form, data, status) {
    data.needsReload = true;
    status.parentElement?.dispatchEvent(new Event('sp-reload-required'));
    form.inert = true;
    form.addEventListener('submit', event => {
      event.preventDefault();
      event.stopImmediatePropagation();
    }, {capture:true});
    status.textContent = t("Ticket changed. Reload before editing.");
  }

  // The page owns the request even if GLPI replaces its card before the response.
  let inFlight;
  async function saveDetails(card, data, status, signal) {
    const form = card.querySelector('.itil-right-side form');
    const update = card.querySelector('#right-actions [name=update]');
    if (form && data.needsReload) return requireReload(form, data, status);
    if (!form || !data.revision || !update || !window.jQuery) return;
    if (data.dateProtected) {
      const date = form.querySelector('#item-main [name=date]');
      const field = date?.closest('.form-field') || date;
      if (field) {
        field.inert = true;
        field.querySelectorAll('input,button,select').forEach(input => { input.disabled = true; });
        date.disabled = true;
      }
    }
    if (inFlight) {
      const inert = form.inert;
      form.inert = true;
      status.textContent = t("Saving …");
      const warn = event => { event.preventDefault(); event.returnValue = true; };
      window.addEventListener('beforeunload', warn, {signal});
      const error = await inFlight;
      window.removeEventListener('beforeunload', warn);
      form.inert = inert;
      if (signal.aborted || !card.isConnected) return;
      if (data.needsReload) return requireReload(form, data, status);
      if (error) {
        status.classList.add('text-danger');
        status.textContent = error;
        return;
      }
      status.textContent = t("Saved");
    }
    const keys = new Set([...Object.keys(data.layout.fields),'_actors']);
    if (data.dateProtected) keys.delete('date');
    const title = data.features?.title !== false && titleEditor(status.parentElement,data,() => run(),signal);
    const read = (includeDraft = false) => {
      const fields = Object.fromEntries([...new FormData(form)].filter(([k]) => keys.has(k)));
      if (title) fields.name = title(includeDraft);
      return fields;
    };
    let saved = read(), pending = false, timer, blocked = false;
    const launch = form.querySelector('.sp-transfer');
    const native = () => { update.hidden = false; update.classList.add('sp-extra-save'); };
    update.hidden = true;
    // GLPI edits notification preferences in a modal, then serializes them into
    // _actors on Save or Enter. Closing without saving discards just this draft.
    const actors = form.querySelector('#_actors[name="_actors"]:enabled');
    const preferences = actors && form.querySelector('#editActorNotifySettings');
    const address = preferences?.querySelector('[name="_notifications_alternative_email"]');
    const notify = preferences?.querySelector('[name="_notifications_use_notification"]');
    let originalPreferences;
    const preferenceValues = () => JSON.stringify([address.value, notify.checked]);
    if (address && notify) {
      preferences.addEventListener('show.bs.modal', () => { originalPreferences = preferenceValues(); }, {signal});
      preferences.addEventListener('hidden.bs.modal', () => { originalPreferences = undefined; }, {signal});
    }
    const dirty = () => pending || (originalPreferences !== undefined && preferenceValues() !== originalPreferences)
      || Object.entries(read(true)).some(([key,value]) => value !== saved[key]);
    sidebarDirty.set(form, () => blocked || !update.hidden || dirty());
    signal.addEventListener('abort', () => sidebarDirty.delete(form));
    const claim = data.claim ? button(t("Assign to me"),'btn btn-sm btn-outline-primary mb-2') : null;
    if (claim) {
      claim.prepend(icon('user-plus'));
      claim.onclick = () => run(true);
      form.prepend(claim);
    }
    const run = async (take = false) => {
      if (pending || blocked || data.reloadPending || data.needsReload || !card.isConnected) return;
      const current = read();
      const changes = Object.fromEntries(Object.entries(current).filter(([k,v]) => v !== saved[k]));
      if (take) {
        if (!readyForReload(form, data, status)) return;
        changes._claim = true;
      }
      if (!Object.keys(changes).length) return;
      if (claim) claim.disabled = true;
      pending = true;
      let finish;
      inFlight = new Promise(resolve => { finish = resolve; });
      status.classList.remove('text-danger');
      status.textContent = t("Saving …");
      if (launch) launch.disabled = true;
      const unlock = take && lockForReload(form, data, status);
      try {
        if (changes._actors) changes._actors = JSON.parse(changes._actors);
        const result = await post(data,'detail_update',{revision:data.revision,fields:JSON.stringify(changes)});
        if (!result.revision) throw Error();
        saved = current;
        data.revision = result.revision;
        if (take || changes._actors) {
          data.claim = false;
          claim?.remove();
        }
        if (take) {
          status.textContent = t("Assigned to you");
          requireReload(form, data, status);
          // Finish this save first; keep the unload guard for unrelated drafts.
          requestAnimationFrame(() => location.reload());
          return;
        }
        if (changes.name) data.name = changes.name;
        for (const key of ['priority','status']) {
          const control = form.querySelector('select[name=' + key + ']');
          if (control && control.value === saved[key] && control.querySelector('option[value="' + result[key] + '"]')) {
            saved[key] = String(result[key]);
            jQuery(control).val(saved[key]).trigger('change.select2');
          }
        }

        if (launch && data.transfer) {
          data.transfer.revision = result.transferRevision;
          launch.disabled = !result.transferRevision;
        }
        card.querySelectorAll('.superpowers-status select').forEach(el => el.dispatchEvent(new Event('sp-refresh-status')));
        card.dispatchEvent(new Event('sp-ticket-saved'));
        status.textContent = t("Saved");
      } catch (error) {
        blocked = true;
        status.classList.add('text-danger');
        status.textContent = error.message === 'conflict' ? t("Ticket changed. Reload before editing.")
          : t("Save not confirmed. Check fields and permissions.");
      } finally {
        if (unlock) unlock();
        pending = false;
        inFlight = null;
        finish(blocked ? status.textContent : null);
        if (claim && !blocked) claim.disabled = false;
        if (!blocked) run();
      }
    };
    const schedule = () => { clearTimeout(timer); timer = setTimeout(run,180); };
    // GLPI 12 tracks edits at document level until a native submit. Opt out only
    // controls covered by our unload guard, never clear another form's draft flag.
    const managed = '#item-main [name], #actors select[data-actor-type], #_actors, #editActorNotifySettings input';
    const overrides = new Map();
    function track(event) {
      const preference = this === address || this === notify;
      if (!preference && event.type === 'change') schedule();
      if (this.form !== form || overrides.has(this) || this.disabled) return;
      if (preference && originalPreferences === undefined) return;
      const actor = this.matches('select[data-actor-type]') && actors;
      if (!preference && !actor && (!keys.has(this.name) || !Object.hasOwn(saved, this.name))) return;
      overrides.set(this, this.getAttribute('data-track-changes'));
      this.dataset.trackChanges = this.tagName === 'TEXTAREA' ? 'false' : '';
    }
    jQuery(form).on('input.sp change.sp', managed, track);
    signal.addEventListener('abort', () => {
      jQuery(form).off('input.sp change.sp', managed, track);
      for (const [field, original] of overrides) {
        if (original === null) field.removeAttribute('data-track-changes');
        else field.setAttribute('data-track-changes', original);
      }
    });
    if (actors) {
      const observer = new MutationObserver(schedule);
      observer.observe(actors,{attributes:true,attributeFilter:['value']});
      signal.addEventListener('abort', () => observer.disconnect());
    }
    jQuery(form).on('change.sp', '#items :input,#service-levels :input,#linked_itilobjects :input',native);
    form.addEventListener('submit', e => {
      if (!update.hidden || (e.submitter && e.submitter !== update)) return;
      e.preventDefault();
      // GLPI clears all draft warnings on document-level submit, even when cancelled.
      e.stopPropagation();
      schedule();
    }, {signal});
    window.addEventListener('beforeunload', e => {
      if (card.isConnected && dirty()) { e.preventDefault(); e.returnValue = true; }
    }, {signal});
    signal.addEventListener('abort', () => clearTimeout(timer));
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
        const create = button(add.title || t("Add"),'dropdown-item sp-add-category');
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
          link.title = t("Details: ") + row.textContent.trim();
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

  return {arrange, saveDetails, styleDropdowns, requireReload, lockForReload, readyForReload};
};
