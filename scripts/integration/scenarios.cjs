'use strict';

// Only group consecutive checks with the same fixture. Each check logs in
// through browser.newPage(), which creates a fresh, non-persistent context.
async function runScenarios(chromium, modes, check) {
  if (!modes.length) throw new Error('Missing UI scenario');
  const browser = await chromium.launch();
  console.log('Superpowers UI: Chromium started');
  try {
    for (const mode of modes) {
      if (browser.contexts().length) throw new Error('Unexpected shared browser context');
      try {
        await check(browser, mode);
      } finally {
        await Promise.all(browser.contexts().map(context => context.close()));
      }
      console.log('Superpowers UI:', mode, 'OK');
    }
  } finally {
    await browser.close();
  }
}

module.exports = {runScenarios};
