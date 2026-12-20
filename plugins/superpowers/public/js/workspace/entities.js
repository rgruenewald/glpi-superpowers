(window.SuperpowersOverview ??= {}).entities = function (dependencies) {
  'use strict';
  const {advancedRules, choice, clearChoice, listMenu, menuSearch, alphabet,
    button, context, element, root, t} = dependencies;

  let entityApp;
  let entityFailed = false;
  let waitingForEntity = true;
  async function changeEntity(id, recursive = false, target = null) {
    try {
      const response = await fetch(root + '/Session/ChangeEntity', {
        method: 'POST', headers: {'X-Requested-With': 'XMLHttpRequest'},
        body: new URLSearchParams(id === null ? {full_structure: 'true'} : {id, is_recursive: String(recursive)}),
      });
      if (!response.ok || response.redirected) throw new Error('Entity change failed');
      if (target) location.assign(target);
      else location.reload();
    } catch {
      window.glpi_toast_error?.(t('Could not change entity.', 'Einheit konnte nicht gewechselt werden.'));
    }
  }

  function entityMenu(wrapper) {
    const original = wrapper.querySelector('.entity-dropdown-toggle');
    if (!original || !window.bootstrap?.Dropdown) return;
    const all = t('All entities', 'Alle Einheiten');
    const controls = listMenu(wrapper, 'entities', 'stack', context.entity, t('Entity', 'Einheit'));
    const {trigger, list} = controls;
    const filter = menuSearch(controls, t('Find entity', 'Einheit finden'));
    trigger.title = context.entityTitle || context.entity;
    wrapper.classList.add('sp-entity-native');
    if (!context.all) clearChoice(controls, t('Reset entity', 'Einheit zurücksetzen'), () => changeEntity(null));
    advancedRules(controls, original, t('Advanced entity selection', 'Erweiterte Einheitenauswahl'));
    let loading = false;
    trigger.addEventListener('show.bs.dropdown', async () => {
      if (loading || list.querySelector('button')) return;
      loading = true;
      list.textContent = t('Loading …', 'Laden …');
      try {
        const response = await fetch(root + '/ajax/entitytreesons.php', {headers: {'X-Requested-With': 'XMLHttpRequest'}});
        if (!response.ok) throw new Error('Entity list unavailable');
        const tree = await response.json();
        const branch = (nodes, path) => {
          const children = element('ul', 'sp-entity-branch');
          for (const node of [...nodes].sort((a, b) => alphabet.compare(a.label, b.label))) {
            const full = [...path, node.label];
            const row = element('li', '');
            const item = choice(row, node.children?.length ? 'building-community' : 'building', node.label,
              () => changeEntity(node.key), !context.all && node.selected ? 'check' : '');
            item.title = full.join(' › ');
            item.disabled = !Number.isInteger(node.key) || node.key < 0;
            if (node.children?.length) row.append(branch(node.children, full));
            children.append(row);
          }
          return children;
        };
        list.replaceChildren();
        choice(list, 'stack', all, () => changeEntity(null), context.all ? 'check' : '');
        list.append(branch(tree, []));
        filter();
      } catch {
        list.textContent = t('Use advanced entity selection.', 'Bitte erweiterte Einheitenauswahl verwenden.');
      } finally {
        loading = false;
      }
    });
  }

  function mountEntity(controls) {
    if (!context.multiple || entityFailed) return;
    const target = controls.querySelector('.primary-controls');
    const component = window.Vue?.components?.['EntitySelector/EntitySelector']?.component;
    if (!target || target.querySelector('.sp-entity-quick')) return;
    if (!component || typeof window.Vue?.createApp !== 'function') {
      if (waitingForEntity) target.classList.add('sp-entity-pending');
      return;
    }
    target.classList.remove('sp-entity-pending');
    const wrapper = element('div', 'dropdown sp-entity-quick me-1 me-xl-2');
    target.prepend(wrapper);
    try {
      entityApp?.unmount();
      entityApp = window.Vue.createApp(component, {
        current_entity: context.entityTitle || context.entity,
        current_entity_short: context.entity,
      });
      entityApp.mount(wrapper);
    } catch {
      wrapper.remove();
      entityApp = null;
      entityFailed = true;
      return;
    }
    if (wrapper.querySelector('.entity-dropdown-toggle')) prepareEntity(wrapper);
    else {
      const ready = new MutationObserver(() => {
        if (!wrapper.querySelector('.entity-dropdown-toggle')) return;
        ready.disconnect();
        if (wrapper.isConnected) prepareEntity(wrapper);
      });
      ready.observe(wrapper, {childList: true, subtree: true});
    }
  }

  function prepareEntity(wrapper) {
    entityMenu(wrapper);
    // Im Suchformular dürfen die Vue-Schaltflächen keine Ticketsuche absenden.
    wrapper.querySelectorAll('button').forEach(control => { control.type = 'button'; });
    wrapper.querySelector('input')?.setAttribute('form', 'sp-entity-only');
    wrapper.addEventListener('keydown', event => {
      if (event.key === 'Enter' && event.target.matches('input')) event.preventDefault();
    });
  }

  function waitForEntity(output) {
    // Vue kann auch nach DOMContentLoaded initialisiert werden.
    if (context.multiple && !entityFailed && !output.querySelector('.sp-entity-quick')) {
      const attach = () => {
        const controls = output.querySelector('.search-controls');
        if (controls && !entityApp && !entityFailed) mountEntity(controls);
        if (entityApp || entityFailed) clearInterval(retry);
      };
      const retry = setInterval(attach, 200);
      document.addEventListener('DOMContentLoaded', attach, {once: true});
      setTimeout(() => {
        clearInterval(retry);
        waitingForEntity = false;
        output.querySelector('.sp-entity-pending')?.classList.remove('sp-entity-pending');
      }, 10000);
    }
  }

  return {changeEntity, mountEntity, waitForEntity};
};
