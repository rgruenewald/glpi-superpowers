(() => {
  const root = document.querySelector('#sp-detail-settings');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = '1';
  // A fragment can name a disclosure itself or a control nested inside it.
  function revealFragment() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target || !root.closest('form')?.contains(target)) return;
    for (let node = target; node; node = node.parentElement) {
      if (node.tagName === 'DETAILS') node.open = true;
    }
    target.scrollIntoView();
  }
  window.addEventListener('hashchange', revealFragment);
  if (!document.querySelector('#superpowers-settings [role=alert][autofocus]')) revealFragment();
  const input = root.querySelector('[name=detail_layout]');
  const canvas = root.querySelector('.sp-layout-canvas');
  const layout = JSON.parse(input.value);
  const labels = JSON.parse(root.dataset.labels);
  const t = (en, de) => root.dataset.lang === 'de' ? de : en;
  const icons = {'item-main':'info-circle', actors:'users', items:'box', linked_itilobjects:'link', 'service-levels':'clock'};
  const examples = {
    status:t('New','Neu'), priority:t('Medium','Mittel'), itilcategories_id:'Intranet', type:t('Request','Anfrage'),
    entity:'Hamburg', urgency:t('Medium','Mittel'), impact:t('Low','Gering'), requesttypes_id:'Helpdesk',
    date:'18.12.2026 10:00', locations_id:t('Office','Büro'), actiontime:'00:15', externalid:'1234',
  };
  // Keep child values in the form while their parent is turned off.
  for (const [parent, children] of Object.entries({worklist:['recent','queue_search','queue_tools','group_name'], agenda:['agenda_open']})) {
    const control = root.querySelector('[data-option="'+parent+'"]');
    if (!control) continue;
    function update() {
      for (const key of children) {
        const label = root.querySelector('[data-option="'+key+'"]')?.closest('label');
        if (label) label.hidden = !control.checked;
      }
    }
    control.addEventListener('change',update);
    update();
  }
  let drag, moreOpen = false;
  function node(tag, classes, text) {
    const el = document.createElement(tag);
    el.className = classes;
    if (text) el.textContent = text;
    return el;
  }
  function icon(name) {
    const el = node('i','ti ti-' + name);
    el.setAttribute('aria-hidden','true');
    return el;
  }
  function action(label, glyph, click, text) {
    const button = node('button','btn btn-sm btn-ghost-secondary' + (text ? '' : ' btn-icon'));
    button.type = 'button';
    button.title = label;
    button.setAttribute('aria-label',label);
    button.append(icon(glyph));
    if (text) button.append(text);
    button.onclick = click;
    return button;
  }
  function commit(key) {
    input.value = JSON.stringify(layout);
    render();
    canvas.querySelector('[data-key="' + key + '"] button:not(:disabled)')?.focus({preventScroll:true});
    input.dispatchEvent(new Event('change',{bubbles:true}));
  }
  function move(part,key,target,after) {
    const keys = Object.keys(layout[part]).filter(k => k !== key);
    keys.splice(keys.indexOf(target) + Number(after),0,key);
    if (part === 'fields') layout.fields[key] = layout.fields[target];
    layout[part] = Object.fromEntries(keys.map(k => [k,layout[part][k]]));
    commit(key);
  }
  function controls(part,key,row) {
    const group = part === 'groups';
    const state = layout[part][key];
    const peers = Object.keys(layout[part]).filter(k => group ? layout.groups[k] !== 'hide' : layout.fields[k] === state);
    const index = peers.indexOf(key);
    row.dataset.key = key;
    row.classList.add('sp-layout-row');
    const grip = icon('grip-vertical');
    grip.draggable = true;
    grip.ondragstart = e => {
      drag = {part,key}; e.dataTransfer.setData('text/plain',key);
      e.dataTransfer.setDragImage(row,12,12);
    };
    grip.ondragend = () => { drag = null; };
    row.prepend(grip);
    row.ondragover = e => {
      if (drag?.part !== part) return;
      e.stopPropagation();
      if (drag.key !== key) e.preventDefault();
    };
    row.ondrop = e => {
      if (drag?.part !== part || drag.key === key) return;
      e.preventDefault(); e.stopPropagation();
      const rect = row.getBoundingClientRect();
      move(part,drag.key,key,e.clientY > rect.top + rect.height / 2);
      drag = null;
    };
    const change = mode => { layout[part][key] = mode; if (mode === 'more') moreOpen = true; commit(key); };
    if (!group) row.append(action((state === 'more' ? t('Show directly','Direkt anzeigen') : t('Move to more details','Unter Weitere Angaben anzeigen')) + ': ' + labels[key],
      state === 'more' ? 'pin' : 'pin-off', () => change(state === 'more' ? 'show' : 'more')));
    const up = action(t('Move up','Nach oben') + ': ' + labels[key], 'arrow-up', () => move(part,key,peers[index-1],false));
    const down = action(t('Move down','Nach unten') + ': ' + labels[key], 'arrow-down', () => move(part,key,peers[index+1],true));
    up.disabled = index === 0; down.disabled = index === peers.length - 1;
    row.append(up,down,action(t('Hide','Ausblenden') + ': ' + labels[key], 'eye-off', () => change('hide')));
  }
  function addHidden(parent,part) {
    const hidden = Object.keys(layout[part]).filter(key => layout[part][key] === 'hide');
    if (!hidden.length) return;
    const menu = node('details','sp-layout-add');
    const summary = node('summary','',part === 'groups' ? t('Add card','Kachel hinzufügen') : t('Add field','Feld hinzufügen'));
    menu.append(summary);
    for (const key of hidden) menu.append(action(labels[key],'plus',() => {
      layout[part][key] = part === 'groups' ? 'open' : 'show'; commit(key);
    },labels[key]));
    parent.append(menu);
  }
  function sample(label,value) {
    const line = node('div','sp-sample');
    line.append(node('span','sp-label',label),node('span','sp-value',value));
    return line;
  }
  function fields(card) {
    const more = node('details','sp-layout-more');
    more.open = moreOpen;
    more.ontoggle = () => { if (more.isConnected) moreOpen = more.open; };
    more.append(node('summary','',t('More details','Weitere Angaben')));
    for (const [key,state] of Object.entries(layout.fields)) {
      if (state === 'hide') continue;
      const row = sample(labels[key],examples[key]);
      controls('fields',key,row);
      (state === 'more' ? more : card).append(row);
    }
    if (more.children.length > 1) card.append(more);
    addHidden(card,'fields');
  }
  function render() {
    canvas.replaceChildren();
    for (const [key,state] of Object.entries(layout.groups)) {
      if (state === 'hide') continue;
      const card = node('div','sp-glass-tile card');
      const row = node('div','sp-layout-heading');
      const toggle = action(labels[key],icons[key],() => {
        layout.groups[key] = state === 'open' ? 'closed' : 'open'; commit(key);
      },labels[key]);
      toggle.append(icon(state === 'open' ? 'chevron-up' : 'chevron-down'));
      toggle.setAttribute('aria-expanded',state === 'open');
      row.append(toggle); controls('groups',key,row);
      card.append(row); canvas.append(card);
      if (state !== 'open') continue;
      if (key === 'item-main') fields(card);
      else if (key === 'actors') card.append(sample(t('Requester','Anforderer'),'Alex Beispiel'),sample(t('Observer','Beobachter'),'—'),sample(t('Assignee','Bearbeiter'),'Service Desk'));
      else card.append(sample(labels[key],{items:'Laptop',linked_itilobjects:'#123', 'service-levels':'8 h'}[key]));
    }
    addHidden(canvas,'groups');
  }
  render();
  const actions = root.querySelector('.sp-action-settings');
  const captions = {
    reply:t('Reply','Antworten'), note:t('Internal note','Interne Notiz'), task:t('Task','Aufgabe'),
    solution:t('Solution','Lösung'), document:t('Document','Dokument'), validation:t('Approval request','Genehmigungsanfrage'),
    alternative:t('Additional reply method','Zusätzlicher Antwortweg'),
  };
  for (const [key,mode] of Object.entries(layout.actions || {})) {
    const row = node('label','sp-placement');
    const select = node('select','form-select form-select-sm');
    const preview = node('span','sp-ticket-example');
    preview.setAttribute('aria-hidden','true');
    const glyphs = {reply:'arrow-back-up', note:'lock', task:'list-check', solution:'check', document:'paperclip', validation:'thumb-up', alternative:'arrows-exchange'};
    function illustrate() {
      preview.dataset.placement = select.value;
      const bar = node('span','d-flex align-items-center gap-2');
      const action = node('b','',captions[key]);
      action.prepend(icon(glyphs[key]), ' ');
      bar.append(icon('plus'), icon('message'));
      if (select.value === 'bar') bar.append(action);
      bar.append(icon('dots'));
      preview.replaceChildren(bar);
      if (select.value !== 'bar') preview.append(action);
    }
    for (const [value,text] of [['bar',t('Action bar','Aktionsleiste')],['menu',t('More (…)','Mehr (…)')],['hide',t('Hidden','Ausgeblendet')]]) {
      select.add(new Option(text,value,false,value === mode));
    }
    select.onchange = () => {
      illustrate();
      layout.actions[key] = select.value;
      input.value = JSON.stringify(layout);
      input.dispatchEvent(new Event('change',{bubbles:true}));
    };
    illustrate();
    row.append(preview,node('span','fw-semibold',captions[key]),select);
    actions.append(row);
  }
})();
