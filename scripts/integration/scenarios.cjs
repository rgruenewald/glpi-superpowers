'use strict';

// Only group consecutive checks with the same fixture. Each check logs in
// through browser.newPage(), which creates a fresh, non-persistent context.
async function runScenarios(chromium, modes, check, done = () => {}) {
  if (!modes.length) throw new Error('Missing UI scenario');
  const browser = await chromium.launch();
  try {
    done('launch');
    console.log('Superpowers UI: Chromium started');
    for (const mode of modes) {
      if (browser.contexts().length) throw new Error('Unexpected shared browser context');
      try {
        await check(browser, mode);
      } finally {
        await Promise.all(browser.contexts().map(context => context.close()));
      }
      done(mode);
      console.log('Superpowers UI:', mode, 'OK');
    }
  } finally {
    await browser.close();
  }
}

// Only inspect the popup on failure. Never include a URL, page content or JS errors.
async function checkArticle(article, id, check, report = console.error) {
  try {
    await check();
  } catch (error) {
    let summary = 'unavailable';
    try {
      const flags = await article.evaluate(itemId => {
        const reader = document.querySelector('[data-glpi-knowbase-article][data-glpi-kb-item-id="' + itemId + '"]');
        const action = name => !!reader?.querySelector('.kb-editor-actions [data-action="' + name + '"]');
        return {
          reader: !!reader,
          allowed: reader?.dataset.glpiKbCanEdit === 'true',
          toggle: action('toggle-edit'),
          cancel: action('cancel'),
          editor: !!document.querySelector('#kb-tiptap-editor [contenteditable=true]'),
        };
      }, id);
      summary = ['reader', 'allowed', 'toggle', 'cancel', 'editor']
        .map(key => key + '=' + (flags[key] === true)).join(' ');
    } catch { /* The popup may already be gone. */ }
    report('Article readiness: ' + summary);
    throw error;
  }
}

module.exports = {runScenarios, checkArticle};
