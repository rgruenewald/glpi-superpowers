// board.php checks these script sequences against the GLPI hook registrations.
const assets = require('./fixtures/workspace-assets.json');

exports.loadWorkspace = async (page, view) => {
    const locale = await page.evaluate(() => document.documentElement.lang.split(/[-_]/)[0]);
    if (['de', 'fr', 'pt', 'es', 'it'].includes(locale)) {
        await page.addScriptTag({path: require.resolve('../public/js/locales/' + locale + '.js')});
    }
    for (const asset of assets[view]) {
        await page.addScriptTag({path: require.resolve('../public/' + asset)});
    }
};
