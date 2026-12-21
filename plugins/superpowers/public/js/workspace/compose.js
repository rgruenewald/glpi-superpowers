(window.SuperpowersDetails ??= {}).compose = function (dependencies) {
  'use strict';
  const {button, context, element, icon, small, t} = dependencies;

  function previewText(html) {
    const template = document.createElement('template');
    template.innerHTML = html || '';
    template.content.querySelectorAll('script,style').forEach(node => node.remove());
    template.content.querySelectorAll('br,p,li,div,h1,h2,h3,h4,h5,h6,tr').forEach(node => node.after(String.fromCharCode(10)));
    return template.content.textContent.trim() || t('Preview unavailable','Vorschau nicht verfügbar');
  }

  // Use GLPI's authorized sources; never render markup returned by a search.
  function templatePage(select, term, page, signal) {
    return new Promise((resolve,reject) => {
      const adapter = window.jQuery(select).data('select2').dataAdapter;
      signal.addEventListener('abort',() => reject(signal.reason),{once:true});
      adapter.query({term,page},data => {
        const items = [];
        function collect(rows, group = '') {
          for (const row of rows) {
            if (row.disabled) continue;
            if (row.children?.length) collect(row.children,row.text);
            else if (Number(row.id) > 0) items.push({id:row.id,title:row.text,group});
          }
        }
        collect(data.results || []);
        resolve({items,next:data.pagination?.more ? page+1 : null});
      });
    });
  }

  const xhr = {'X-Requested-With':'XMLHttpRequest'};
  async function articles(term, start, signal) {
    const {root,id} = context();
    const query = new URLSearchParams({contains:term,start,ajax_reload:1});
    const res = await fetch(root+'/Knowbase/KnowbaseItem/Search/Ticket/'+id+'?'+query,
      {headers:xhr,redirect:'error',cache:'no-store',signal});
    if (!res.ok) throw Error();
    const html = document.createElement('template');
    html.innerHTML = await res.text();
    const card = html.content.querySelector('.search-card');
    if (!card) throw Error();
    const items = [];
    for (const row of card.querySelectorAll('.list-group-item[data-knowbaseitem-id]')) {
      const id = Number(row.dataset.knowbaseitemId);
      if (Number.isSafeInteger(id) && id > 0 && row.querySelector('.use-knowbaseitem')) {
        items.push({id,title:row.querySelector('.fs-2').textContent.trim(),group:row.querySelector('.visually-hidden')?.textContent});
      }
    }
    const next = [...card.querySelectorAll('.search-pager [data-start]')].map(a=>Number(a.dataset.start))
      .filter(n=>n>start).sort((a,b)=>a-b)[0];
    return {items,next};
  }

  // Keep the search mounted while editing. Only the explicit save action writes to GLPI.
  function authoring({dialog, heading, close, mail, panel, sources, target, status, search, reset}) {
    if (!mail.action || !context().user) return {};
    const request = async values => {
      const response = await fetch(new URL('library.php',mail.action), {
        method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),
        headers:{'X-Requested-With':'XMLHttpRequest','X-Glpi-Csrf-Token':mail.dataset.ajaxCsrf},
        body:new URLSearchParams({id:context().id,user:context().user,...values}),
      });
      if (!response.ok) throw Error();
      return response.json();
    };
    const names = {
      answer:t('Answer template','Antwortvorlage'), solution:t('Solution template','Lösungsvorlage'),
      kb:t('Knowledge article','Wissensartikel'), report:t('Report an error','Fehler melden'),
    };
    const original = heading.firstChild.textContent;
    const tools = element('div','sp-new-tools');
    const add = button(t('New','Neu'),'btn btn-sm');
    const privateNote = panel.dataset.superpowersPanel === 'internal_note';
    const source = privateNote ? t('From current private note','Aus aktueller interner Notiz')
      : t('From current reply','Aus aktueller Antwort');
    const reuse = button(source,'btn btn-sm');
    const drafts = [
      [t('Selection','Markierung'),target.selection],
      [privateNote ? t('Entire private note','Ganze interne Notiz') : t('Entire reply','Ganze Antwort'),target.draft],
    ].filter(([,value]) => value);
    const menu = element('div','sp-new-menu');
    tools.hidden = menu.hidden = true;
    tools.append(add);
    if (drafts.length) tools.append(reuse);
    tools.append(menu);
    close.before(tools);
    let options, editing, pending, editor, initial, ready, opener, allowed = [];
    function hideMenu() {
      menu.hidden = true;
      opener?.setAttribute('aria-expanded','false');
      opener = null;
    }
    dialog.addEventListener('click',e=>{ if (!tools.contains(e.target)) hideMenu(); });
    function configure(trigger, label, groups) {
      trigger.replaceChildren(label);
      if (trigger === add) trigger.prepend(icon('plus'));
      if (allowed.length === 1 && groups.length === 1) {
        trigger.removeAttribute('aria-expanded');
        trigger.onclick = () => start(allowed[0],null,groups[0][1]);
        return;
      }
      trigger.append(icon('chevron-down'));
      trigger.setAttribute('aria-expanded','false');
      trigger.onclick = () => {
        const toggle = opener === trigger;
        hideMenu();
        if (toggle) return;
        opener = trigger;
        menu.replaceChildren();
        for (const [name,value] of groups) {
          const group = element('div','');
          if (groups.length > 1) {
            group.setAttribute('role','group');
            group.setAttribute('aria-label',name);
            if (allowed.length > 1) group.append(element('div','dropdown-header',name));
          }
          for (const kind of allowed) {
            const choice = button(allowed.length === 1 ? name : names[kind],'dropdown-item');
            choice.onclick = () => start(kind,null,value);
            group.append(choice);
          }
          menu.append(group);
        }
        trigger.setAttribute('aria-expanded','true');
        menu.hidden = false;
        menu.scrollTop = 0;
        menu.querySelector('button').focus({preventScroll:true});
      };
    }
    function refresh() {
      tools.hidden = true;
      ready = request({action:'options'}).then(data=>{
        options = data;
        allowed = data.types.filter(kind => kind === 'kb' ? sources.some(s=>s.kind==='kb')
          : data.entities.length && sources.some(s=>s.kind===kind));
        tools.hidden = !allowed.length || !!editing;
        configure(add,allowed.length === 1 ? names[allowed[0]] : t('New','Neu'),[['','']]);
        if (drafts.length) configure(reuse,source,drafts);
        return true;
      }).catch(()=>false);
    }
    refresh();
    function leave(force = false) {
      if (pending) return;
      if (!force && editing && (editing.querySelector('input')?.value || editor?.getContent() !== initial)
          && !confirm(t('Discard your changes?','Eingaben verwerfen?'))) return;
      editor?.remove();
      editor = null;
      editing?.remove();
      editing = null;
      dialog.classList.remove('sp-creating');
      heading.firstChild.textContent = original;
      tools.hidden = !allowed.length;
      search.focus();
    }
    function start(kind, article, seed = '') {
      if (editing || !options) return;
      if (seed && privateNote && !confirm(t('Use private text? Check for confidential information before saving.',
        'Privaten Text übernehmen? Vor dem Speichern auf vertrauliche Angaben prüfen.'))) return;
      hideMenu();
      tools.hidden = true;
      const report = kind === 'report';
      const template = kind === 'answer' || kind === 'solution';
      const form = editing = element('div','sp-author');
      dialog.classList.add('sp-creating');
      heading.firstChild.textContent = report ? names.report : t('New: ','Neu: ')+names[kind];
      const field = (label,control) => {
        const wrap = element('label','form-label',label);
        wrap.append(control);
        form.append(wrap);
      };
      const entity = element('select','form-select');
      if (template) {
        for (const row of options.entities) entity.add(new Option(row.name,row.id));
        entity.value = String(options.entity);
        field(t('Entity','Einheit'),entity);
      }
      const title = element('input','form-control');
      title.maxLength = 200;
      if (!report) field(t('Title','Titel'),title);
      else form.append(element('strong','',article.title));
      if (!template) form.append(element('div','text-secondary',report
        ? t('Saved as an article comment, visible to readers with comment access.','Wird als Artikelkommentar gespeichert, sichtbar für Leser mit Kommentarrecht.')
        : t('Unpublished, without a target audience. Not an FAQ.','Unveröffentlicht, ohne Zielgruppe. Kein FAQ-Eintrag.')));
      const text = element('textarea','form-control');
      text.setAttribute('aria-label',t('Text','Text'));
      const warning = element('div','text-danger');
      warning.setAttribute('role','alert');
      const actions = element('div','d-flex flex-wrap gap-2 justify-content-end');
      const back = button(t('Back to search','Zurück zur Suche'),'btn me-auto');
      back.onclick = () => leave();
      const save = button(report ? t('Save comment','Kommentar speichern') : template ? t('Save','Speichern')
        : t('Save unpublished','Unveröffentlicht speichern'),'btn '+(template && !seed?'':'btn-primary'));
      const apply = button(t('Save and insert','Speichern und einfügen'),'btn btn-primary');
      actions.append(back,save);
      if (template && !seed) actions.append(apply);
      form.append(text,warning,actions);
      dialog.append(form);
      const lock = value => {save.disabled = apply.disabled = value;};
      lock(true);
      if (!report) title.focus();
      window.tinymce.init({...target.appearance,target:text,menubar:false,statusbar:false,branding:false,height:215,
        toolbar:'undo redo | bold italic underline | bullist numlist',plugins:'lists',paste_as_text:true,
        valid_elements:'p,br,strong/b,em/i,u,ul,ol,li,blockquote',
        setup(instance) {
          instance.on('init',()=>{
            if (form !== editing || !dialog.open) { instance.remove(); return; }
            editor = instance;
            if (seed) {
              const plain = element('div','',seed);
              editor.setContent(plain.innerHTML.replaceAll('\n', '<br>'));
            }
            initial = editor.getContent();
            lock(false);
            if (report) editor.focus();
          });
        },
      }).catch(()=>{ warning.textContent = t('Editor unavailable','Editor nicht verfügbar'); });
      async function submit(insert) {
        if (pending || !editor || save.disabled) return;
        if ((!report && !title.value.trim()) || (template && !entity.value) || !editor.getContent({format:'text'}).trim()) {
          warning.textContent = t('Complete all fields.','Bitte alle Felder ausfüllen.');
          return;
        }
        pending = true;
        lock(true);
        form.inert = true;
        close.disabled = true;
        let saved;
        try {
          saved = await request({action:kind,key:options.key,title:title.value,entity:entity.value,
            article:article?.id || '',text:editor.getContent()});
        } catch {
          warning.textContent = t('Save not confirmed. Check GLPI before trying again.',
            'Speichern nicht bestätigt. Bitte zuerst in GLPI prüfen.');
        } finally {
          pending = false;
          close.disabled = form.inert = false;
        }
        if (!saved) return;
        if (!saved.saved) {
          warning.textContent = t('Not saved. Check title and text.','Nicht gespeichert. Titel und Text prüfen.');
          refresh();
          if (await ready) lock(false);
          return;
        }
        if (insert) {
          pending = form.inert = close.disabled = true;
          let inserted = false;
          try {
            const html = await mail.superpowersPreviewTemplate(saved.id,kind,AbortSignal.timeout(10000));
            if (typeof html === 'string' && html.trim()) inserted = await target(html);
          } catch { /* A rendering failure must never repeat the write or insert raw placeholders. */ }
          pending = form.inert = close.disabled = false;
          leave(true);
          if (inserted) { dialog.close(); return; }
          status.textContent = t('Saved but not inserted. Check your reply.','Gespeichert, aber nicht eingefügt. Antwort prüfen.');
        } else {
          leave(true);
          if (template) reset();
          confirmation.textContent = report ? t('Comment saved.','Kommentar gespeichert.')
            : template ? t('Template saved.','Vorlage gespeichert.') : t('Saved unpublished.','Unveröffentlicht gespeichert.');
          if (saved.url) confirmation.append(' ',link(saved.url,t('Open article','Artikel öffnen')));
        }
        refresh();
      }
      save.onclick = () => submit(false);
      apply.onclick = () => submit(true);
    }
    const confirmation = element('span','sp-saved');
    confirmation.setAttribute('role','status');
    status.after(confirmation);
    function link(url,label) {
      const a = element('a','',label);
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      return a;
    }
    async function articleTools(item,pane) {
      try {
        const data = await request({action:'article',article:item.id});
        if (!pane.isConnected) return;
        if (data.edit) pane.append(link(data.edit,t('Edit article ↗','Artikel bearbeiten ↗')));
        if (data.report && await ready) {
          const report = button(names.report,'btn btn-sm');
          report.onclick = () => start('report',item);
          pane.append(report);
        }
      } catch { /* No author actions without confirmed access. */ }
    }
    return {articleTools, escape() {
      if (editing) { leave(); return true; }
      if (opener) { opener.focus(); hideMenu(); return true; }
      return false;
    }, busy:()=>!!editing || !!opener, destroy:()=>editor?.remove()};
  }

  function contentPicker(tools, mail, kb) {
    const panel = tools.closest('[data-superpowers-panel]');
    if (!panel) return;
    const menu = tools.querySelector('.superpowers-tools');
    const label = t('Templates & knowledge','Vorlagen & Wissen');
    const trigger = button(label,'btn btn-sm sp-content-picker');
    trigger.prepend(icon('books'));
    trigger.setAttribute('aria-haspopup','dialog');
    const sources = [];
    for (const select of menu?.querySelectorAll('select:not(:disabled)') || []) {
      // The other delivery mode is initially hidden, not unavailable.
      if (menu.contains(select.closest('[hidden]'))) continue;
      const solution = select.name === 'solutiontemplates_id';
      if (!solution && select.name !== 'itilfollowuptemplates_id') continue;
      sources.push({name:solution ? t('Solution templates','Lösungsvorlagen') : t('Answer templates','Antwortvorlagen'),
        kind:solution ? 'solution':'answer',
        first:1,query:(term,page,signal) => templatePage(select,term,page,signal)});
    }
    if (kb && !kb.disabled && !kb.hidden) sources.push({name:t('Knowledge base','Wissensdatenbank'),kind:'kb',first:0,query:articles});
    if (!sources.length) return;
    if (menu) menu.hidden = true;
    if (kb) kb.hidden = true;
    tools.prepend(trigger);
    trigger.onclick = () => {
      const target = mail.superpowersInsertionTarget?.(panel);
      if (!target) { window.alert(t('Editor not ready.','Editor noch nicht bereit.')); return; }
      const dialog = element('dialog','sp-template-browser sp-library');
      const close = small(t('Close','Schließen'),'x');
      const heading = element('div','d-flex align-items-center gap-2');
      heading.append(element('strong','me-auto',label),close);
      dialog.setAttribute('aria-label',label);
      const search = element('input','form-control');
      search.type = 'search';
      search.placeholder = t('Search templates and articles','Vorlagen und Artikel suchen');
      search.setAttribute('aria-label',search.placeholder);
      const filters = element('div','sp-sources');
      const body = element('div','sp-library-body');
      const list = element('div','sp-hits');
      const preview = element('aside','sp-reading');
      preview.setAttribute('aria-live','polite');
      const footer = element('div','d-flex align-items-center gap-2 flex-wrap');
      const status = element('span','me-auto text-secondary');
      status.setAttribute('role','status');
      const insert = button(t('Insert','Einfügen'),'btn btn-primary');
      insert.disabled = true;
      body.append(list,preview);
      footer.append(status,insert);
      dialog.append(heading,search,filters,body,footer);
      document.body.append(dialog);
      const author = authoring({dialog, heading, close, mail, panel, sources, target, status, search, reset});
      let timer, lookup, reading, filter, chosen, content;
      const loading = t('Loading…','Laden…');
      const empty = t('No results','Keine Treffer');
      const clear = () => {
        reading?.abort();
        chosen = content = null;
        preview.replaceChildren();
        insert.disabled = true;
      };
      async function select(item, hit) {
        clear();
        chosen = item;
        list.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
        hit.setAttribute('aria-pressed','true');
        const text = element('div','sp-excerpt',loading);
        preview.replaceChildren(element('small','text-secondary',[item.source.name,item.group].filter(Boolean).join(' · ')),element('h3','',item.title),text);
        preview.scrollTop = 0;
        const controller = reading = new AbortController();
        const signal = AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]);
        try {
          let html;
          if (item.source.kind === 'kb') {
            const res = await fetch(context().root+'/Knowbase/KnowbaseItem/'+item.id+'/Content',
              {headers:xhr,redirect:'error',cache:'no-store',signal});
            if (!res.ok) throw Error();
            html = await res.text();
          } else html = await mail.superpowersPreviewTemplate(item.id,item.source.kind,signal);
          if (controller.signal.aborted || !html) throw Error();
          content = html;
          text.textContent = item.source.kind === 'kb' && context().features?.knowledge === false
            ? t('Article preview disabled','Artikelvorschau deaktiviert') : previewText(html);
          if (item.source.kind === 'kb' && author.articleTools) {
            const actions = element('div','d-flex flex-wrap gap-3 align-items-center mt-3');
            preview.append(actions);
            author.articleTools(item,actions);
          }
          insert.disabled = false;
        } catch {
          if (!controller.signal.aborted) text.textContent = t('Preview unavailable','Vorschau nicht verfügbar');
        }
      }
      function render(previous) {
        clear();
        list.replaceChildren();
        filters.replaceChildren();
        const term = search.value.trim().toLocaleLowerCase();
        const available = sources.filter(s=>!s.unavailable);
        if (!available.includes(filter)) filter = null;
        const results = available.flatMap(s=>s.items);
        const count = (n,more) => ' ('+n+(more?'+':'')+')';
        if (available.length > 1) for (const source of [null,...available]) {
          const group = source ? [source] : available;
          const title = source?.name || t('All','Alle');
          const tab = button(title + (group.some(s=>s.error) ? ' (!)': count(source ? source.items.length : results.length,group.some(s=>s.next))), 'btn btn-sm');
          tab.setAttribute('aria-pressed',String(filter === source));
          tab.onclick = () => { filter = source; render(); filters.querySelector('[aria-pressed=true]')?.focus(); };
          filters.append(tab);
        }
        const active = filter ? [filter] : available;
        const rank = item => {
          const title = item.title.toLocaleLowerCase();
          return title === term ? 0 : title.includes(term) ? 1 : 2;
        };
        const preferred = panel.querySelector('.superpowers-status select')?.value === 'solved' ? 'solution':'answer';
        const sorted = results.filter(r=>!filter || r.source === filter).sort((a,b)=>rank(a)-rank(b)
          || Number(b.source.kind===preferred)-Number(a.source.kind===preferred) || a.title.localeCompare(b.title));
        const hits = new Map();
        for (const source of new Set(sorted.map(item=>item.source))) {
          if (!filter && available.length > 1) list.append(element('h4','sp-source-label',source.name));
          const rows = sorted.filter(item=>item.source === source);
          const titles = new Set(), duplicate = new Set();
          for (const {title} of rows) {
            if (titles.has(title)) duplicate.add(title);
            titles.add(title);
          }
          for (const item of rows) {
            const hit = button(item.title,'sp-hit');
            hit.setAttribute('aria-pressed','false');
            hit.setAttribute('aria-label', [source.name,item.title,item.group].filter(Boolean).join(', '));
            if (item.group && duplicate.has(item.title)) hit.append(element('small','',item.group));
            hit.onclick = () => select(item,hit);
            list.append(hit);
            hits.set(item,hit);
          }
        }
        const errors = active.filter(s=>s.error).map(s=>s.name);
        status.textContent = errors.length ? t('Unavailable: ','Nicht verfügbar: ')+errors.join(', ') : '';
        if (!hits.size && !errors.length) list.append(element('p','text-secondary',empty));
        for (const source of active) {
          if (source.next || source.error) {
            const more = button((source.error ? t('Retry','Erneut versuchen'):t('Show more','Mehr anzeigen'))+' · '+source.name,'btn btn-sm');
            more.onclick = () => load([source]);
            list.append(more);
          }
        }
        const first = hits.has(previous) ? previous : sorted[0];
        if (first) select(first,hits.get(first));
      }
      async function load(group) {
        lookup?.abort();
        const controller = lookup = new AbortController();
        const term = search.value.trim();
        const offset = list.scrollTop;
        const previous = chosen;
        clear();
        status.textContent = loading;
        list.inert = filters.inert = true;
        await Promise.all(group.map(async source => {
          try {
            const signal = AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]);
            const result = await source.query(term,source.next ?? source.first,signal);
            if (controller.signal.aborted) return;
            source.error = false;
            source.items.push(...result.items.map(item=>({...item,source})));
            source.next = result.next;
            if (!term || source.items.length) {
              source.unavailable = source.kind !== 'kb' && !source.items.length && !source.next;
            }
          } catch {
            if (!controller.signal.aborted) {
              source.error = true;
              source.unavailable = false;
            }
          }
        }));
        if (controller.signal.aborted) return;
        list.inert = filters.inert = false;
        render(previous);
        list.scrollTop = offset;
      }
      function reset() {
        clearTimeout(timer);
        list.scrollTop = 0;
        lookup?.abort();
        clear();
        list.replaceChildren();
        filters.inert = true;
        status.textContent = loading;
        for (const source of sources) Object.assign(source,{items:[],next:null,error:false});
        timer = setTimeout(()=>load(sources),search.value ? 220:0);
      }
      insert.onclick = async () => {
        if (!chosen || !content || insert.disabled) return;
        insert.disabled = true;
        try {
          if (await target(content)) { dialog.close(); return; }
        } catch { /* Leave the draft untouched if the editor is no longer available. */ }
        status.textContent = t('Could not insert. Reopen the picker.','Einfügen nicht möglich. Auswahl erneut öffnen.');
      };
      const dismiss = () => { if (!author.escape?.()) dialog.close(); };
      dialog.oncancel = e => { e.preventDefault(); dismiss(); };
      dialog.onkeydown = event => {
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dismiss(); return; }
        if (author.busy?.()) return;
        if (!['ArrowDown','ArrowUp'].includes(event.key) || list.inert) return;
        const hits = [...list.querySelectorAll('.sp-hit')];
        if (!hits.length) return;
        event.preventDefault();
        const index = hits.findIndex(hit=>hit.getAttribute('aria-pressed')==='true');
        const hit = hits[Math.max(0,Math.min(hits.length-1,index+(event.key==='ArrowDown'?1:-1)))];
        hit.focus();
        hit.click();
      };
      close.onclick = dismiss;
      dialog.onclose = () => { author.destroy?.(); clearTimeout(timer); lookup?.abort(); clear(); dialog.remove(); trigger.focus(); };
      search.oninput = reset;
      dialog.showModal();
      search.focus();
      filter = null;
      reset();
    };
  }

  function templateBrowser(tools) {
    const menu = tools?.querySelector('.superpowers-tools');
    const summary = menu?.querySelector('summary');
    if (!summary) return;
    summary.prepend(icon('template'));
    summary.onclick = event => {
      const selects = [...menu.querySelectorAll('select')];
      if (!selects.length || !selects.every(s => window.jQuery?.(s).data('select2')?.dataAdapter?.query)) return;
      event.preventDefault();
      const dialog = element('dialog','sp-template-browser');
      const search = element('input','form-control');
      search.type = 'search';
      search.placeholder = t('Find a template','Vorlage suchen');
      search.setAttribute('aria-label',search.placeholder);
      const close = small(t('Close','Schließen'),'x');
      const head = element('div','d-flex align-items-center gap-2');
      head.append(element('strong','me-auto',summary.textContent),close);
      dialog.setAttribute('aria-label',summary.textContent);
      dialog.append(head,search);
      const columns = element('div','sp-template-lists');
      const queries = selects.map(select => {
        const title = select.name === 'tasktemplates_id' ? t('Task templates','Aufgabenvorlagen') : select.name === 'solutiontemplates_id' ? t('Solution templates','Lösungsvorlagen') : t('Answer templates','Antwortvorlagen');
        const pane = element('section');
        const heading = element('div','d-flex align-items-center');
        heading.append(element('strong','me-auto',title));
        const create = select.parentElement.querySelector('button');
        if (create) {
          const add = small(create.title || title,'plus');
          add.onclick = () => { dialog.close(); create.click(); };
          heading.append(add);
        }
        const list = element('div','sp-template-results');
        pane.append(heading,list);
        columns.append(pane);
        const native = window.jQuery(select).data('select2');
        let revision = 0;
        function render(rows) {
          for (const row of rows) {
            if (row.children?.length) {
              list.append(element('small','text-muted',row.text));
              render(row.children);
            } else if (Number(row.id) > 0) {
              const pick = button(row.text,'btn btn-ghost-secondary');
              pick.disabled = !!row.disabled;
              pick.onclick = () => {
                dialog.close();
                if (![...select.options].some(o => o.value === String(row.id))) select.add(new Option(row.text,row.id));
                window.jQuery(select).val(row.id).trigger('change');
              };
              list.append(pick);
            }
          }
        }
        return function query(page = 1) {
          const current = ++revision;
          if (page === 1) list.replaceChildren();
          const loading = element('small','',t('Loading…','Laden…'));
          list.append(loading);
          // Keep the configured entity, permissions and pagination of each GLPI picker.
          const timeout = setTimeout(() => {
            if (dialog.open && current === revision) loading.textContent = t('Unable to load templates. Try searching again.','Vorlagen nicht geladen. Bitte erneut suchen.');
          },10000);
          native.dataAdapter.query({term:search.value,page},data => {
            clearTimeout(timeout);
            if (!dialog.open || current !== revision) return;
            loading.remove();
            render(data.results || []);
            if (data.pagination?.more) {
              const more = button(t('Show more','Mehr anzeigen'),'btn btn-sm');
              more.onclick = () => { more.remove(); query(page+1); };
              list.append(more);
            }
            if (!list.childElementCount) list.textContent = t('No results','Keine Treffer');
          });
        };
      });
      dialog.append(columns);
      document.body.append(dialog);
      dialog.onkeydown = e => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        dialog.close();
      };
      close.onclick = () => dialog.close();
      dialog.onclose = () => { dialog.remove(); summary.focus(); };
      dialog.showModal();
      search.focus();
      search.oninput = () => queries.forEach(query => query());
      search.oninput();
    };
  }

  function sharedTools(footer,fields,knowledge,mail) {
    if (!footer) return;
    const tools = element('div','sp-shared-tools');
    const selects = fields.filter(field => field.querySelector('select:not(:disabled)') && !field.hidden);
    if (selects.length) {
      const menu = element('details','superpowers-tools');
      menu.append(element('summary','',t('Templates','Vorlagen')));
      for (const field of selects) menu.append(field);
      tools.append(menu);
      if (!mail) templateBrowser(tools);
    }
    if (knowledge) knowledge.closest('.form-field').hidden = true;
    if (tools.childElementCount || knowledge) footer.prepend(tools);
    if (mail) contentPicker(tools,mail,knowledge);
  }

  function composeStatus(left,dock) {
    const card = left.closest('.sp-work');
    const status = card.querySelector('#item-main select[name=status]');
    const states = {assigned:2,waiting:4,solved:5};
    for (const select of dock.querySelectorAll('.superpowers-status select')) {
      const trigger = button('','btn sp-after-status');
      const menu = element('div','sp-work-menu card sp-glass-tile');
      menu.popover = 'auto';
      menu.onkeydown = e => { if (e.key === 'Escape') e.stopPropagation(); };
      trigger.popoverTargetElement = menu;
      trigger.onkeydown = e => { if (e.key === 'Escape' && menu.matches(':popover-open')) e.stopPropagation(); };
      select.hidden = true;
      select.after(trigger,menu);
      trigger.setAttribute('aria-label',t('Status afterwards','Status danach'));
      const render = () => {
        const current = status?.value || dock.querySelector('[name=expected_status]')?.value;
        trigger.disabled = select.disabled;
        menu.replaceChildren();
        for (const option of select.options) {
          const state = states[option.value] || current;
          const label = !option.value && status?.selectedOptions[0] ? status.selectedOptions[0].text : option.text;
          const mark = icon(({5:'circle',6:'circle-check-filled',10:'help-circle'})[state] || 'circle-filled');
          mark.dataset.state = state;
          if (option.selected) {
            trigger.replaceChildren(mark.cloneNode(),label,icon('chevron-down'));
            trigger.setAttribute('aria-label',t('Status afterwards: ','Status danach: ')+label);
          }
          if (option.value && String(state) === current && !option.selected) continue;
          const item = button(label,'dropdown-item');
          item.prepend(mark);
          item.disabled = option.disabled;
          item.setAttribute('aria-pressed',String(option.selected));
          item.onclick = () => {
            menu.hidePopover();
            select.value = option.value;
            select.dispatchEvent(new Event('change',{bubbles:true}));
            trigger.focus();
          };
          menu.append(item);
        }
      };
      menu.addEventListener('beforetoggle',e => {
        if (e.newState !== 'open') return;
        render();
        const box = trigger.getBoundingClientRect();
        menu.style.width = Math.min(256,innerWidth-16)+'px';
        menu.style.right = Math.max(8,Math.min(innerWidth-264,innerWidth-box.right))+'px';
        menu.style.bottom = innerHeight-box.top+4+'px';
        menu.style.maxHeight = Math.max(80,box.top-12)+'px';
      });
      select.addEventListener('change',render);
      dock.addEventListener('change',e => { if (e.target.matches('input[type=checkbox]')) queueMicrotask(render); });
      new MutationObserver(render).observe(select,{attributes:true,attributeFilter:['disabled']});
      select.addEventListener('sp-refresh-status',render);
      render();
    }
  }

  function knowledgePreview() {
    let timer, request;
    function preview(event) {
      const row = event.target.closest('#modal_search_knowbaseitem .search-card .list-group-item[data-knowbaseitem-id]');
      if (!row || (event.relatedTarget instanceof Node && row.contains(event.relatedTarget)) || !document.querySelector('.sp-work #superpowers-dock')) return;
      const id = Number(row.dataset.knowbaseitemId);
      if (!Number.isSafeInteger(id) || id < 1) return;
      const card = row.closest('.search-card');
      const list = row.parentElement;
      if (row.classList.contains('sp-previewing')) return;
      card.querySelector('.sp-previewing')?.classList.remove('sp-previewing');
      row.classList.add('sp-previewing');
      clearTimeout(timer);
      request?.abort();
      const pane = card.querySelector('.sp-kb-preview') || element('aside','sp-kb-preview');
      if (!pane.isConnected) {
        const observer = new MutationObserver(() => {
          if (card.querySelector('.sp-previewing')) return;
          pane.remove();
          observer.disconnect();
        });
        observer.observe(card,{childList:true,subtree:true});
      }
      list.after(pane);
      const text = element('div','',t('Loading…','Laden…'));
      pane.replaceChildren(element('strong','',row.querySelector('.fs-2')?.textContent.trim()),text);
      const controller = new AbortController();
      request = controller;
      timer = setTimeout(async () => {
        if (!row.isConnected) return;
        try {
          const res = await fetch(context().root+'/Knowbase/KnowbaseItem/'+id+'/Content',{
            headers:{'X-Requested-With':'XMLHttpRequest'},redirect:'error',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])
          });
          if (!res.ok) throw Error();
          const html = await res.text();
          if (!controller.signal.aborted && row.isConnected) text.textContent = previewText(html);
        } catch {
          if (!controller.signal.aborted) text.textContent = t('Preview unavailable','Vorschau nicht verfügbar');
        }
      },250);
    }
    document.addEventListener('shown.bs.modal',event => {
      const modal = event.target;
      if (modal.id !== 'modal_search_knowbaseitem' || !document.querySelector('.sp-work #superpowers-dock')) return;
      const label = () => {
        for (const use of modal.querySelectorAll('.use-knowbaseitem:not(.sp-insert)')) {
          use.classList.add('sp-insert');
          use.title = t('Insert','Einfügen');
          use.setAttribute('aria-label',use.title);
          use.replaceChildren(use.title);
        }
      };
      const observer = new MutationObserver(label);
      observer.observe(modal,{childList:true,subtree:true});
      modal.addEventListener('hidden.bs.modal',() => observer.disconnect(),{once:true});
      label();
    });
    document.addEventListener('mouseover',preview);
    document.addEventListener('focusin',preview);
    document.addEventListener('hidden.bs.modal',event => {
      if (event.target.id !== 'modal_search_knowbaseitem') return;
      clearTimeout(timer);
      request?.abort();
      event.target.querySelector('.sp-kb-preview')?.remove();
      event.target.querySelector('.sp-previewing')?.classList.remove('sp-previewing');
    });
  }

  function inlineMail(left) {
    left.addEventListener('superpowers:compose-mounted', event => {
      const dock = event.target.closest('.superpowers-dock');
      const form = dock?.querySelector('.superpowers-compose');
      if (!form || dock.querySelector('.sp-minimize')) return;
      const hide = dock.querySelector('.superpowers-dock-header .btn-close');
      const minimize = small(t('Minimize editor','Editor minimieren'),'minus');
      minimize.classList.add('sp-minimize');
      minimize.onclick = () => hide.click();
      const dismiss = small(t('Close and discard','Schließen und Eingaben verwerfen'),'x');
      hide.before(minimize,dismiss);
      hide.hidden = true;
      dismiss.onclick = () => {
        const discard = dock.querySelector('[data-discard]:not([hidden])');
        if (discard) discard.click(); else hide.click();
      };
      const footer = form.querySelector('.superpowers-actions');
      const tools = form.querySelector('.superpowers-compose-tools');
      if (tools && footer) {
        footer.prepend(tools);
        queueMicrotask(() => contentPicker(tools,form,tools.querySelector('[data-superpowers-email-knowledge]')));
        tools.querySelector('.superpowers-options summary')?.prepend(icon('adjustments'));
      }
      const send = footer?.querySelector('button[type=submit] span:not([data-send-solved])');
      if (send) send.textContent = t('Send','Senden');
      const files = form.querySelector('.superpowers-attach');
      const hint = files?.querySelector(':scope > .superpowers-help');
      if (hint) files.querySelector('.superpowers-choose-files')?.after(hint);
      const label = files?.querySelector('[name=include_history]')?.closest('label');
      const caption = [...label?.childNodes || []].find(n => n.nodeType === 3 && n.textContent.trim());
      if (caption) caption.textContent = t('Append history below','Verlauf unten anhängen');
      // GLPI and Ticketmailer finish initializing both forms on document first.
      queueMicrotask(() => {
        const note = dock.querySelector('[data-superpowers-panel=internal_note]');
        const attach = note?.querySelector('.superpowers-choose-files');
        if (attach) attach.replaceChildren(icon('paperclip'),t('Attach files','Dateien anhängen'));
        if (note) sharedTools(note.querySelector('.superpowers-note-actions'),
          [...note.querySelectorAll('.superpowers-note-template,.superpowers-note-solution-template')],
          note.querySelector('.superpowers-note-knowledge button'),form);
        composeStatus(left,dock);
      });
    });
  }

  return {knowledgePreview, inlineMail, sharedTools};
};
