const { test, expect } = require('@playwright/test');
const { compose, sql, mailIDs, openDock } = require('./status-helpers');
let capturedMail;
test.beforeEach(async ({request}) => { capturedMail = await mailIDs(request); });
test.afterEach(async ({request}, info) => {
 if (/stale|forged|UPDATE alone|profile lifecycle/.test(info.title)) expect(await mailIDs(request)).toEqual(capturedMail);
});
const fixture=()=>JSON.parse(compose('exec','-T','--user','www-data','glpi','php','/usr/local/bin/e2e-fixture.php','acl'));
async function login(page,user,ticket) {
 await page.goto('/'); await page.locator('#login_name').fill(user);
 await page.locator('#login_password').fill('E2E-local-only-123!'); await page.locator('[name=submit]').click();
 await page.goto('/front/ticket.form.php?id='+ticket);
}
function sendInput(token,ticket,extra={}) {
 return {_glpi_csrf_token:token,tickets_id:String(ticket),expected_status:'1',delivery_mode:'email',recipients_to:'status@example.test',subject:'Denied operation',body_html:'<p>Synthetic permissions test</p>',...extra};
}
for (const [locale, label, solved] of [
 ['fr_CA', 'Statut après l’action', 'Résolu'],
 ['pt_BR', 'Status após a ação', 'Solucionado'],
 ['es_ES', 'Estado posterior', 'Resuelto'],
 ['it_IT', 'Stato successivo', 'Risolto'],
 ['nl_NL', 'Status afterwards', 'Solved'],
]) {
 test('Ticketmailer uses the GLPI user language: '+locale,async({page})=>{
  const f=fixture();
  sql("UPDATE glpi_users SET language='"+locale+"' WHERE name='"+f.users.writer.login+"'");
  await login(page,f.users.writer.login,f.ownTicket);
  const picker=(await openDock(page)).locator('form.superpowers-compose .superpowers-status select');
  await expect(picker).toHaveAccessibleName(label);
  await expect(picker.locator('option[value=solved]')).toHaveText(solved);
 });
}
test('German solved option and unchanged status notice are translated',async({page})=>{
 const f=fixture();
 sql("UPDATE glpi_users SET language='de_DE' WHERE name='"+f.users.writer.login+"'");
 await login(page,f.users.writer.login,f.ownTicket);
 const dock=await openDock(page);
 const picker=dock.locator('form.superpowers-compose .superpowers-status select');
 await expect(picker).toHaveAccessibleName('Status danach');
 await expect(picker.locator('option[value=solved]')).toHaveText('Gelöst');
 const initial=await picker.inputValue();
 await picker.selectOption({label:'Gelöst'});
 const solve=dock.getByRole('button',{name:'Senden und lösen'});
 await expect(solve).toBeVisible();
 await expect(solve).toHaveAccessibleDescription('');
 await expect(dock).not.toContainText('als Lösung im Ticket');
 await expect(dock.locator('[name=set_solved]')).toBeChecked();
 await picker.selectOption(initial);
 sql('UPDATE glpi_tickets SET status=5 WHERE id='+f.ownTicket);
 await page.reload();
 await openDock(page);
 await expect(dock.locator('.alert[role=status]')).toContainText('Dieses Ticket ist gelöst oder geschlossen.');
 await expect(picker).toHaveCount(0);
});
async function prepareReply(page, ticket) {
 const dock = await openDock(page);
 const form = dock.locator('form.superpowers-compose');
 const csrf = await form.locator('[name=_glpi_csrf_token]').inputValue();
 const reply = await form.locator('[name=reply_token]').inputValue();
 expect(reply).not.toBe('');
 const input = sendInput(csrf, ticket, {reply_token:reply});
 // GLPI 12 uses tokenless CSRF protection. Prove this session and reply token
 // reach message validation before changing eligibility, without sending mail.
 const control = await page.request.post('/plugins/superpowers/front/send.php', {
   form:{...input, subject:''}, maxRedirects:0,
 });
 expect(control.status()).toBe(200);
 expect((await control.text()).includes('Subject is required.')).toBe(true);
 return input;
}
async function expectDeniedReply(page, form) {
 const response = await page.request.post('/plugins/superpowers/front/send.php', {form, maxRedirects:0});
 expect(response.status()).toBe(403);
 expect(sql('SELECT COUNT(*) FROM glpi_plugin_superpowers_logs WHERE tickets_id='+form.tickets_id)).toBe('0');
 expect(sql('SELECT COUNT(*) FROM glpi_itilfollowups WHERE itemtype="Ticket" AND items_id='+form.tickets_id)).toBe('0');
 expect(sql('SELECT status FROM glpi_tickets WHERE id='+form.tickets_id)).toBe(form.expected_status);
}
test('ticket UPDATE alone cannot bypass followup CREATE permission',async({page})=>{
 const f=fixture();
 sql("UPDATE glpi_profilerights SET rights=rights | 2 WHERE profiles_id="+f.users.reader.profile+" AND name='ticket'");
 // GLPI caches profile rights at login. Revoke ADDMY by removing the requester, not by editing the session.
 const user=sql("SELECT id FROM glpi_users WHERE name='"+f.users.reader.login+"'");
 sql("UPDATE glpi_profilerights SET rights=4 WHERE profiles_id="+f.users.reader.profile+" AND name='followup'");
 sql('INSERT INTO glpi_tickets_users (tickets_id,users_id,type) VALUES ('+f.ownTicket+','+user+',1)');
 await login(page,f.users.reader.login,f.ownTicket);
 const form=await prepareReply(page,f.ownTicket);
 sql('DELETE FROM glpi_tickets_users WHERE tickets_id='+f.ownTicket+' AND users_id='+user+' AND type=1');
 await expectDeniedReply(page,form);
 await page.reload();
 await expect(page.locator('.superpowers-action-reply')).toHaveCount(0);
 const response=await page.request.get('/plugins/superpowers/front/compose.php?tickets_id='+f.ownTicket);
 expect(response.status()).toBe(403);
 expect(await response.text()).not.toContain('class="superpowers-compose"');
});
test('profile lifecycle hides status actions and rejects forged waiting',async({page})=>{
 const f=fixture();
 sql("UPDATE glpi_profilerights SET rights=rights | 2 WHERE profiles_id="+f.users.writer.profile+" AND name='ticket'");
 sql("UPDATE glpi_profiles SET ticket_status='"+JSON.stringify({1:{4:0,5:0}})+"' WHERE id="+f.users.writer.profile);
 await login(page,f.users.writer.login,f.ownTicket);
 const dock=await openDock(page);
 await expect(dock.locator('form.superpowers-compose')).toBeVisible();
 await expect(dock.locator('form.superpowers-compose .superpowers-status option:is([value=waiting],[value=solved])')).toHaveCount(0);
 await expect(dock.locator('[name=set_waiting]')).toHaveCount(0); await expect(dock.locator('[name=set_solved]')).toHaveCount(0);
 const token=await dock.locator('form.superpowers-compose [name=_glpi_csrf_token]').inputValue();
 const response=await page.request.post('/plugins/superpowers/front/send.php',{form:sendInput(token,f.ownTicket,{reply_token:await dock.locator('[name=reply_token]').inputValue(),set_waiting:'1'})});
 expect(await response.text()).toContain('GLPI does not allow the selected ticket status change.');
 expect(sql('SELECT COUNT(*) FROM glpi_plugin_superpowers_logs WHERE tickets_id='+f.ownTicket)).toBe('0');
});

