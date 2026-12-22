const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

test('edit sidebar cards and fields in place without losing hidden entries', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    const layout = {actions:{task:'bar',document:'menu'},groups:{'item-main':'open',actors:'closed'},fields:{status:'show',priority:'hide',type:'show'}};
    await page.setContent(`<form id="superpowers-settings"><details id="sp-workspace-options"><summary>Workspace</summary>
        <section id="sp-detail-settings" data-lang="de" data-labels='{"item-main":"Ticketdetails","actors":"Personen","status":"Status","priority":"Priorität","type":"Typ"}'>
        <input type="hidden" name="detail_layout" value='${JSON.stringify(layout)}'>
        <div class="sp-layout-canvas"></div><div class="sp-action-settings"></div></section></details>
        <details id="sp-profiles"><summary>Profiles</summary><p>Support</p></details></form>`);
    await page.evaluate(() => { location.hash = 'sp-workspace-options'; });
    await page.addStyleTag({path:require.resolve('../public/css/detail-settings.css')});
    await page.addScriptTag({path:require.resolve('../public/js/locales/de.js')});
    await page.addScriptTag({path:require.resolve('../public/js/detail-settings.js')});
    const value = async () => JSON.parse(await page.locator('input').inputValue());
    const click = name => page.getByRole('button',{name,exact:true}).click({timeout:2000});
    const preview = page.locator('.sp-action-settings .sp-ticket-example').first();
    assert.equal(await preview.getAttribute('data-placement', {timeout:1000}), 'bar');
    await page.getByLabel('Aufgabe').selectOption('menu');
    assert.equal(await preview.getAttribute('data-placement'), 'menu');
    assert.match(await preview.innerText(), /Aufgabe/);
    await page.getByLabel('Dokument').selectOption('hide');
    assert.equal(await page.locator('.sp-action-settings .sp-ticket-example').last().getAttribute('data-placement'), 'hide');
    await click('Nach oben: Personen');
    assert.deepEqual((await value()).actions,{task:'menu',document:'hide'});
    assert.deepEqual(Object.keys((await value()).groups),['actors','item-main']);
    await click('Ausblenden: Personen');
    await page.getByText('Kachel hinzufügen').click();
    await click('Personen');
    assert.equal((await value()).groups.actors,'open');
    await page.getByText('Feld hinzufügen').click();
    await click('Priorität');
    await click('Unter Weitere Angaben anzeigen: Priorität');
    assert.equal((await value()).fields.priority,'more');
    await page.locator('[data-key=type] .ti-grip-vertical').dragTo(page.locator('[data-key=status]'),{targetPosition:{x:10,y:2},timeout:2500});
    assert.deepEqual(Object.keys((await value()).fields),['type','status','priority']);
    await page.evaluate(() => { location.hash = 'sp-profiles'; });
    await page.getByText('Support').waitFor({timeout:2000});
    assert.deepEqual((await value()).actions,{task:'menu',document:'hide'});
});
