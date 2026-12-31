// Shared by the list and the ticket form, independently of list controls.
(() => {
  'use strict';
  if (!window.document?.querySelector('meta[name="ticketworkspace-overview"]')) return;
  const t = window.SuperpowersTranslate || (text => text);
  const root = window.CFG_GLPI?.root_doc || '';
  function labelNewTicket() {
    for (const link of document.querySelectorAll('a.btn-primary:has(> .ti-plus)')) {
      if (link.getAttribute('href') !== root + '/front/ticket.form.php') continue;
      const labels = link.querySelectorAll(':scope > span:is([aria-hidden=true], .visually-hidden)');
      if (!labels.length || [...labels].some(label => label.childElementCount)) continue;
      link.classList.add('sp-new');
      link.setAttribute('aria-label', t("New ticket"));
      link.setAttribute('data-bs-original-title', t("New ticket"));
      if (link.title) link.title = t("New ticket");
      labels.forEach(label => label.remove());
      const title = document.createElement('strong');
      title.textContent = t("New ticket");
      link.append(title);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', labelNewTicket, {once:true});
  else labelNewTicket();
})();

// Only a presentation hint. GLPI owns page membership, order and authorization.
(() => {
  'use strict';

  const storageKey = (root, user) => 'ticketworkspace.' + root + '.' + user + '.workGroup';

  // GLPI adapter: the applied form and visible ticket links are authoritative after AJAX.
  // Do not store search text, ticket content or a second set of search rules.
  const pages = new WeakMap();
  function resultPage(output) {
    const native = output.querySelector('form.search-form-container[action]');
    if (!native) return;
    const deleted = native.querySelector('input[type="hidden"][name="is_deleted"]')?.value;
    const selection = native.querySelector('input[name=savedsearches_id]')?.value;
    const links = output.querySelectorAll('.sp-open-ticket [data-searchopt-content-id="1"] a[href*="/front/ticket.form.php?"]');
    if (!links.length || links.length > 100) return;
    // Rows may move or disappear without replacement of the native form.
    const previous = pages.get(native);
    const action = native.action;
    const hrefs = Array.from(links, link => link.href);
    if (previous?.action === action && previous.deleted === deleted && previous.selection === selection
      && previous.hrefs.length === hrefs.length && hrefs.every((href, i) => href === previous.hrefs[i])) return previous;
    const applied = new URL(action).searchParams;
    if (deleted !== undefined) applied.set('is_deleted', deleted);
    const saved = Number(selection || applied.get('savedsearches_id'));
    const ids = hrefs.map(href => Number(new URL(href).searchParams.get('id'))).filter(id => Number.isSafeInteger(id) && id > 0);
    const page = {action, deleted, selection, hrefs, applied, saved, ids};
    pages.set(native, page);
    return page;
  }

  function resultGroup({applied}, context) {
    if (applied.get('is_deleted') === '1') return;
    const signature = params => {
      if (params.get('criteria[0][link]') === 'AND') params.delete('criteria[0][link]');
      const fields = new URLSearchParams();
      for (const [key, value] of params) {
        if (/^(meta)?criteria\[/.test(key)) fields.append(key, value);
      }
      fields.sort();
      return fields.toString();
    };
    const key = signature(applied);
    return Object.values(context.standards || {}).find(preset =>
      signature(new URLSearchParams(preset.query)) === key)?.group;
  }

  function remember(output, context, searchGroups, root) {
    if (!context.viewKey) return;
    const key = storageKey(root, context.user);
    try {
      const page = resultPage(output);
      // Saved group names can arrive late with the GLPI sidebar.
      const label = page?.ids.length && (page.saved > 0 ? searchGroups.get(page.saved)
        : (page.preset ??= resultGroup(page, context) || ''));
      const value = label ? JSON.stringify({viewKey: context.viewKey, label, ids: page.ids}) : null;
      if (sessionStorage.getItem(key) === value) return;
      if (value) sessionStorage.setItem(key, value);
      else sessionStorage.removeItem(key);
    } catch { /* The worklist can always use its generic heading. */ }
  }

  function heading(data, result) {
    if (!data.viewKey || data.viewKey !== result.viewKey || data.features?.group_name === false) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey(data.root, data.user)));
      if (saved?.viewKey !== data.viewKey || typeof saved.label !== 'string' || !Array.isArray(saved.ids)) return;
      // A second tab may have replaced GLPI's session list, even with an overlapping set.
      if (!result.page.some(row => row.id === data.id) || saved.ids.length !== result.page.length) return;
      if (result.page.every((row, i) => row.id === saved.ids[i])) return saved.label;
    } catch { /* Missing or disabled storage is fine. */ }
  }

  window.SuperpowersView = Object.freeze({remember, heading});
})();
