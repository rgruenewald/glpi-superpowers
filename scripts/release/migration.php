<?php
// Disposable integration fixture. GLPI owns the connection and migration API.
require '/var/www/html/vendor/autoload.php';
(new Glpi\Kernel\Kernel())->boot();
global $DB;
require_once GLPI_ROOT . '/plugins/superpowers/setup.php';
require_once GLPI_ROOT . '/plugins/superpowers/inc/hook.class.php';
$tables = ['glpi_plugin_superpowers_logs', 'glpi_plugin_superpowers_configs', 'glpi_plugin_superpowers_reply_policies', 'glpi_plugin_superpowers_spam_cursors'];
function schemaSnapshot($DB, array $tables): array {
    $result = [];
    foreach ($tables as $table) {
        $columns = $DB->doQuery('SHOW COLUMNS FROM ' . $table);
        while ($row = $DB->fetchAssoc($columns)) {
            $result[$table][$row['Field']] = [$row['Type'], $row['Null'], $row['Default'], $row['Extra']];
        }
        ksort($result[$table]);
    }
    return $result;
}
$baseline = '/tmp/superpowers-schema.json';
if (in_array('--snapshot', $argv, true)) {
    require_once GLPI_ROOT . '/plugins/superpowers/src/Modules.php';
    if (in_array(true, GlpiPlugin\Superpowers\Modules::selected(), true)) {
        throw new RuntimeException('Modules must be disabled after fresh installation');
    }
    Config::setConfigurationValues('plugin:superpowers', ['modules' => json_encode(['mailer' => true])]);
    if (!GlpiPlugin\Superpowers\Modules::enabled('mailer')) {
        throw new RuntimeException('Could not enable the mailer fixture');
    }
    $snapshot = schemaSnapshot($DB, $tables);
    foreach ($snapshot as $columns) {
        foreach ($columns as $name => [$type]) {
            if (in_array($name, ['id', 'users_id', 'tickets_id', 'followups_id', 'entities_id', 'notificationtemplates_id', 'profiles_id'], true) && !str_contains($type, 'unsigned')) {
                throw new RuntimeException("Signed key: $name");
            }
        }
    }
    if ($snapshot[$tables[0]]['sent_at'][0] !== 'timestamp') {
        throw new RuntimeException('Expected timestamp for sent_at');
    }
    file_put_contents($baseline, json_encode($snapshot, JSON_THROW_ON_ERROR));
    exit(0);
}
$patch = in_array('--patch', $argv, true);
if ($patch) {
    foreach ([['sent_at' => '2040-01-01 12:00:00'], ['followups_id' => -1]] as $invalid) {
        $DB->update($tables[0], $invalid, ['id' => 42]);
        try {
            PluginSuperpowersHook::migrateSchema();
            throw new RuntimeException('Unsafe migration accepted');
        } catch (RuntimeException $error) {
            if (!str_starts_with($error->getMessage(), 'Unsafe key or timestamp')) {
                throw $error;
            }
        }
        $DB->update($tables[0], ['sent_at' => '2025-01-15 12:34:56', 'followups_id' => 17], ['id' => 42]);
    }
}
if (!PluginSuperpowersHook::migrateSchema()) {
    throw new RuntimeException('Migration failed');
}
$expected = json_decode(file_get_contents($baseline), true, 512, JSON_THROW_ON_ERROR);
if ($expected !== schemaSnapshot($DB, $tables)) {
    throw new RuntimeException('Migrated schema differs from fresh installation');
}
$audit = $DB->request(['FROM' => $tables[0], 'WHERE' => ['subject' => 'schema-fixture']])->current();
if (!$audit || $audit['sent_at'] !== '2025-01-15 12:34:56' || (int) $audit['id'] !== 42 || ($patch ? (int) $audit['followups_id'] !== 17 : $audit['followups_id'] !== null)) {
    throw new RuntimeException('Audit data changed during migration');
}
if ($audit['timeline_status'] !== ($patch ? 'pending' : 'recorded')
    || countElementsInTable($tables[3], ['id' => 42, 'binding' => str_repeat('a', 64), 'validity' => 100,
        'last_uid' => 4294967295, 'cycle_max_uid' => 0]) !== 1) {
    throw new RuntimeException('Unexpected audit backfill or changed receiver cursor');
}
if (in_array('--cleanup', $argv, true)) {
    // Reproduce interrupted expansion and a partial backfill alongside real pending/failed entries.
    $DB->doQuery("ALTER TABLE $tables[0] MODIFY timeline_status ENUM('pending','recorded','failed') NULL DEFAULT NULL");
    $cases = [43 => ['sent', null, 'recorded'], 44 => ['failed', null, 'recorded'], 45 => ['pending', null, 'pending'],
        46 => ['sent', 'pending', 'pending'], 47 => ['failed', 'pending', 'pending'], 48 => ['sent', 'failed', 'failed']];
    foreach ($cases as $id => [$status, $timeline]) {
        $DB->insert($tables[0], ['id' => $id, 'tickets_id' => 7, 'users_id' => 9, 'subject' => 'recovery-fixture',
            'recipients_to' => '[]', 'status' => $status, 'timeline_status' => $timeline]);
    }
    foreach (['resume', 'repeat'] as $pass) {
        if (!PluginSuperpowersHook::migrateSchema() || $expected !== schemaSnapshot($DB, $tables)) {
            throw new RuntimeException("Schema mismatch on $pass");
        }
        foreach ($cases as $id => [$status, , $result]) {
            if (countElementsInTable($tables[0], ['id' => $id, 'status' => $status, 'timeline_status' => $result]) !== 1) {
                throw new RuntimeException("Audit recovery mismatch on $pass for $id");
            }
        }
    }
    $DB->delete($tables[0], ['id' => array_keys($cases), 'subject' => 'recovery-fixture']);
    $DB->delete($tables[3], ['id' => 42, 'binding' => str_repeat('a', 64)]);
    $DB->delete($tables[0], ['id' => 42, 'subject' => 'schema-fixture']);
}
echo "Migration and idempotent re-run match fresh schema.\n";
