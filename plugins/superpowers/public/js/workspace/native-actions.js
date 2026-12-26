(window.SuperpowersOverview ??= {}).nativeActions = function (dependencies) {
  'use strict';
  const {root, t, button, element} = dependencies;

  // GLPI 12 Ticket massive actions, actor roles and search option IDs.
  const presets = new Map([
    ['assign', ['Ticket:add_actor', 'actortype', '2']],
    ['observer', ['Ticket:add_actor', 'actortype', '3']],
    ['category', ['MassiveAction:update', 'id_field', 'Ticket:7']],
    ['priority', ['MassiveAction:update', 'id_field', 'Ticket:3']],
    ['status', ['MassiveAction:update', 'id_field', 'Ticket:12']],
    ['link', ['CommonITILObject_CommonITILObject:add', 'itemtype_2', 'Ticket']],
    ['merge', ['Ticket:merge_as_followup']],
    ['trash', ['MassiveAction:delete']],
    ['native', []],
  ]);

  // GLPI may repeat hidden fields in nested subforms. Reject extra or missing IDs.
  function matchesSelection(data, tickets) {
    const seen = new Set();
    for (const [name, value] of data) {
      if (!/^(initial_items|items)\[/.test(name)) continue;
      if (!tickets.has(value)) return false;
      if (name === 'items[Ticket][' + value + ']') seen.add(value);
      else if (name !== 'initial_items[Ticket][' + value + ']') return false;
    }
    return seen.size === tickets.size;
  }

  return async function ({ids, action, anchor, label}) {
    const $ = window.jQuery;
    if (!$ || !window.bootstrap?.Modal || !presets.has(action) || !Array.isArray(ids)
      || !ids.length || !ids.every(id => Number.isSafeInteger(id) && id > 0)
      || document.querySelector('#sp-native-actions')) return false;
    const tickets = new Set(ids.map(String));
    const [operation, field, value] = presets.get(action);
    const modal = element('div', 'modal');
    modal.id = 'sp-native-actions';
    modal.tabIndex = -1;
    const compact = ['status','priority','category','assign','observer','trash'].includes(action);
    const dialog = element('div', 'modal-dialog modal-dialog-scrollable' + (compact ? '' : ' modal-lg'));
    if (operation) modal.classList.add('sp-preset-action');
    const content = element('div', 'modal-content');
    const header = element('div', 'modal-header');
    const title = element('h2', 'modal-title', t("Affected tickets") + ': ' + tickets.size);
    title.id = 'sp-native-actions-title';
    modal.setAttribute('aria-labelledby', title.id);
    if (label) title.textContent = label + ' · ' + title.textContent;
    const cancel = button(t("Cancel"), 'btn ms-auto');
    const body = element('div', 'modal-body');
    const panel = element('div', 'text-center');
    panel.append(element('div', 'spinner-border'));
    header.append(title, cancel);
    body.append(element('p', 'text-break', '#' + [...tickets].join(', #')), panel);
    content.append(header, body);
    dialog.append(content);
    modal.append(dialog);
    document.body.append(modal);
    const instance = new window.bootstrap.Modal(modal);
    let closed = false;
    let timer;
    // Show all native choices at once. GLPI's preselected value is not the current ticket value.
    let picked = null;
    let choiceField;
    const choiceName = action === 'category' ? 'itilcategories_id' : action;
    const requiresChoice = ['status','priority','category'].includes(action);
    function validChoice(form, data) {
      if (!requiresChoice) return true;
      return picked !== null && choiceField?.form === form && !choiceField.multiple
        && !choiceField.matches(':disabled') && choiceField.value === picked
        && choiceField.selectedOptions[0]?.matches(':enabled')
        && data.getAll(choiceName).length === 1 && data.get(choiceName) === picked;
    }
    const choices = new MutationObserver(() => {
      if (action === 'category') {
        const field = panel.querySelector('select[name="itilcategories_id"]');
        if (!field || field.multiple || field.matches(':disabled')) return;
        choiceField = field;
        choices.disconnect();
        const submit = panel.querySelector('[type=submit]');
        if (submit) submit.disabled = true;
        $(field).on('change', () => {
          picked = /^[1-9]\d*$/.test(field.value) ? field.value : null;
          if (submit) submit.disabled = !picked;
        });
        return;
      }
      const input = panel.querySelector('select[name="' + action + '"]');
      if (!input || input.multiple || input.disabled || !input.options.length) return;
      choices.disconnect();
      const list = element('div','d-flex flex-wrap gap-2 justify-content-center');
      for (const option of input.options) {
        if (option.matches(':disabled') || !/^[1-9]\d*$/.test(option.value)) continue;
        const pick = button(option.textContent.trim(),'btn');
        const classes = action === 'status' && dependencies.context?.quick.statusClasses?.[option.value];
        if (classes) {
          const mark = element('i', classes + ' me-1');
          mark.setAttribute('aria-hidden','true');
          pick.prepend(mark);
        }
        pick.setAttribute('aria-pressed','false');
        pick.onclick = () => {
          picked = option.value;
          $(input).val(picked).trigger('change');
          for (const sibling of list.children) {
            sibling.classList.toggle('btn-primary',sibling === pick);
            sibling.setAttribute('aria-pressed',String(sibling === pick));
          }
          panel.querySelectorAll('[type=submit]').forEach(node => { node.disabled = false; });
        };
        list.append(pick);
      }
      if (!list.childElementCount) return;
      choiceField = input;
      input.classList.add('sp-locked-choice');
      input.before(list);
      panel.querySelectorAll('[type=submit]').forEach(node => { node.disabled = true; });
    });
    // Track the actual GLPI target control, not just the preset role or operation.
    const chosen = new WeakMap();
    $(panel).on('change input', 'select, input:not([type=hidden])', function () {
      chosen.set(this, this.value);
    });
    function validTarget(form, data) {
      const control = (name, explicit = false) => {
        const node = form.elements.namedItem(name);
        if (!(node instanceof HTMLSelectElement || node instanceof HTMLInputElement)
          || node.type === 'hidden' || node.multiple || node.matches(':disabled')
          || node.selectedOptions?.[0]?.matches(':disabled') || data.getAll(name).length !== 1
          || data.get(name) !== node.value || (explicit && chosen.get(node) !== node.value)) return null;
        return node.value;
      };
      if (action === 'merge' || action === 'link') {
        const id = control(action === 'merge' ? '_mergeticket' : 'items_id_2', true);
        if (!/^[1-9]\d*$/.test(id) || tickets.has(id)) return false;
        if (action === 'merge') return true;
        // dropdownLinks initializes LINK_TO (1) before Select2 is ready.
        const kind = control('link');
        return !!kind && kind === (chosen.get(form.elements.namedItem('link')) ?? '1');
      }
      if (action !== 'assign' && action !== 'observer') return true;
      const prefix = '_itil_' + action;
      const type = control(prefix + '[_type]');
      if (!['user','group','supplier'].includes(type) || (type === 'supplier' && action !== 'assign')) return false;
      const idName = prefix + '[' + type + 's_id]';
      const email = prefix + '[alternative_email]';
      if (data.get(email) && (type !== 'user' || !control(email, true)?.trim())) return false;
      const allowed = [idName, prefix + '[_type]', prefix + '[use_notification]', email];
      for (const name of data.keys()) {
        if (name.startsWith('_itil_') && (!allowed.includes(name) || data.getAll(name).length !== 1)) return false;
      }
      if (/^[1-9]\d*$/.test(control(idName, true))) return true;
      return action === 'observer' && type === 'user' && control(idName) === '0'
        && !!control(email, true)?.trim();
    }
    const observer = new MutationObserver(prepare);
    function stop() {
      observer.disconnect();
      clearTimeout(timer);
    }
    function fail() {
      stop();
      choices.disconnect();
      if (closed) return;
      const message = element('div', 'alert alert-warning', t("GLPI could not load this action for the selected tickets."));
      message.setAttribute('role', 'alert');
      $(panel).empty().append(message);
    }
    function choose(select, choice) {
      const option = [...select.options].find(item => item.value === choice && !item.disabled);
      if (!option) return fail();
      // Ajax::updateItemOnSelectEvent registers its handlers on jQuery ready.
      $(function () {
        if (closed || !panel.contains(select)) return;
        select.classList.add('sp-locked-choice');
        if (select.name === 'id_field') select.closest('table')?.classList.add('sp-field-choice');
        select.replaceChildren(option);
        $(select).val(choice).trigger('change');
      });
    }
    function prepare() {
      const select = panel.querySelector('select[name="' + field + '"]');
      if (select) {
        stop();
        choose(select, value);
      } else if (panel.querySelector('.alert')) fail();
    }
    cancel.addEventListener('click', () => instance.hide());
    modal.addEventListener('hidden.bs.modal', () => {
      closed = true;
      choices.disconnect();
      stop();
      instance.dispose();
      $(modal).remove();
      anchor?.focus({preventScroll: true});
    }, {once: true});
    instance.show();
    try {
      // Never serialize the search form or touch its checkboxes. GLPI builds
      // the permitted actions, dependent controls, CSRF token and final POST.
      const fields = Object.fromEntries([...tickets].map(id => ['item[Ticket][' + id + ']', 1]));
      const html = await $.post(root + '/ajax/massiveaction.php', fields, null, 'html');
      if (closed) return false;
      if (!html.includes('/front/massiveaction.php')) {
        fail();
        return false;
      }
      // Like GLPI's jQuery .load(), run the native dropdown initializers.
      $(panel).html(html);
      const select = panel.querySelector('select[name="massiveaction"]');
      const form = select?.form;
      if (!form || form.method !== 'post' || form.getAttribute('action') !== root + '/front/massiveaction.php') {
        fail();
        return false;
      }
      form.addEventListener('submit', event => {
        // GLPI names its submit button "massiveaction" too (localized caption).
        const submitter = event.submitter;
        const data = new FormData(form, submitter?.name === 'massiveaction' ? null : submitter ?? null);
        // GLPI may repeat hidden controls. PHP uses the last scalar, not the first.
        const matches = (name, expected) => {
          const values = data.getAll(name);
          return values.length > 0 && values.every(entry => entry === expected);
        };
        const [processor, ...parts] = select.value.split(':');
        const indexes = data.getAll('search_options[Ticket]');
        if (!validTarget(form, data) || !validChoice(form, data)
          || (requiresChoice && (!matches('field', choiceName) || indexes.length !== 1 || 'Ticket:' + indexes[0] !== value))
          || !matchesSelection(data, tickets)
          || !matches('massiveaction', select.value) || !matches('processor', processor)
          || !parts.length || !matches('action', parts.join(':'))
          || (operation && select.value !== operation) || (field && !matches(field, value))) {
          event.preventDefault();
          event.stopImmediatePropagation();
          fail();
        }
      }, true);
      if (requiresChoice) choices.observe(panel, {childList:true, subtree:true});
      if (field) {
        observer.observe(panel, {childList: true, subtree: true});
        timer = setTimeout(fail, 15000);
      }
      if (operation) choose(select, operation);
      return true;
    } catch {
      fail();
      return false;
    }
  };
};
