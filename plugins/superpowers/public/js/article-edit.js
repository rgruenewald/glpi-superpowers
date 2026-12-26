// GLPI 12 mounts article actions asynchronously, initially in reading mode.
(() => {
  'use strict';
  const url = new URL(location.href);
  const id = url.searchParams.get('id');
  if (url.searchParams.get('sp_edit') !== '1' || !/^[1-9][0-9]*$/.test(id)) return;
  url.searchParams.delete('sp_edit');
  history.replaceState(history.state, '', url);

  const observer = new MutationObserver(openEditor);
  const timeout = setTimeout(stop, 15000);
  function stop() {
    observer.disconnect();
    clearTimeout(timeout);
    document.removeEventListener('click', stop, true);
  }
  function openEditor() {
    const article = document.querySelector('[data-glpi-knowbase-article][data-glpi-kb-item-id="' + id + '"]');
    if (!article || article.classList.contains('pe-none')) return;
    const edit = article.querySelector('.kb-editor-actions [data-action="toggle-edit"]');
    // GLPI can mount the article, its actions and their enabled state separately.
    if (article.dataset.glpiKbCanEdit !== 'true' || !edit || edit.disabled
        || edit.classList.contains('pointer-events-none') || !edit.getClientRects().length) return;
    stop();
    edit.click();
  }
  document.addEventListener('click', stop, true);
  observer.observe(document.documentElement, {subtree:true, childList:true, attributes:true, attributeFilter:['class','disabled','hidden','style','data-glpi-kb-can-edit']});
  openEditor();
})();
