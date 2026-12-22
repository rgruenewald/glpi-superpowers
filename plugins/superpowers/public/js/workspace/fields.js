(window.SuperpowersDetails ??= {}).fields = function (dependencies) {
  'use strict';
  const {button, element, icon, overview, post, t} = dependencies;

  function transfer(data, host) {
    if (!data.transfer) return;
    const label = t("Move ticket to another entity");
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
      cancel.onclick = () => modal.close();
      modal.oncancel = e => { if (cancel.disabled) e.preventDefault(); };
      modal.onclose = () => { modal.remove(); launch.focus(); };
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
    signal.addEventListener('abort', () => {
      field.onblur = null;
      field.remove();
      subject.hidden = false;
      subject.onclick = subject.onkeydown = null;
      subject.removeAttribute('role');
      subject.removeAttribute('tabindex');
      subject.title = subject.textContent = data.name;
    });
    let value = data.name;
    subject.onclick = () => {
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
    return () => value;
  }

  // The page owns the request even if GLPI replaces its card before the response.
  let inFlight;
  async function saveDetails(card, data, status, signal) {
    const form = card.querySelector('.itil-right-side form');
    const update = card.querySelector('#right-actions [name=update]');
    if (!form || !data.revision || !update || !window.jQuery) return;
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
      if (error) {
        status.classList.add('text-danger');
        status.textContent = error;
        return;
      }
      status.textContent = t("Saved");
    }
    const keys = new Set([...Object.keys(data.layout.fields),'_actors']);
    const title = data.features?.title !== false && titleEditor(status.parentElement,data,() => run(),signal);
    const read = () => {
      const fields = Object.fromEntries([...new FormData(form)].filter(([k]) => keys.has(k)));
      if (title) fields.name = title();
      return fields;
    };
    let saved = read(), pending = false, timer, blocked = false;
    const launch = form.querySelector('.sp-transfer');
    const native = () => { update.hidden = false; update.classList.add('sp-extra-save'); };
    update.hidden = true;
    const claim = data.claim ? button(t("Assign to me"),'btn btn-sm btn-outline-primary mb-2') : null;
    if (claim) {
      claim.prepend(icon('user-plus'));
      claim.onclick = () => run(true);
      form.prepend(claim);
    }
    const run = async (take = false) => {
      if (pending || blocked || !card.isConnected) return;
      const current = read();
      const changes = Object.fromEntries(Object.entries(current).filter(([k,v]) => v !== saved[k]));
      if (take) {
        if (Object.keys(changes).length || !update.hidden) {
          status.textContent = t("Save your changes first.");
          return;
        }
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
        pending = false;
        inFlight = null;
        finish(blocked ? status.textContent : null);
        if (claim && !blocked) claim.disabled = false;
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

  return {arrange, saveDetails, styleDropdowns};
};