for (const allowed of [false,true]) {
 test('closed ticket with reopening '+allowed,async({page,request})=>{
  const before=await mailIDs(request); const f=fixture(); const profile=f.users.writer.profile;
  if (allowed) sql('UPDATE glpi_tickets SET status=6 WHERE id='+f.ownTicket);
  sql("UPDATE glpi_profilerights SET rights=rights | 4 WHERE profiles_id="+profile+" AND name='followup'");
  sql("UPDATE glpi_profiles SET ticket_status='"+JSON.stringify({6:{1:allowed?1:0,2:allowed?1:0}})+"' WHERE id="+profile);
  await login(page,f.users.writer.login,f.ownTicket);
  if (!allowed) {
   const form=await prepareReply(page,f.ownTicket);
   sql('UPDATE glpi_tickets SET status=6 WHERE id='+f.ownTicket);
   await expectDeniedReply(page,{...form,expected_status:'6'});
   await page.reload();
   await expect(page.locator('.superpowers-action-reply')).toHaveCount(0);
   expect(await mailIDs(request)).toEqual(before);
  } else {
   await openDock(page);
   const form=page.locator('#superpowers-dock form.superpowers-compose'); await expect(form).toBeVisible();
   await expect(form.locator('.superpowers-status select')).toHaveCount(0);
   await expect(form.locator('[name=set_waiting],[name=set_solved]')).toHaveCount(0);
   const token=await form.locator('[name=_glpi_csrf_token]').inputValue();
   await page.request.post('/plugins/superpowers/front/send.php',{form:sendInput(token,f.ownTicket,{reply_token:await form.locator('[name=reply_token]').inputValue(),expected_status:'6'})});
   expect(sql('SELECT timeline_status FROM glpi_plugin_superpowers_logs WHERE tickets_id='+f.ownTicket)).toBe('recorded');
   expect((await mailIDs(request)).length).toBe(before.length+1);
  }
  expect(sql('SELECT status FROM glpi_tickets WHERE id='+f.ownTicket)).toBe('6');
 });
}
test('authorized agent who is also the requester does not reopen the solved ticket',async({page,request})=>{
 const f=fixture();
 const user=sql("SELECT id FROM glpi_users WHERE name='"+f.users.writer.login+"'");
 sql('UPDATE glpi_tickets SET status=5,users_id_recipient='+user+' WHERE id='+f.ownTicket);
 sql('INSERT INTO glpi_tickets_users (tickets_id,users_id,type) VALUES ('+f.ownTicket+','+user+',1)');
 await login(page,f.users.writer.login,f.ownTicket); await openDock(page);
 const form=page.locator('#superpowers-dock form.superpowers-compose'); await expect(form).toBeVisible();
 const token=await form.locator('[name=_glpi_csrf_token]').inputValue(); const before=await mailIDs(request);
 await page.request.post('/plugins/superpowers/front/send.php',{form:sendInput(token,f.ownTicket,{reply_token:await form.locator('[name=reply_token]').inputValue(),expected_status:'5'})});
 expect(sql('SELECT timeline_status FROM glpi_plugin_superpowers_logs WHERE tickets_id='+f.ownTicket)).toBe('recorded');
 expect(sql('SELECT status FROM glpi_tickets WHERE id='+f.ownTicket)).toBe('5');
 expect((await mailIDs(request)).length).toBe(before.length+1);
});
test('missing mandatory location hides solving and rejects forged solution',async({page,request})=>{
 const f=JSON.parse(compose('exec','-T','--user','www-data','glpi','php','/usr/local/bin/e2e-fixture.php','status-required'));
 sql("UPDATE glpi_profilerights SET rights=rights | 2 WHERE profiles_id="+f.users.writer.profile+" AND name='ticket'");
 await login(page,f.users.writer.login,f.ownTicket); await openDock(page);
 const form=page.locator('#superpowers-dock form.superpowers-compose'); await expect(form).toBeVisible();
 await expect(form.locator('.superpowers-status option[value=solved]')).toHaveCount(0);
 await expect(form.locator('[name=set_solved]')).toHaveCount(0);
 const token=await form.locator('[name=_glpi_csrf_token]').inputValue(); const before=await mailIDs(request);
 const response=await page.request.post('/plugins/superpowers/front/send.php',{form:sendInput(token,f.ownTicket,{reply_token:await form.locator('[name=reply_token]').inputValue(),set_solved:'1'})});
 expect(await response.text()).toContain('GLPI does not allow the selected ticket status change.');
 expect(sql('SELECT COUNT(*) FROM glpi_plugin_superpowers_logs WHERE tickets_id='+f.ownTicket)).toBe('0');
 expect(sql('SELECT status FROM glpi_tickets WHERE id='+f.ownTicket)).toBe('1');
 expect(await mailIDs(request)).toEqual(before);
 // A filled required field restores the action; the fixture has solution rights.
 sql('UPDATE glpi_tickets SET locations_id='+f.location+' WHERE id='+f.ownTicket);
 await page.goto('/front/ticket.form.php?id='+f.ownTicket);
 await openDock(page);
 await form.locator('.superpowers-status select').selectOption('solved');
 await expect(form.locator('[name=set_solved]')).toBeChecked();
});
