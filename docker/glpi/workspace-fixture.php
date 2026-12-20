<?php
// Only run via stdin in the disposable workspace smoke stack.
use GlpiPlugin\Superpowers\Modules;

if (PHP_SAPI !== 'cli' || getenv('SUPERPOWERS_E2E') !== '1' || getenv('GLPI_SMTP_HOST') !== 'mailpit'
    || !preg_match('/^workspace-[0-9a-f]{16}-sp2$/D', (string) getenv('SP_DISPOSABLE_WORKSPACE'))) {
    exit(1);
}
$argv[1] = 'acl';
ob_start();
require '/usr/local/bin/e2e-fixture.php';
$data = json_decode(ob_get_clean(), true, flags: JSON_THROW_ON_ERROR);
$writer = $data['users']['writer'];
$profileId = (string) $writer['profile'];
$save = static function (string $section, array $input): void {
    Modules::save($section, $input + ['complete' => '1', 'revision' => Modules::revision()]);
};
$save('layout', ['header_mode' => 'compact']);
$save('overview', ['overview' => '1']);
$save('details', [
    'details' => '1',
    'setup_profiles' => ['details' => [$profileId]],
    'transfer_present' => '1',
    'transfer_profiles' => [$profileId],
]);
$save('audience', ['feature' => 'navigation', 'profiles' => [$profileId]]);
foreach (['workspace', 'interface', 'mailer'] as $module) {
    $save('toggle', ['module' => $module, 'enabled' => '1']);
}
$owner = (int) array_key_first((new User())->find(['name' => $writer['login']]));
$groupId = (new Group())->add(['name' => 'Workspace group', 'entities_id' => $data['entity'], 'is_assign' => 1]);
if (!$owner || !$groupId) {
    throw new RuntimeException('Workspace actors missing');
}
$data['assigned'] = addTicket($data['entity']);
$DB->insert('glpi_tickets_users', ['tickets_id' => $data['assigned'], 'type' => CommonITILActor::ASSIGN, 'users_id' => $owner]);
$DB->insert('glpi_groups_tickets', ['tickets_id' => $data['ownTicket'], 'type' => CommonITILActor::ASSIGN, 'groups_id' => $groupId]);
foreach (['assigned' => 'Person assigned', 'ownTicket' => 'Group only', 'childTicket' => 'Child case', 'foreignTicket' => 'Outside scope'] as $key => $title) {
    $DB->update('glpi_tickets', ['name' => $title], ['id' => $data[$key]]);
}
$data['child'] = (int) $child;
$data['foreign'] = (int) $foreign;
$data['foreignName'] = 'E2E foreign ' . $suffix;
$DB->insert('glpi_savedsearches', [
    'itemtype' => Ticket::class, 'users_id' => $owner, 'name' => 'Child inbox', 'is_private' => 1,
    'entities_id' => $data['entity'], 'is_recursive' => 1,
    'query' => http_build_query(['sp_scope' => $child . ':0', 'criteria' => [
        ['field' => '12', 'searchtype' => 'equals', 'value' => 'notold'],
    ]]),
]);
echo json_encode($data, JSON_THROW_ON_ERROR);
