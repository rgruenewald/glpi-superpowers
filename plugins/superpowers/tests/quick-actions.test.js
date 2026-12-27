const assert = require('node:assert/strict');
const {test} = require('node:test');
const {chromium} = require('playwright');

test('bulk, row, inline and private note actions keep separate targets across list replacements', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(3000);
  const writes = [];
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('https://glpi.test/**', route => {
    if (route.request().method() === 'GET') return route.fulfill({contentType:'text/html',body:'<main></main>'});
    const data = Object.fromEntries(new URLSearchParams(route.request().postData()));
    if (data.action === 'choices') return route.fulfill({json:{revision:'v1',source:'A',targets:[{id:0,name:'Root'},{id:2,name:'B'}]}});
    if (data.action === 'preview') return route.fulfill({json:{confirmation:'to'+data.target,status:'New'}});
    if (data.ids) return route.fulfill({json:{plans:data.ids.split(',').map(id=>({id:Number(id),revision:'r'+id}))}});
    if (!data.revision) return route.fulfill({json:{revision:'r'+data.id}});
    writes.push(data);
    if (data.action === 'claim') return route.fulfill({json:{revision:'new'}});
    return route.fulfill(data.id === '11' ? {status:409,json:{error:'conflict'}} : {json:{noted:Number(data.id)}});
  });
  await page.goto('https://glpi.test/front/ticket.php');
  for (const script of ['entity-picker','quick-write','quick-actions']) {
    await page.addScriptTag({path:require.resolve('../public/js/workspace/'+script+'.js')});
  }
  await page.addStyleTag({path:require.resolve('../public/css/quick-actions.css')});
  await page.evaluate(() => {
    window.nativeCalls = [];
    window.SuperpowersOverview.nativeActions = () => ({ids,action}) => nativeCalls.push({ids,action});
    const element = (tag,className,textContent='') => Object.assign(document.createElement(tag),{className,textContent});
    const button = (text,css) => Object.assign(element('button',css,text),{type:'button'});
    const context = {user:4,quick:{remember:true,bulk:true,row:true,inline:true,spam:'/spam',spamLabel:'Spam',spamLimit:'Maximum 50',primary:['status','note','spam'],more:['trash','claim','transfer']}};
    const mount = SuperpowersOverview.quickActions({context,element,button,t:s=>s,root:''});
    window.draw = ids => {
      const output = document.querySelector('main');
      output.innerHTML = '<div class="search-card"><div class="search-controls"></div>'
        + '<div class="massiveactions-control"><a class="btn">GLPI</a></div>'
        + '<table class="sp-tickets"><thead><tr><th><input type="checkbox" class="massive_action_checkbox"></th><th>Status</th></tr></thead><tbody>'
        + ids.map(id=>'<tr class="sp-open-ticket"><td><input type="checkbox" class="massive_action_checkbox" name="item[Ticket]['+id+']"></td>'
          + '<td data-searchopt-content-id="12">New</td></tr>').join('') + '</tbody></table></div>';
      output.querySelector('thead input').onclick = event => {
        for (const box of output.querySelectorAll('tbody input')) box.checked = event.target.checked;
      };
      mount(output);
      mount(output);
    };
    draw([11,12,13]);
  });
  assert.equal(await page.locator('.sp-selection').isVisible(),false);
  const boxes = page.locator('tbody input');
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await page.locator('.sp-selection [data-action=status]').click();
  await page.locator('.sp-actions-column button').nth(2).click();
  const menu = page.locator('.sp-actions-pop');
  assert.deepEqual(await menu.locator('h6').allTextContents(),['Ticket details','Add and link','Organize','Delete']);
  assert.deepEqual(await menu.locator('button').allTextContents(),[
    'Status','Internal note','Assign to me','Ticket transfer','Move to trash','Spam','Other GLPI actions',
  ]);
  await menu.locator('[data-action=trash]').click();
  const extra = page.getByRole('button',{name:'More actions',exact:true});
  assert.equal(await extra.textContent(),'');
  await extra.click();
  assert.equal(await menu.locator('[data-action=spam]').count(),0);
  await page.keyboard.press('Escape');
  await page.locator('.sp-cell-edit').nth(2).click();
  assert.deepEqual(await page.evaluate(()=>nativeCalls),[
    {ids:[11,12],action:'status'},{ids:[13],action:'trash'},{ids:[13],action:'status'},
  ]);
  const header = page.locator('thead input');
  await header.check();
  await page.locator('.sp-selection [data-action=note]').click();
  await page.locator('textarea').fill('Private');
  const canLeave = () => page.evaluate(()=>window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
  assert.equal(await canLeave(),false);
  page.once('dialog',dialog=>dialog.dismiss());
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('textarea').inputValue(),'Private');
  await page.locator('dialog .btn-primary').click();
  await page.getByText('Close',{exact:true}).waitFor();
  assert.equal(await canLeave(),false);
  page.once('dialog',dialog=>dialog.accept());
  await page.getByText('Close',{exact:true}).click();
  await page.locator('dialog').waitFor({state:'detached'});
  assert.equal(await canLeave(),true);
  assert.deepEqual(writes,['11','12','13'].map(id=>({id,revision:'r'+id,note:'Private',action:'note'})));
  assert.equal(await boxes.first().isChecked(),true);
  assert.equal(await boxes.nth(1).isChecked(),false);
  assert.deepEqual(await header.evaluate(el=>[el.checked,el.indeterminate]),[false,true]);
  await header.click();
  assert.equal(await page.locator('tbody input:checked').count(),3);
  await page.getByLabel('Clear selection').click();
  assert.equal(await page.locator('.sp-selection').isVisible(),false);
  await page.evaluate(()=>draw([15]));
  await boxes.first().check();
  await page.locator('.sp-selection [data-action=status]').click();
  assert.deepEqual(await page.evaluate(()=>nativeCalls.at(-1)),{ids:[15],action:'status'});
  await page.locator('.sp-selection [data-action=note]').click();
  await page.locator('textarea').fill('Complete');
  await page.locator('dialog .btn-primary').click();
  await page.getByText('Close',{exact:true}).waitFor();
  assert.equal(await canLeave(),true);
  await page.getByText('Close',{exact:true}).click();
  assert.equal(writes.at(-1).id,'15');
  await page.locator('dialog').waitFor({state:'detached'});
  await page.evaluate(()=>{
    document.querySelector('main').className='search-display-data';
    window.jQuery = () => ({data:()=>({getView:()=>({refreshResults(){draw([22,21]);}})})});
    draw([21,22]);
  });
  await boxes.first().check();
  await page.locator('.sp-actions-column button').nth(1).click();
  await page.locator('.sp-actions-pop [data-action=claim]').click();
  await page.locator('dialog .btn-primary').click();
  await page.getByText('Close',{exact:true}).click();
  await page.locator('dialog').waitFor({state:'detached'});
  assert.equal(await boxes.first().getAttribute('name'),'item[Ticket][22]');
  assert.equal(await boxes.first().isChecked(),false);
  assert.equal(await boxes.nth(1).isChecked(),true);
  assert.equal(await page.locator('.sp-selection strong').textContent(),'Selected: 1');
  await page.locator('.sp-actions-column button').first().click();
  await page.locator('.sp-actions-pop [data-action=transfer]').click();
  const target = page.locator('dialog .form-select');
  await target.click();
  await page.getByRole('searchbox').fill('Root');
  await page.getByRole('button',{name:'Favorite destination: Root'}).click();
  await page.getByText('Favorite destinations',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Root',exact:true}).click();
  const move = page.locator('dialog .btn-primary');
  await page.locator('dialog .btn-primary:enabled').waitFor();
  await target.evaluate(node=>node.value='2');
  await move.click();
  assert.equal(await page.locator('dialog .sp-impact').textContent(),'');
  assert.equal(await move.isDisabled(),true);
  assert.equal(writes.some(row=>row.action==='move'),false);
  await target.click();
  await page.locator('.sp-target-tree').getByRole('button',{name:'Root',exact:true}).click();
  await page.locator('dialog .btn-primary:enabled').click();
  await page.getByText('Close',{exact:true}).waitFor();
  assert.equal(writes.at(-1).target,'0');
  assert.equal(writes.at(-1).confirmation,'to0');
  await page.getByText('Close',{exact:true}).click();
  await page.evaluate(()=>draw([42,43]));
  await boxes.first().check();
  await page.locator('.sp-actions-column button').last().click();
  const rowSpam = page.waitForRequest('**/spam?source=row&ids=43',{timeout:3000});
  await page.route('**/spam?source=row&ids=43', route => route.fulfill({status:204}));
  await menu.locator('[data-action=spam]').click();
  await rowSpam;
  await page.evaluate(()=>draw(Array.from({length:51},(_,i)=>i+1)));
  await header.check();
  const spam = page.locator('.sp-selection [data-action=spam]');
  await spam.click();
  assert.equal(await page.locator('.sp-selection strong').textContent(),'Maximum 50');
  assert.equal(new URL(page.url()).pathname,'/front/ticket.php');
  await boxes.last().uncheck();
  await spam.click();
  await page.waitForURL('**/spam?**');
  assert.equal(new URL(page.url()).searchParams.get('source'),'bulk');
  assert.equal(new URL(page.url()).searchParams.get('ids'),Array.from({length:50},(_,i)=>i+1).join(','));
  assert.deepEqual(errors,[]);
});

