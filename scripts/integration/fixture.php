<?php
// Only in the disposable release stack. Reuse its synthetic ticket and mail settings.
if (($argv[1] ?? '') === 'standard') {
    if (PHP_SAPI !== 'cli' || getenv('SUPERPOWERS_E2E') !== '1' || getenv('GLPI_SMTP_HOST') !== 'mailpit') {
        exit(1);
    }
    require '/var/www/html/vendor/autoload.php';
    (new Glpi\Kernel\Kernel())->boot();
    Config::setConfigurationValues('plugin:superpowers', ['creation_0_0' => 'standard']);
    exit;
}
ob_start();
require '/usr/local/bin/e2e-fixture.php';
$data = json_decode(ob_get_clean(), true, flags: JSON_THROW_ON_ERROR);
Config::setConfigurationValues('plugin:superpowers', [
    'modules' => '{}',
    'creation_0_0' => 'exclusive',
    'pin_native_solution' => '1',
]);
$user = new User();
if (!$user->getFromDBbyName('glpi')) {
    throw new RuntimeException('Missing local admin');
}
$_SESSION['glpiID'] = $user->getID();
$_SESSION['glpiactiveentities_string'] = '0';
$incoming = (new ITILFollowup())->add([
    'itemtype'=>Ticket::class, 'items_id'=>$data['ticket'], 'users_id'=>0,
    'content'=>'Synthetic incoming reply', '_disablenotif'=>1,
]);
if (!$incoming) {
    throw new RuntimeException('Missing timeline fixture');
}
foreach ([0=>'request@example.org', $incoming=>'reply@example.org'] as $followup=>$email) {
    $DB->insert('glpi_plugin_superpowers_senders', [
        'tickets_id'=>$data['ticket'], 'followups_id'=>$followup, 'email'=>$email,
    ]);
}
$outgoing = (new ITILFollowup())->add([
    'itemtype'=>Ticket::class, 'items_id'=>$data['ticket'], 'users_id'=>$user->getID(),
    'content'=>'Synthetic outgoing reply', '_disablenotif'=>1,
]);
if (!$outgoing || !$DB->insert('glpi_plugin_superpowers_logs', [
    'tickets_id'=>$data['ticket'], 'users_id'=>$user->getID(), 'followups_id'=>$outgoing,
    'status'=>'sent', 'timeline_status'=>'recorded', 'subject'=>'Test', 'recipients_to'=>'[]',
    'sender_email'=>'service@example.org',
])) {
    throw new RuntimeException('Missing outbound fixture');
}
$data['entity'] = (new Entity())->add(['name' => 'Sample team', 'entities_id' => 0]);
$data['article'] = (new KnowbaseItem())->add([
    'name' => 'Sample guide', 'answer' => '<h1>Reading guide</h1><p>Sample article</p>',
]);
$data['search'] = (new SavedSearch())->add([
    'name' => 'Sample tickets', 'itemtype' => Ticket::class, 'users_id' => $user->getID(),
    'type' => SavedSearch::SEARCH, 'is_private' => 0, 'is_recursive' => 1, 'entities_id' => 0,
    // A custom search, not a duplicate of the built-in All preset.
    'url' => '/front/ticket.php?criteria[0][field]=1&criteria[0][searchtype]=contains&criteria[0][value]=Ticketmailer&criteria[0][link]=AND',
]);
if (in_array(false, $data, true)) {
    throw new RuntimeException('Could not create Superpowers fixtures');
}
echo json_encode($data, JSON_THROW_ON_ERROR) . PHP_EOL;
