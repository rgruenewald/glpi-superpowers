const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

// Mimic GLPI registering the change handler on ready, then loading its subform asynchronously.
const fixture = `<form method="post" action="/glpi/front/massiveaction.php">
  <select name="massiveaction"><option>-1</option><option>Ticket:add_actor</option>
    <option>MassiveAction:update</option><option>MassiveAction:delete</option>
    <option>Ticket:merge_as_followup</option><option>CommonITILObject_CommonITILObject:add</option>
  </select><span></span>
  <script>$(function () {
    $('form').on('change','select[name=id_field]',function(){
      const field = {'Ticket:3':'priority','Ticket:7':'itilcategories_id','Ticket:12':'status'}[this.value];
      this.after(Object.assign(document.createElement('input'),{type:'hidden',name:'field',value:field}),
        Object.assign(document.createElement('input'),{type:'hidden',name:'search_options[Ticket]',value:this.value.split(':')[1]}));
    });
    $('form').on('change','select[name=actortype]',function(){
      const actor = this.value === '2' ? '_itil_assign' : '_itil_observer';
      this.insertAdjacentHTML('afterend','<select name="'+actor+'[_type]"><option>user</option></select><select name="'+actor+'[users_id]"><option>0</option><option>42</option></select>');
    });
    $('select[name=massiveaction]').on('change', function () {
      const [processor, action] = this.value.split(':');
      const target = this.nextElementSibling;
      let extra = '';
      if (action === 'add') extra = '<select name="itemtype_2"><option>0</option><option>Ticket</option></select>';
      if (action === 'add_actor') extra = '<select name="actortype"><option>0</option><option>2</option><option>3</option></select>';
      if (action === 'add') extra += '<select name="link"><option>1</option><option>2</option></select><select name="items_id_2"><option>0</option><option>42</option></select>';
      if (action === 'merge_as_followup') extra = '<select name="_mergeticket"><option>0</option><option>42</option></select>';
      if (action === 'update') extra = '<select name="id_field"><option>0</option><option>Ticket:3</option><option>Ticket:7</option><option>Ticket:12</option></select>'
        + '<select name="status"><option>1</option><option>4</option></select>'
        + '<select name="priority"><option>1</option><option>4</option></select>'
        + '<select name="itilcategories_id"><option>0</option><option>9</option></select>';
      setTimeout(() => target.innerHTML = extra + '<input name="processor" value="' + processor + '">'
        + '<input name="action" value="' + action + '"><input name="items[Ticket][31]" value="31">'
        + '<input name="items[Ticket][7]" value="7"><input type="submit" name="massiveaction" value="Post">', 10);
    });
  });</script>
</form>`;