test('claim preflight batches stop on failure or close and keep the last single request', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.addScriptTag({path:require.resolve('../public/js/workspace/quick-write.js')});
  const run = mode => page.evaluate(async mode => {
    const calls = [];
    const element = (tag,className,textContent='') => Object.assign(document.createElement(tag),{className,textContent});
    const button = (text,css) => element('button',css,text);
    const open = SuperpowersOverview.quickWrite({root:'',element,button,t:s=>s});
    window.fetch = async (_, {body}) => {
      calls.push(Object.fromEntries(body));
      if (body.has('id')) return Response.json({revision:'single'});
      const plans = body.get('ids').split(',').map(id=>({id:Number(id),revision:'r'+id}));
      if (mode === 'close') document.querySelector('dialog[open]').close();
      if (mode === 'denied') plans.splice(1,9,{id:2});
      if (mode === 'assigned') plans.splice(1,9,{id:2,unavailable:'Assigned to you'});
      if (mode === 'wrong') plans.reverse();
      if (mode === 'short') plans.pop();
      return Response.json({plans});
    };
    const ids = Array.from({length:11},(_,i)=>i+1);
    const ready = open({action:'claim',label:'Claim',ids,anchor:document.body});
    const dialog = document.querySelector('dialog');
    await ready;
    const disabled = dialog.querySelector('.btn-primary').disabled;
    const status = dialog.querySelector('[role=status]').textContent;
    dialog.remove();
    return {calls,disabled,status};
  }, mode);
  const first = {action:'claim',ids:'1,2,3,4,5,6,7,8,9,10'};
  assert.deepEqual(await run('ok'),{calls:[first,{id:'11',action:'claim'}],disabled:false,status:''});
  const failed = ': Check permissions and reload the ticket.';
  for (const [mode,status] of [['denied','#2'+failed],['wrong','#1'+failed],['short','#10'+failed],
    ['assigned','#2: Assigned to you'],['close','Checking permissions …']]) {
    assert.deepEqual(await run(mode),{calls:[first],disabled:true,status});
  }
});

