// Only a presentation hint. GLPI owns page membership, order and authorization.
(() => {
  'use strict';

  const storageKey = (root, user) => 'ticketworkspace.' + root + '.' + user + '.workGroup';

  // GLPI adapter: the applied form and visible ticket links are authoritative after AJAX.
  // Do not store search text, ticket content or a second set of search rules.
  function resultPage(output) {
    const native = output.querySelector('form.search-form-container[action]');
    if (!native) return;
    const applied = new URL(native.action).searchParams;
    const deleted = native.querySelector('input[type="hidden"][name="is_deleted"]');
    if (deleted) applied.set('is_deleted', deleted.value);
    const saved = Number(native.querySelector('input[name=savedsearches_id]')?.value || applied.get('savedsearches_id'));
    const ids = [...output.querySelectorAll('.sp-open-ticket [data-searchopt-content-id="1"] a[href*="/front/ticket.form.php?"]')]
      .map(link => Number(new URL(link.href).searchParams.get('id'))).filter(id => Number.isSafeInteger(id) && id > 0);
    return {applied, saved, ids};
  }

  function resultGroup({applied, saved}, context, searchGroups) {
    if (saved > 0) return searchGroups.get(saved);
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
      sessionStorage.removeItem(key);
      const page = resultPage(output);
      if (!page?.ids.length || page.ids.length > 100) return;
      const label = resultGroup(page, context, searchGroups);
      if (label) sessionStorage.setItem(key, JSON.stringify({viewKey: context.viewKey, label, ids: page.ids}));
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
