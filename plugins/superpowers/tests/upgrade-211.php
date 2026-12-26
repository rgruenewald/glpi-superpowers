<?php
// This fixture runs only on the synthetic, isolated upgrade stack.
if (PHP_SAPI !== 'cli' || getenv('SUPERPOWERS_E2E') !== '1' || getenv('GLPI_SMTP_HOST') !== 'mailpit') {
    exit(1);
}
require '/var/www/html/vendor/autoload.php';
(new Glpi\Kernel\Kernel())->boot();
global $DB;
$_SESSION['glpicronuserrunning'] = 'upgrade-test';
$legacy = 'glpi_plugin_ticketmailer_';
$target = 'glpi_plugin_superpowers_';
$root = GLPI_PLUGIN_DOC_DIR;
$filename = str_repeat('a', 32) . '.txt';
function verify211(bool $ok, string $reason): void
{
    if (!$ok) {
        throw new RuntimeException($reason);
    }
}
if ($argv[1] === 'defaults') {
    verify211(PLUGIN_TICKETMAILER_VERSION === '2.11.0', 'Expected active Ticketmailer 2.11.0');
    $settings = PluginTicketmailerConfig::interfaceSettings();
    verify211($settings['show_action_solution'] && !PluginTicketmailerConfig::unifiedReplies()
        && !isset($settings['pin_native_validation']), 'Unexpected Ticketmailer defaults');
    exit;
}
if ($argv[1] === 'verify-defaults' || $argv[1] === 'verify') {
    verify211(PLUGIN_SUPERPOWERS_VERSION === $argv[2], 'Unexpected Superpowers version');
    $settings = PluginSuperpowersConfig::interfaceSettings();
    $separate = $argv[1] === 'verify-defaults';
    verify211($settings['pin_native_solution'] === $separate && $settings['pin_native_validation'] === false
        && $settings['public_reply'] === !$separate, 'Unexpected imported actions');
    echo $separate ? "Imported separate Solution only\n" : "Imported unified replies with both pins off\n";
    if ($separate) {
        exit;
    }
}
if ($argv[1] === 'seed') {
    verify211(PLUGIN_TICKETMAILER_VERSION === '2.11.0', 'Expected active Ticketmailer 2.11.0');
    $id = (new Ticket())->add(['name' => 'Upgrade specimen', 'content' => 'Original', 'entities_id' => 0,
        '_users_id_requester' => 2, '_disablenotif' => true]);
    verify211($id > 0, 'Ticket creation failed');
    $ticket = new Ticket();
    $ticket->getFromDB($id);
    PluginTicketmailerConfig::saveGlobalPreferences(['unified_replies' => 1, 'show_action_reply' => 1, 'show_action_internal_note' => 1]);
    Config::setConfigurationValues('plugin:ticketmailer', ['creation_0_4' => 'exclusive']);
    $DB->insert($legacy . 'reply_policies', ['entities_id' => 0, 'profiles_id' => 4, 'mode' => 'promoted']);
    $DB->doQuery('CREATE TABLE glpi_plugin_agentnotifications_preferences (id INT PRIMARY KEY, users_id INT, entities_id INT, notify_new INT, notify_assigned INT, notify_assignment INT)');
    $DB->doQuery('INSERT INTO glpi_plugin_agentnotifications_preferences VALUES (1,2,0,0,1,0)');
    Config::setConfigurationValues('plugin:agentnotifications', ['settings' => '{"notifications":"1","agent_profiles":"4"}']);
    mkdir("$root/ticketmailer/$id", 0700, true);
    file_put_contents("$root/ticketmailer/$id/$filename", 'original attachment');
    $files = [['id' => str_repeat('a', 32), 'stored' => $filename, 'filename' => 'original.txt', 'mime' => 'text/plain']];
    $body = PluginTicketmailerTimeline::buildContent(['log_id' => 77, 'subject' => 'Original mail', 'attachments' => $files, 'body_html' => 'Original public text']);
    $followup = (new ITILFollowup())->add(['itemtype' => 'Ticket', 'items_id' => $id, 'content' => $body, 'users_id' => 2, 'is_private' => 0, '_disablenotif' => 1]);
    verify211($followup > 0, 'Missing history');
    PluginTicketmailerHistory::attachOutboundDocuments($ticket, $files);
    $DB->insert($legacy . 'logs', ['id' => 77, 'tickets_id' => $id, 'users_id' => 2, 'sent_at' => '2025-01-02 12:00:00',
        'subject' => 'Original mail', 'body_html' => 'Original public text', 'recipients_to' => '["sample@example.test"]',
        'status' => 'sent', 'timeline_status' => 'recorded', 'followups_id' => $followup, 'attachments' => json_encode($files)]);
    echo $id . PHP_EOL;
    exit;
}
$old = $argv[1] === 'restore';
if ($old) {
    verify211(PLUGIN_TICKETMAILER_VERSION === '2.11.0' && !$DB->tableExists($target . 'logs'), 'Restore failed');
} else {
    foreach (['logs', 'configs', 'reply_policies'] as $suffix) {
        $rows = iterator_to_array($DB->request(['FROM' => $legacy . $suffix]));
        if ($suffix === 'logs') {
            // Ticketmailer 2.11 did not record the sender address.
            $rows = array_map(static fn(array $row): array => $row + ['sender_email' => null], $rows);
        }
        verify211(count($rows) === 1 && $rows === iterator_to_array($DB->request(['FROM' => $target . $suffix])), "Changed $suffix");
    }
    $prefs = $DB->request(['FROM' => $target . 'notification_preferences'])->current();
    verify211($prefs && (int) $prefs['users_id'] === 2 && (int) $prefs['entities_id'] === 0 && $prefs['notify_assigned']
        && !$prefs['notify_unassigned'] && !$prefs['notify_assignment'] && !$prefs['notify_new'], 'Preferences changed');
    $config = Config::getConfigurationValues('plugin:superpowers');
    verify211(!array_diff_assoc(Config::getConfigurationValues('plugin:ticketmailer'), $config)
        && $config['public_reply'] === '1' && !array_filter(json_decode($config['modules'], true)), 'Settings changed');
}
$log = $DB->request(['FROM' => $legacy . 'logs', 'WHERE' => ['id' => 77]])->current();
$id = (int) $log['tickets_id'];
$entry = $DB->request(['FROM' => 'glpi_itilfollowups', 'WHERE' => ['id' => $log['followups_id']]])->current();
verify211(!$entry['is_private'] && str_contains($entry['content'], 'Original public text'), 'Lost followup');
foreach ($old ? ['ticketmailer'] : ['ticketmailer', 'superpowers'] as $key) {
    verify211(file_get_contents("$root/$key/$id/$filename") === 'original attachment', 'Lost attachment');
}
$link = $DB->request(['FROM' => 'glpi_documents_items', 'WHERE' => ['itemtype' => 'Ticket', 'items_id' => $id]])->current();
$doc = $DB->request(['FROM' => 'glpi_documents', 'WHERE' => ['id' => $link['documents_id']]])->current();
verify211(file_get_contents(GLPI_DOC_DIR . '/' . $doc['filepath']) === 'original attachment', 'Lost GLPI document');
echo 'Verified ' . ($old ? 'restored Ticketmailer 2.11.0' : 'migrated Superpowers ' . $argv[2]) . PHP_EOL;
