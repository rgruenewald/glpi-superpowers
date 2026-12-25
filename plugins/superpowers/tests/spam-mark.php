<?php
/** Synthetic action tests inside a disposable GLPI database. */
declare(strict_types=1);

use GlpiPlugin\Superpowers\Core\Settings\SettingsSnapshot;
use GlpiPlugin\Superpowers\Modules;
use GlpiPlugin\Superpowers\QuickSettings;
use GlpiPlugin\Superpowers\Spam\{Entries, Ledger, Mark, Quarantine};

if (PHP_SAPI !== 'cli' || getenv('SUPERPOWERS_E2E') !== '1' || getenv('GLPI_SMTP_HOST') !== 'mailpit') {
    exit(2);
}
require '/var/www/html/vendor/autoload.php';
$kernel = new Glpi\Kernel\Kernel();
$kernel->boot();
$auth = new Auth();
$auth->auth_succeded = $auth->user->getFromDB(2);
Session::init($auth, true);
Session::changeActiveEntities(0, true);
function markCheck(bool $ok, string $test): void
{
    if (!$ok) {
        throw new RuntimeException($test);
    }
    echo "OK $test\n";
}
function markDenied(callable $run, string $reason): void
{
    try {
        $run();
        throw new RuntimeException('Unexpected success: ' . $reason);
    } catch (DomainException $error) {
        markCheck($error->getMessage() === $reason, $reason);
    }
}
$otherDb = new DB();
$otherDb->insert('glpi_tickets', ['name' => 'Concurrent edit', 'content' => 'Synthetic', 'entities_id' => 0]);
$concurrent = (int) $otherDb->insertId();
// Newer MariaDB otherwise aborts the entire outer transaction on a stale locking read.
if ($DB->fetchAssoc($DB->doQuery("SHOW VARIABLES LIKE 'innodb_snapshot_isolation'"))) {
    $DB->doQuery('SET SESSION innodb_snapshot_isolation = OFF');
}
$DB->doQuery('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
$DB->beginTransaction();
try {
    $save = static fn(string $section, array $input) => Modules::save($section, $input + ['complete' => '1', 'revision' => Modules::revision()]);
    $save('overview', ['overview' => '1', 'setup_profiles' => ['overview' => ['4']]]);
    foreach (['workspace', 'spam'] as $module) {
        $save('toggle', ['module' => $module, 'enabled' => '1']);
    }
    $tag = bin2hex(random_bytes(6));
    $sender = $tag . '@example.test';
    $ids = [];
    foreach (['direct', 'same', 'forward', 'unknown', 'protected'] as $case) {
        $id = (int) (new Ticket())->add(['name' => $tag . $case, 'content' => 'Synthetic', 'entities_id' => 0,
            '_users_id_requester' => 2, '_disablenotif' => true]);
        markCheck($id > 0, 'ticket ' . $case);
        $ids[$case] = $id;
        if ($case !== 'unknown') {
            $DB->insert(Quarantine::SOURCES, ['id' => $id, 'entities_id' => 0, 'sender' => match ($case) { 'protected' => 'safe' . $sender, 'forward' => 'relay' . $sender, default => $sender },
                'mailcollectors_id' => 1]);
        }
    }
    Entries::add('protect', 'safe' . $sender, 'Synthetic');
    $id = $ids['direct'];
    $same = $ids['same'];
    $values = SettingsSnapshot::values();
    $values['quick_bulk'] = $values['quick_row'] = '1';
    $values['quick_actions'] = json_encode(['spam' => 'off']);
    SettingsSnapshot::save(json_encode($values));
    markDenied(static fn() => Mark::preview('row', (string) $id), 'denied');
    $values['quick_actions'] = json_encode(['spam' => 'more']);
    SettingsSnapshot::save(json_encode($values));
    markDenied(static fn() => Mark::preview('row', "$id,$same"), 'selection');
    markDenied(static fn() => Mark::preview('bulk', "$id,$id"), 'selection');
    $confirm = static fn(array $preview, array $options) => Mark::confirm(['token' => $preview['token'], 'confirmed' => '1', 'options' => $options]);
    $preview = Mark::preview('row', (string) $concurrent);
    $otherDb->update('glpi_tickets', ['name' => 'Updated elsewhere'], ['id' => $concurrent]);
    markCheck(countElementsInTable('glpi_tickets', ['id' => $concurrent, 'name' => 'Concurrent edit']) === 1,
        'repeatable read still sees old ticket');
    markDenied(static fn() => $confirm($preview, [$concurrent => ['trash' => '1']]), 'stale');
    markCheck((int) $otherDb->fetchAssoc($otherDb->doQuery("SELECT is_deleted FROM glpi_tickets WHERE id=$concurrent"))['is_deleted'] === 0,
        'concurrent edit prevents trash');
    $forward = Mark::preview('row', (string) $ids['forward'])['rows'][$ids['forward']];
    markCheck($forward['block'] && $forward['sender'] === 'relay' . $sender, 'forward offers only the outer From address');
    foreach (['unknown', 'protected'] as $case) {
        $other = $ids[$case];
        $preview = Mark::preview('row', (string) $other);
        markCheck(!$preview['rows'][$other]['block'], $case . ' cannot block');
        markDenied(static fn() => $confirm($preview, [$other => ['block' => '1']]), 'denied');
    }
    $preview = Mark::preview('row', (string) $id);
    markDenied(static fn() => $confirm($preview, [$same => ['trash' => '1']]), 'selection');
    markDenied(static fn() => Mark::confirm(['token' => $preview['token'], 'options' => [$id => ['trash' => '1']]]), 'selection');
    markDenied(static fn() => $confirm($preview, []), 'selection');
    $preview = Mark::preview('bulk', "$id,$same");
    $DB->update('glpi_tickets', ['name' => 'Changed'], ['id' => $same]);
    $actions = [$id => ['block' => '1'], $same => ['block' => '1', 'trash' => '1']];
    markDenied(static fn() => $confirm($preview, $actions), 'stale');
    markCheck(!Entries::matchSender($sender), 'no partial block');
    $preview = Mark::preview('bulk', "$id,$same");
    markCheck($confirm($preview, $actions) === 2, 'two confirmed');
    markDenied(static fn() => $confirm($preview, $actions), 'selection');
    markCheck(countElementsInTable(Entries::TABLE, ['target' => $sender]) === 1, 'one exact block');
    markCheck(countElementsInTable('glpi_tickets', ['id' => $same, 'is_deleted' => 1]) === 1
        && countElementsInTable('glpi_tickets', ['id' => array_values($ids), 'is_deleted' => 0]) === 4, 'only confirmed ticket trashed');
    markCheck(Ledger::intact(), 'mark audit');
} finally {
    $DB->rollBack();
    $otherDb->delete('glpi_tickets', ['id' => $concurrent]);
}
