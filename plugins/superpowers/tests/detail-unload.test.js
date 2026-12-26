const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

test('GLPI tracks native drafts, not confirmed sidebar saves', async t => {
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage();
    page.setDefaultTimeout(3000);
    await page.setContent(`<main><aside class="itil-right-side"><form data-track-changes="true">
      <div id="item-main"><select name="status"><option>2</option><option>5</option></select>
      <div class="form-field"><input name="date"><button type="button">Calendar</button></div><input name="externalid"><input name="other"></div>
      <div id="actors"><select data-actor-type="assign"><option>1</option><option>2</option></select>
      <input type="hidden" name="_actors" id="_actors" value="[]"></div>
      <div id="editActorNotifySettings"><input type="email" name="_notifications_alternative_email">
      <input type="checkbox" name="_notifications_use_notification"><button type="button" id="saveActorNotifySettings">Save</button></div>
      <div id="right-actions"><button name="update"></button></div></form></aside>
      <form data-track-changes="true"><textarea></textarea></form><span role="status"></span></main>`);
    await page.addScriptTag({path:require.resolve('jquery')});
    await page.addScriptTag({path:require.resolve('../public/js/workspace/fields.js')});
    await page.evaluate(async () => {
        // GLPI 12 common.js keeps a single page-wide flag until native form submission.
        window.dirty = false;
        $(document).on('change','form[data-track-changes="true"] select:not([data-track-changes=""])',()=>{ dirty=true; });
        $(document).on('input','form[data-track-changes="true"] input:not([data-track-changes=""]), form[data-track-changes="true"] textarea:not([data-track-changes="false"])',()=>{ dirty=true; });
        window.addEventListener('beforeunload',event=>{ if (dirty) event.preventDefault(); });
        $(document).on('submit','form',()=>{ dirty=false; });
        window.guard = new AbortController();
        const {saveDetails} = SuperpowersDetails.fields({t:text=>text,post:()=>new Promise(resolve=>{window.finish=resolve;})});
        await saveDetails(document.querySelector('main'),{revision:'start',dateProtected:true,features:{title:false},layout:{fields:{date:'show',status:'show',externalid:'more'}}},document.querySelector('[role=status]'),guard.signal);
    });
    assert.equal(await page.locator('[name=date]').isDisabled(),true);
    assert.equal(await page.locator('.form-field button').isDisabled(),true);
    const leave = () => page.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
    const finish = async (result={revision:'ok'}) => {
        await page.waitForFunction(()=>window.finish);
        assert.equal(await leave(),false);
        await page.evaluate(result=>{window.finish(result);window.finish=null;},result);
    };
    await page.selectOption('[name=status]','5');
    assert.equal(await leave(),false);
    await finish();
    assert.equal(await leave(),true);
    await page.fill('[name=externalid]','123');
    assert.equal(await leave(),false);
    await page.locator('[name=externalid]').blur();
    await finish();
    assert.equal(await leave(),true);
    await page.evaluate(()=>{
        $('#_actors').val('[1]');
        $('[data-actor-type]').val('2').trigger('change');
    });
    await finish();
    assert.equal(await leave(),true);
    const open = () => page.evaluate(()=>document.querySelector('#editActorNotifySettings').dispatchEvent(new Event('show.bs.modal')));
    const close = () => page.evaluate(()=>document.querySelector('#editActorNotifySettings').dispatchEvent(new Event('hidden.bs.modal')));
    await open();
    await page.fill('input[type=email]','draft@example.test');
    assert.equal(await leave(),false);
    await close();
    assert.equal(await leave(),true);
    await open();
    await page.locator('input[type=checkbox]').check();
    assert.equal(await leave(),false);
    await page.locator('input[type=checkbox]').uncheck();
    assert.equal(await leave(),true);
    await page.fill('input[type=email]','saved@example.test');
    await page.evaluate(()=>$('#_actors').val('[{"alternative_email":"saved@example.test"}]'));
    await close();
    await finish();
    assert.equal(await leave(),true);
    await page.fill('textarea','Unsent reply');
    await open();
    await page.locator('input[type=checkbox]').check();
    await page.evaluate(()=>$('#_actors').val('[{"use_notification":1}]'));
    await close();
    await finish();
    assert.equal(await leave(),false);
    await page.evaluate(()=>document.querySelector('form').requestSubmit());
    assert.equal(await leave(),false);
    await page.selectOption('[name=status]','2');
    await finish();
    assert.equal(await leave(),false);
    await page.evaluate(()=>{window.dirty=false;});
    await page.fill('[name=other]','Manual edit');
    assert.equal(await leave(),false);
    await page.evaluate(()=>{window.dirty=false;});
    await page.selectOption('[name=status]','5');
    await finish({});
    assert.equal(await leave(),false);
    await page.evaluate(()=>guard.abort());
    await page.selectOption('[name=status]','2');
    assert.equal(await page.evaluate(()=>window.dirty),true);
});
