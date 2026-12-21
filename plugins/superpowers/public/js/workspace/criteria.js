// Worklist links use exactly the same scope and criteria as the overview.
window.SuperpowersTicketSearch = function (params, term, grouped) {
  'use strict';
  if (!grouped) {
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
};