test('selection bar and German row menu honor configured placements, permissions and grouping', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(3000);
  await page.addScriptTag({path:require.resolve('../public/js/workspace/quick-actions.js')});
  await page.addScriptTag({path:require.resolve('../public/js/locales/de.js')});
  await page.evaluate(() => {
    const api = window.SuperpowersOverview;
    api.nativeActions = api.quickWrite = () => () => {};
    const element = (tag,className,textContent='') => Object.assign(document.createElement(tag),{className,textContent});
    const button = (text,css) => element('button',css,text);
    window.layout = allowed => {
      document.body.innerHTML = '<div class="search-card"><div class="search-controls"></div>'
        + '<div class="massiveactions-control"><a class="btn">GLPI</a></div>'
        + '<table class="sp-tickets"><thead><tr><th>ID</th></tr></thead><tbody><tr class="sp-open-ticket">'
        + '<td><input checked type="checkbox" class="massive_action_checkbox" name="item[Ticket][81]"></td></tr></tbody></table></div>';
      const quick = {bulk:true,row:true,primary:['claim','assign','status','transfer','spam','trash'],
        more:['note','priority','category','observer','link','merge'],spam:allowed && '/spam',spamLabel:'Als Spam markieren',transfer:allowed};
      api.quickActions({context:{quick},element,button,t:window.SuperpowersTranslate})(document.body);
    };
    layout(true);
  });
  const actions = selector => page.locator(selector + ' [data-action]').evaluateAll(nodes=>nodes.map(n=>n.dataset.action));
  assert.deepEqual(await actions('.sp-selection'),['claim','assign','status','transfer','spam','trash']);
  await page.getByRole('button',{name:'Weitere Aktionen',exact:true}).click();
  assert.deepEqual(await actions('.sp-actions-pop'),['category','priority','note','link','merge','observer','native']);
  await page.keyboard.press('Escape');
  await page.locator('.sp-actions-column button').click();
  assert.deepEqual(await actions('.sp-actions-pop'),['category','priority','status','note','link','merge','observer','claim','transfer','assign','spam','trash','native']);
  await page.evaluate(()=>layout(false));
  await page.locator('.sp-actions-column button').click();
  assert.equal(await page.locator('[data-action=spam], [data-action=transfer]').count(),0);
});

