(() => {
    'use strict';
    const form = document.querySelector('#superpowers-settings form.sp-detail');
    if (!form) return;
    function quickEditor(panel) {
        const groups = [...panel.querySelectorAll('[data-quick-group]')];
        const items = group => [...group.querySelectorAll('[data-quick-item]')];
        const label = item => item.querySelector('strong').textContent;
        const preview = panel.querySelector('[data-quick-preview]');
        let drag;
        function render(save, notify = save) {
            preview.replaceChildren();
            let position = 0;
            for (const group of groups) {
                const key = group.dataset.quickGroup;
                const rows = items(group);
                rows.forEach((item, index) => {
                    const order = item.querySelector('input');
                    if (save) order.value = String(++position * 10);
                    item.querySelector('select').value = key;
                    item.querySelector('[data-quick-move=up]').disabled = index === 0;
                    item.querySelector('[data-quick-move=down]').disabled = index === rows.length - 1;
                    if (key === 'off' || (key === 'more' && index)) return;
                    const button = document.createElement('span');
                    button.className = 'btn btn-sm pe-none ' + (order.name === 'quick_order[claim]' ? 'btn-primary' : 'btn-outline-secondary');
                    button.textContent = key === 'more' ? '… ' + group.querySelector('h4').textContent : label(item);
                    preview.append(button);
                });
            }
            if (notify) panel.querySelector('[data-quick-item] input').dispatchEvent(new Event('change', {bubbles:true}));
        }
        function move(item, group, before = null, notify = true) {
            group.insertBefore(item, before);
            render(true, notify);
            item.querySelector('select').focus({preventScroll:true});
        }
        panel.addEventListener('change', event => {
            if (!event.target.matches('[data-quick-item] select')) return;
            const group = groups.find(node => node.dataset.quickGroup === event.target.value);
            // The select's own change bubbles to autosave after the order is updated.
            move(event.target.closest('[data-quick-item]'), group, null, false);
        });
        panel.addEventListener('click', event => {
            const arrow = event.target.closest('[data-quick-move]');
            if (!arrow) return;
            const item = arrow.closest('[data-quick-item]');
            move(item, item.parentElement, arrow.dataset.quickMove === 'up' ? item.previousElementSibling : item.nextElementSibling.nextElementSibling);
            if (!arrow.disabled) arrow.focus();
        });
        panel.querySelector('[data-quick-sort]').onclick = () => {
            const sorter = new Intl.Collator(document.documentElement.lang || undefined, {sensitivity:'base'});
            for (const group of groups) group.append(...items(group).sort((a,b) => sorter.compare(label(a),label(b))));
            render(true);
        };
        panel.addEventListener('dragstart', event => {
            drag = event.target.closest('[data-quick-item]');
            if (drag) event.dataTransfer.setData('text/plain', label(drag));
        });
        panel.addEventListener('dragend', () => { drag = null; });
        for (const group of groups) {
            group.ondragover = event => { if (drag) event.preventDefault(); };
            group.ondrop = event => {
                if (!drag) return;
                event.preventDefault();
                const before = items(group).find(node => {
                    const rect = node.getBoundingClientRect();
                    return node !== drag && event.clientY < rect.top + rect.height / 2;
                });
                move(drag, group, before);
                drag = null;
            };
        }
        render(false);
    }

    form.querySelectorAll('#sp-quick-actions').forEach(quickEditor);
    const picker = form.querySelector('#sp-landing');
    if (picker) {
        const trigger = picker.querySelector('summary');
        const close = () => {
            picker.open = false;
            trigger.focus({preventScroll: true});
        };
        picker.addEventListener('change', ({target}) => {
            if (target.name !== 'landing_id') return;
            const group = target.closest('details');
            const prefix = group === picker ? '' : group.querySelector('summary').textContent + ' · ';
            trigger.querySelector('strong').textContent = prefix + target.nextElementSibling.textContent;
        });
        picker.addEventListener('click', ({target}) => {
            if (target.name === 'landing_id') close();
        });
        picker.addEventListener('keydown', event => {
            if (event.key === 'Escape' && picker.open) close();
        });
    }
    for (const target of form.querySelectorAll('[data-depends]')) {
        const controls = form.querySelectorAll('[name="' + target.dataset.depends + '"]');
        const update = event => {
            target.hidden = !Array.from(controls).some(control => control.checked && ['1', 'tickets', 'custom'].includes(control.value));
            if (target.tagName === 'FIELDSET') target.disabled = target.hidden;
            if (event?.type === 'change' && !target.hidden && target.matches('details.sp-profiles')
                && !target.querySelector('input:checked')) {
                target.open = true;
                target.querySelector('summary').focus({preventScroll: true});
                target.scrollIntoView({block: 'nearest', inline: 'nearest'});
            }
        };
        controls.forEach(control => control.addEventListener('change', update));
        form.addEventListener('sp-restored', update);
        update();
    }
})();
