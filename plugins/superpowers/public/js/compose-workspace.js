// Enhance the native GLPI forms without changing their submission contracts.
(() => {
    'use strict';

    function statusPicker(panel, template) {
        const footer = panel.querySelector('.superpowers-actions, .superpowers-note-actions');
        if (!footer || !template) return;
        const fields = {
            assigned: footer.querySelector('[name=set_assigned]'),
            waiting: footer.querySelector('[name=set_waiting], input[type=checkbox][name=pending]'),
            solved: footer.querySelector('[name=set_solved], [name=_superpowers_set_solved]'),
        };

        const picker = template.content.firstElementChild.cloneNode(true);
        const select = picker.querySelector('select');
        const submit = footer.querySelector('[type=submit], [name=add]');
        const sendSolved = submit?.querySelector('[data-send-solved]');
        const updateAction = () => {
            if (!sendSolved) return;
            const solved = select.value === 'solved';
            submit.querySelector('span').hidden = solved;
            sendSolved.hidden = !solved;
        };
        for (const [value, field] of Object.entries(fields)) {
            if (!field) {
                select.querySelector('[value=' + value + ']')?.remove();
                continue;
            }
            const label = field.closest('label');
            (label.closest('[data-bs-toggle=tooltip]') || label).classList.add('superpowers-status-source');
            if (field.checked) select.value = value;
            field.addEventListener('change', () => {
                if (field.checked) select.value = value;
                else if (select.value === value) select.value = '';
                updateAction();
            });
        }
        select.addEventListener('change', () => {
            const target = select.value;
            for (const [value, field] of Object.entries(fields)) {
                if (field && field.checked !== (target === value)) {
                    field.checked = target === value;
                    field.dispatchEvent(new Event('change', { bubbles: true }));
                }
            }
            select.value = target;
        });
        if (select.options.length === 1) select.replaceWith(select.options[0].textContent);
        submit.before(picker);
        updateAction();
    }

    function attachments(form) {
        const files = form.querySelector('[data-history-attachments]');
        if (files) {
            const count = () => {
                files.querySelector('[data-file-count]').textContent = files.querySelectorAll('input:checked').length;
            };
            files.addEventListener('change', count);
            count();
            const picker = files.querySelector('.superpowers-file-picker');
            if (picker?.showPopover) {
                const trigger = files.querySelector('summary');
                picker.popover = 'auto';
                const show = () => {
                    if (!files.open) return picker.hidePopover();
                    const rect = trigger.getBoundingClientRect();
                    picker.style.left = Math.max(12, Math.min(rect.left, innerWidth - 492)) + 'px';
                    const above = rect.top > innerHeight / 2;
                    picker.style.top = above ? 'auto' : rect.bottom + 5 + 'px';
                    picker.style.bottom = above ? innerHeight - rect.top + 5 + 'px' : 'auto';
                    picker.showPopover();
                    picker.querySelector('input')?.focus({preventScroll:true});
                };
                files.addEventListener('toggle',show);
                files.addEventListener('keydown',event => {
                    if (event.key !== 'Escape' || !files.open) return;
                    event.preventDefault();
                    event.stopPropagation();
                    picker.hidePopover();
                    trigger.focus({preventScroll:true});
                });
                picker.addEventListener('toggle',event => {
                    if (event.newState === 'closed') files.open = false;
                });
                if (files.open && files.isConnected) show();
                const preview = document.createElement('img');
                preview.alt = '';
                preview.hidden = true;
                const excerpt = document.createElement('pre');
                excerpt.hidden = true;
                picker.append(preview,excerpt);
                let selected, pending, hoverTimer;
                const cancelHover = () => clearTimeout(hoverTimer);
                picker.querySelector('input[type=search]')?.addEventListener('input',cancelHover);
                picker.addEventListener('beforetoggle',event => {
                    if (event.newState === 'closed') {
                        cancelHover();
                        pending?.abort();
                        selected = null;
                        excerpt.hidden = preview.hidden = true;
                    }
                });
                const inspect = row => {
                    if (!row || row === selected) return;
                    selected = row;
                    pending?.abort();
                    excerpt.hidden = true;
                    const link = row.querySelector('a');
                    if (link?.origin === location.origin && row.querySelector('input').dataset.mime === 'text/plain') {
                        pending = new AbortController();
                        const {signal} = pending;
                        fetch(link.href,{signal,cache:'no-store',redirect:'error'}).then(async response => {
                            if (!response.ok || !response.headers.get('Content-Type')?.startsWith('text/plain')) return;
                            const reader = response.body.getReader();
                            const {value} = await reader.read();
                            await reader.cancel();
                            if (signal.aborted || !value) return;
                            excerpt.textContent = new TextDecoder().decode(value.subarray(0,2048));
                            excerpt.hidden = false;
                        }).catch(() => { /* The authorized download link remains available. */ });
                    }
                    if (link?.origin === location.origin && /^image\/(png|jpeg|gif|webp)$/i.test(row.querySelector('input').dataset.mime)) {
                        if (preview.src !== link.href) preview.src = link.href;
                    } else preview.removeAttribute('src');
                    preview.hidden = !preview.hasAttribute('src');
                };
                preview.onerror = () => { preview.hidden = true; };
                picker.addEventListener('mouseover',event => {
                    const row = event.target.closest('li');
                    if (!row || row.contains(event.relatedTarget)) return;
                    cancelHover();
                    if (row === selected) return;
                    hoverTimer = setTimeout(() => {
                        if (files.open && picker.matches(':popover-open') && picker.contains(row)
                            && row.isConnected && !row.hidden && row.getClientRects().length) inspect(row);
                    },150);
                });
                picker.addEventListener('mouseout',event => {
                    const row = event.target.closest('li');
                    if (row && !row.contains(event.relatedTarget)) cancelHover();
                });
                picker.addEventListener('focusin',event => {
                    cancelHover();
                    inspect(event.target.closest('li'));
                });
            }
            const filter = files.querySelector('input[type=search]');
            filter?.addEventListener('keydown', event => {
                // Enter in this search field must not trigger the form's Send button.
                if (event.key === 'Enter') event.preventDefault();
            });
            let entries;
            filter?.addEventListener('input', event => {
                const query = event.target.value.trim().toLocaleLowerCase();
                entries ??= Array.from(files.querySelectorAll('li'), row => [row, row.textContent.toLocaleLowerCase()]);
                for (const [row, label] of entries) {
                    const hidden = !label.includes(query);
                    if (row.hidden !== hidden) row.hidden = hidden;
                }
            });
        }
        const preview = form.querySelector('[data-history-preview]');
        let pending;
        preview?.addEventListener('toggle', async () => {
            pending?.abort();
            if (!preview.open) return;
            pending = new AbortController();
            const output = preview.querySelector('[role=status]');
            output.textContent = '…';
            const url = new URL('forward_preview.php', new URL(form.dataset.uploadUrl, document.baseURI));
            url.searchParams.set('tickets_id', form.elements.tickets_id.value);
            url.searchParams.set('format', 'text');
            try {
                const response = await fetch(url, { signal: pending.signal, cache: 'no-store' });
                if (!response.ok) throw new Error();
                output.textContent = (await response.json()).body_text;
            } catch (error) {
                if (error.name !== 'AbortError') output.textContent = output.dataset.error;
            }
        });
    }

    function init(delivery) {
        const form = delivery.querySelector('.superpowers-compose');
        if (!form || delivery.dataset.workspace) return;
        delivery.dataset.workspace = 'ready';
        for (const button of form.querySelectorAll('[data-show-recipient]')) {
            const row = form.querySelector('#' + CSS.escape(button.getAttribute('aria-controls')));
            if (!row || row.querySelector('input[type=hidden]').value || row.querySelector('input[type=text]').value) continue;
            row.hidden = true;
            button.hidden = false;
            button.addEventListener('click', event => {
                event.stopPropagation();
                row.hidden = false;
                button.hidden = true;
                row.querySelector('input[type=text]').focus();
            });
        }
        const tools = form.querySelector('.superpowers-compose-tools');
        if (tools) {
            tools.addEventListener('keydown', event => {
                if (event.key !== 'Escape' || event.defaultPrevented) return;
                const menu = tools.querySelector(':scope > details[open]');
                if (!menu) return;
                event.preventDefault();
                event.stopPropagation();
                menu.open = false;
                menu.querySelector('summary').focus();
            });
            const closeMenu = () => {
                const menu = tools.querySelector(':scope > details[open]');
                if (menu) menu.open = false;
            };
            delivery.addEventListener('pointerdown', event => {
                if (!event.target.closest('.superpowers-compose-tools > details')) closeMenu();
            });
            // Focus inside TinyMCE's iframe does not bubble to the outer form.
            const editor = form.querySelector('.superpowers-editor');
            editor?.addEventListener('focusin', closeMenu);
            const bindFrame = frame => frame.contentWindow?.addEventListener('focus', closeMenu);
            editor?.querySelectorAll('iframe.tox-edit-area__iframe').forEach(bindFrame);
            editor?.addEventListener('load', event => {
                if (event.target.matches('iframe.tox-edit-area__iframe')) bindFrame(event.target);
            }, true);
        }
        const missing = form.querySelector('[data-missing-recipient]');
        if (missing && delivery.closest('.superpowers-dock')) {
            form.addEventListener('submit', event => {
                // Include typed but not yet committed tokens. PHP validates their syntax.
                if ([...form.querySelectorAll('[name^=recipients_], .superpowers-recipient-input')]
                    .some(input => input.value.trim())) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                missing.hidden = false;
                form.querySelector('.superpowers-recipient-input').focus();
            }, true);
            form.addEventListener('input', event => {
                if (event.target.matches('.superpowers-recipient-input')) missing.hidden = true;
            });
        }
        attachments(form);
        const template = form.querySelector('[data-status-template]');
        const dock = delivery.closest('.superpowers-dock');
        for (const panel of delivery.querySelectorAll('[data-superpowers-panel]')) {
            statusPicker(panel, template);
            const add = panel.querySelector('.superpowers-note-actions [name=add]');
            if (add) {
                add.textContent = delivery.dataset.addNote;
                add.closest('.superpowers-note-actions').classList.remove('mx-n3', 'mb-n3');
            }
            const cancel = panel.querySelector('.superpowers-actions [data-superpowers-dock-cancel], .superpowers-note-cancel');
            if (dock && cancel) cancel.textContent = delivery.dataset.hideLabel;
        }
        const error = form.querySelector('.superpowers-errors');
        if (error) {
            const missing = form.querySelector('[data-ticket-details] select[aria-required=true]:enabled:has(option[value="0"]:checked)');
            (missing || error).focus();
        }
        else if (!document.querySelector('.superpowers-dock-switch [data-panel=draft]:focus') && delivery.dataset.initialMode !== 'internal_note' && !form.closest('[hidden]') && !matchMedia('(pointer: coarse)').matches) {
            const hasRecipients = ['to', 'cc', 'bcc'].some(name => form.elements['recipients_' + name].value);
            if (!hasRecipients) {
                // The user may have tabbed away while the dock was loading. The
                // ticket workspace leaves focus on the trigger instead of Close.
                const active = document.activeElement;
                if (!dock || active === dock.querySelector('.btn-close')
                    || (dock.closest('.sp-work') && (active === document.body || active?.closest('[data-superpowers-compose-target]')))) {
                    form.querySelector('.superpowers-recipient-input').focus({ preventScroll: true });
                }
            }
            else {
                const editor = window.tinymce?.get(form.dataset.editorId);
                const focus = () => {
                    if (form.getClientRects().length && (!dock || document.activeElement === dock.querySelector('.btn-close'))) editor.focus();
                };
                if (editor?.initialized) focus();
                else editor?.once('init', focus);
            }
        }
        protectChanges(delivery);
    }

    function protectChanges(delivery) {
        const discard = delivery.querySelector('[data-discard]');
        const forms = [...delivery.querySelectorAll('[data-superpowers-panel] form')];
        // Capture user-editable fields only, never CSRF tokens, template selectors or editor internals.
        const values = form => Array.from(form.querySelectorAll(
            '[name=subject], [name=sender_entity], [data-ticket-details] select, [name^=recipients_], .superpowers-recipient-input, ' +
            '[name=new_conversation], [name=include_history], [name^=history_attachments], ' +
            '[name^=attachments], [name^=inline_images], [name^=_filename], .superpowers-status select'
        ), field => field.type === 'checkbox' ? field.checked : field.value);
        const baseline = forms.map(form => JSON.stringify(values(form)));
        const changed = (form, index) => form.querySelector('.superpowers-errors') !== null
            // Upload descriptors only exist after the server responds.
            || form.superpowersUploading || form.superpowersUploadingImages
            || baseline[index] !== JSON.stringify(values(form))
            // The native fields can be edited before the rich editor is ready.
            || [...form.querySelectorAll('textarea[name=body_html], textarea[name=content]')]
                .some(field => field.value !== field.defaultValue && !window.tinymce?.get(field.id)?.initialized)
            || (window.tinymce?.editors || window.tinymce?.get() || [])
                .some(editor => form.contains(editor.getElement()) && editor.isDirty());
        if (discard && delivery.closest('.superpowers-dock')) {
            discard.hidden = false;
            const note = delivery.querySelector('.superpowers-note-actions');
            if (note) note.prepend(discard.cloneNode(true));
            delivery.addEventListener('click', event => {
                if (!event.target.closest('[data-discard]')) return;
                const count = forms.filter(changed).length;
                const message = count > 1 ? delivery.dataset.discardBoth : delivery.dataset.discardConfirm;
                if (count && !window.confirm(message)) return;
                delivery.dispatchEvent(new CustomEvent('superpowers:discard', { bubbles: true }));
            });
        }
        delivery.superpowersDirty = (except = null) => forms.some((form, index) => form !== except && changed(form, index));
    }

    let submission;
    document.addEventListener('submit', event => {
        if (event.target.closest('[data-superpowers-delivery]')) submission = event;
    }, true);
    window.addEventListener('pageshow', () => { submission = null; });
    window.addEventListener('beforeunload', event => {
        if (submission && !submission.defaultPrevented) return;
        if (![...document.querySelectorAll('[data-superpowers-delivery]')].some(item => item.superpowersDirty?.())) return;
        event.preventDefault();
        event.returnValue = true;
    });
    function mount(event) {
        event.target.querySelectorAll('[data-superpowers-delivery]').forEach(init);
    }
    document.addEventListener('DOMContentLoaded', mount);
    document.addEventListener('superpowers:compose-mounted', mount);
})();