test('settings group actions, sort labels and serialize keyboard and drag changes', async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(3000);
  const placements = ['primary', 'more', 'off'];
  const item = (name, group) => '<div data-quick-item draggable="true"><strong>' + name + '</strong>'
    + '<input type="hidden" name="quick_order[' + name + ']">'
    + '<button type="button" data-quick-move="up">Up</button><button type="button" data-quick-move="down">Down</button>'
    + '<select name="quick_actions[' + name + ']">' + placements.map(key => '<option ' + (key===group?'selected':'') + '>' + key + '</option>').join('') + '</select></div>';
  await page.setContent('<html lang="de"><div id="superpowers-settings"><form class="sp-detail" data-autosave><div id="sp-quick-actions">'
    + '<button type="button" data-quick-sort>Sort</button>' + placements.map((group,i) => '<section data-quick-group="' + group + '"><h4>' + group + '</h4>'
    + [['Ticket','Ändern'],['Note'],[]][i].map(name=>item(name,group)).join('') + '</section>').join('')
    + '<div data-quick-preview></div></div></form></div></html>');
  await page.addScriptTag({path:require.resolve('../public/js/modules.js')});
  await page.evaluate(() => {
    window.posts = [];
    window.fetch = async (_, {method, body}) => {
      if (method === 'POST') posts.push(Object.fromEntries(body));
      return Response.json({saved:true});
    };
  });
  await page.addScriptTag({path:require.resolve('../public/js/autosave.js')});
  const saved = async count => {
    await page.locator('#sp-save-status.bg-success').waitFor();
    assert.equal(await page.evaluate(() => posts.length), count);
  };
  assert.deepEqual(await page.locator('[data-quick-preview] span').allTextContents(),['Ticket','Ändern','…']);
  await page.click('[data-quick-sort]');
  await saved(1);
  assert.deepEqual(await page.locator('strong').allTextContents(),['Ändern','Ticket','Note']);
  await page.locator('[data-quick-move=down]').first().press('Enter');
  await saved(2);
  await page.locator('select').nth(1).selectOption('off');
  await saved(3);
  assert.equal(await page.evaluate(() => posts[2]['quick_order[Ändern]']), '30');
  await page.locator('[data-quick-group=more] strong').dragTo(page.locator('[data-quick-group=primary] h4'));
  await saved(4);
  assert.deepEqual(await page.locator('[data-quick-preview] span').allTextContents(),['Note','Ticket']);
  const data = await page.evaluate(()=>Object.fromEntries(new FormData(document.querySelector('form'))));
  assert.equal(data['quick_actions[Ändern]'],'off');
  assert.equal(data['quick_actions[Note]'],'primary');
  assert.ok(+data['quick_order[Note]'] < +data['quick_order[Ticket]']);
});
