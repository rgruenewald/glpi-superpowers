// board.php checks these script sequences against the GLPI hook registrations.
const assets = require('./fixtures/workspace-assets.json');

exports.loadWorkspace = async (page, view) => {
    for (const asset of assets[view]) {
        await page.addScriptTag({path: require.resolve('../public/' + asset)});
    }
};