test('native ticket actions use GLPI forms and only the explicit selection', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(3000);
  let response = fixture;
  const requests = [];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://glpi.invalid/**', route => {
    const request = route.request();
    if (request.method() === 'GET') return route.fulfill({contentType: 'text/html', body:
      '<input type="checkbox" name="item[Ticket][99]" checked><button id="anchor">Open</button>'});
    requests.push([request.url(), Object.fromEntries(new URLSearchParams(request.postData()))]);
    return route.fulfill({contentType: 'text/html', body: response});
  });
  await page.goto('https://glpi.invalid/glpi/front/ticket.php');
  await page.addScriptTag({path: require.resolve('jquery')});
  await page.addScriptTag({path: require.resolve('../public/js/workspace/native-actions.js')});
  await page.evaluate(() => {
    window.bootstrap = {Modal: class {
      constructor(node) { this.node = node; }
      show() {}
      hide() { this.node.dispatchEvent(new Event('hidden.bs.modal')); }
      dispose() {}
    }};
    function element(tag, className, text = '') {
      return Object.assign(document.createElement(tag), {className, textContent: text});
    }
    window.run = window.SuperpowersOverview.nativeActions({context:{quick:{statusClasses:{4:'itilstatus ti ti-circle-filled waiting'}}},root: '/glpi', t: s => s, element,
      button: label => Object.assign(element('button', '', label), {type:'button'})});
  });
  const open = action => page.evaluate(action => window.run({action, ids:[31, 7, 31], anchor:document.querySelector('#anchor')}), action);
  const cancel = () => page.getByText('Cancel').click();
  const submit = () => page.locator('form').evaluate(form => {
    const event = new SubmitEvent('submit', {bubbles:true, cancelable:true, submitter:form.querySelector('[type=submit]')});
    return form.dispatchEvent(event);
  });
  const target = {merge:'_mergeticket',link:'items_id_2',assign:'_itil_assign[users_id]',observer:'_itil_observer[users_id]'};
  const chooseTarget = action => page.locator('select[name="'+target[action]+'"]').selectOption('42');
  for (const ids of [[], [0], [1, -3], ['1'], [1.5], [Number.MAX_SAFE_INTEGER + 1]]) {
    assert.equal(await page.evaluate(ids => window.run({ids, action:'trash'}), ids), false);
  }
  assert.equal(requests.length, 0);
  for (const [action, operation, field] of [
    ['assign', 'Ticket:add_actor', '2'], ['observer', 'Ticket:add_actor', '3'],
    ['category', 'MassiveAction:update', 'Ticket:7'], ['priority', 'MassiveAction:update', 'Ticket:3'],
    ['status', 'MassiveAction:update', 'Ticket:12'], ['link', 'CommonITILObject_CommonITILObject:add', 'Ticket'],
    ['merge', 'Ticket:merge_as_followup'], ['trash', 'MassiveAction:delete'], ['native', '-1'],
  ]) {
    await open(action);
    assert.equal(await page.locator('h2').textContent(), 'Affected tickets: 2');
    assert.equal(await page.locator('p').textContent(), '#31, #7');
    if (operation !== '-1') {
      await page.locator('input[type="submit"]').waitFor();
      if (field) await page.waitForFunction(value => document.querySelector('span select').value === value, field);
      if (['status','priority'].includes(action)) {
        await page.getByRole('button',{name:'4',exact:true}).waitFor();
        assert.equal(await page.locator('i.itilstatus.waiting').count(), action === 'status' ? 1 : 0);
        assert.equal(await page.locator('[type=submit]').isDisabled(),true);
        await page.getByRole('button',{name:'4',exact:true}).click();
        assert.equal(await page.locator('[name='+action+']').inputValue(),'4');
      }
      if (action === 'category') {
        assert.equal(await page.locator('[type=submit]').isDisabled(),true);
        await page.locator('[name=itilcategories_id]').selectOption('9');
        assert.equal(await page.locator('[type=submit]').isEnabled(),true);
      }
      if (target[action]) await chooseTarget(action);
      assert.equal(await submit(), true);
    }
    assert.equal(await page.locator('select[name="massiveaction"]').inputValue(), operation);
    await cancel();
    assert.equal(await page.locator('input[type="checkbox"]').isChecked(), true);
    assert.equal(await page.locator('form').count(), 0);
  }
  await open('trash');
  await page.locator('input[type="submit"]').waitFor();
  await page.locator('form').evaluate(form => form.insertAdjacentHTML('beforeend', '<input name="items[Ticket][99]" value="99">'));
  assert.equal(await submit(), false);
  await page.getByRole('alert').waitFor();
  await cancel();
  // Missing GLPI permissions must not fall through to a different action or field.
  for (const [action, unavailable] of [['trash', 'MassiveAction:delete'], ['category', 'Ticket:7']]) {
    response = fixture.replace('>'+unavailable+'<', '>unavailable<');
    await open(action);
    await page.getByRole('alert').waitFor();
    assert.equal(await page.locator('form').count(), 0);
    await cancel();
  }
  for (const action of ['status','priority']) {
    for (const replacement of ['','disabled','multiple','unpicked','changed','duplicate']) {
      response = fixture;
      if (!replacement) response = fixture.replace('name="'+action+'"','name="unexpected"');
      if (['disabled','multiple'].includes(replacement)) {
        response = fixture.replace('name="'+action+'"',replacement+' name="'+action+'"');
      }
      await open(action);
      await page.waitForFunction(()=>document.querySelector('[name=id_field]')?.value.startsWith('Ticket:'));
      if (['changed','duplicate'].includes(replacement)) {
        await page.getByRole('button',{name:'4',exact:true}).click();
        await page.locator('select[name='+action+']').evaluate((node,mode)=>{
          if (mode === 'changed') node.value='1';
          else node.after(node.cloneNode(true));
        },replacement);
      }
      assert.equal(await submit(),false,action+' '+replacement);
      await page.getByRole('alert').waitFor();
      await cancel();
    }
  }
  response = fixture;
  for (const [action,name,value] of [['assign','actortype','3'],['observer','actortype','2'],
    ['assign','processor','MassiveAction'],['assign','action','delete'],['assign','massiveaction','MassiveAction:delete'],
    ['link','itemtype_2','User'],['status','id_field','Ticket:3'],['status','field','priority']]) {
    await open(action);
    await page.waitForFunction(()=>document.querySelector('span select')?.value !== '0' && document.querySelector('span select'));
    if (target[action]) await chooseTarget(action);
    if (action === 'status') await page.getByRole('button',{name:'4',exact:true}).click();
    await page.locator('form').evaluate((form,props)=>form.append(Object.assign(document.createElement('input'),props)),{name,value});
    assert.equal(await submit(),false,name);
    await page.getByRole('alert').waitFor();
    await cancel();
  }
  for (const action of ['assign','observer']) {
    for (const changed of [true,false]) {
      await open(action);
      await chooseTarget(action);
      await page.locator('form').evaluate((form,action) => {
        form.append(Object.assign(document.createElement('input'),{name:'_itil_'+action+'[alternative_email]'}));
      }, action);
      const address = page.locator('input[name$="[alternative_email]"]');
      await address.fill('chosen@example.test');
      if (changed) await address.evaluate(node => node.value = 'other@example.test');
      assert.equal(await submit(), !changed, action+' alternative email');
      await cancel();
    }
  }
  for (const action of Object.keys(target)) {
    for (const mode of ['empty','duplicate','changed']) {
      await open(action);
      const name = target[action];
      await page.locator('select[name="'+name+'"]').waitFor();
      if (mode !== 'empty') await chooseTarget(action);
      if (mode === 'duplicate') await page.locator('form').evaluate((form,name)=>{
        form.append(Object.assign(document.createElement('input'),{name,value:'99'}));
      }, action === 'assign' ? '_itil_requester[users_id]' : name);
      if (mode === 'changed') await page.locator('select[name="'+name+'"]').evaluate(node=>node.add(new Option('Other','99',true,true)));
      assert.equal(await submit(),false,action+' '+mode);
      await cancel();
    }
  }
  for (const mode of ['silent','explicit','missing','duplicate','wrong']) {
    const link = ['silent','explicit'].includes(mode);
    await open(link ? 'link' : 'status');
    if (link) {
      await chooseTarget('link');
      const kind = page.locator('select[name=link]');
      if (mode === 'explicit') await kind.selectOption('2');
      else await kind.evaluate(node=>node.value='2');
    } else {
      await page.getByRole('button',{name:'4',exact:true}).click();
      await page.locator('[name="search_options[Ticket]"]').evaluate((node,mode)=>{
        if (mode === 'missing') node.remove();
        else if (mode === 'duplicate') node.after(node.cloneNode());
        else node.value='3';
      },mode);
    }
    assert.equal(await submit(),mode === 'explicit',mode);
    await cancel();
  }
  assert.equal(requests.length, 53);
  for (const request of requests) assert.deepEqual(request, ['https://glpi.invalid/glpi/ajax/massiveaction.php',
    {'item[Ticket][31]':'1', 'item[Ticket][7]':'1'}]);
  assert.deepEqual(errors, []);
});
