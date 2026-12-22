<?php
// Disposable integration fixture. GLPI owns the connection and migration API.
require '/var/www/html/vendor/autoload.php';
(new Glpi\Kernel\Kernel())->boot();
global $DB;
require_once GLPI_ROOT . '/plugins/superpowers/setup.php';
require_once GLPI_ROOT . '/plugins/superpowers/inc/hook.class.php';
$tables = ['glpi_plugin_superpowers_logs', 'glpi_plugin_superpowers_configs', 'glpi_plugin_superpowers_reply_policies'];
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
            if (($name === 'id' || str_ends_with($name, '_id')) && !str_contains($type, 'unsigned')) {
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
if (!PluginSuperpowersHook::migrateSchema()) {
    throw new RuntimeException('Migration failed');
}
$expected = json_decode(file_get_contents($baseline), true, 512, JSON_THROW_ON_ERROR);
if ($expected !== schemaSnapshot($DB, $tables)) {
    throw new RuntimeException('Migrated schema differs from fresh installation');
}
$audit = $DB->request(['FROM' => $tables[0], 'WHERE' => ['subject' => 'schema-fixture']])->current();
if (!$audit || $audit['sent_at'] !== '2025-01-15 12:34:56' || (int) $audit['id'] !== 42 || $audit['followups_id'] !== null) {
    throw new RuntimeException('Audit data changed during migration');
}
if (in_array('--cleanup', $argv, true)) {
    $DB->delete($tables[0], ['id' => 42, 'subject' => 'schema-fixture']);
}
echo "Migration and idempotent re-run match fresh schema.\n";
