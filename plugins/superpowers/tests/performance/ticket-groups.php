<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\StandardFilters;
use GlpiPlugin\Superpowers\TicketGroups;

// Run through stdin in a disposable GLPI container only. Tables shadow the originals for this connection.
if (PHP_SAPI !== 'cli' || getenv('SUPERPOWERS_E2E') !== '1' || getenv('GLPI_SMTP_HOST') !== 'mailpit') {
    exit(1);
}
require '/var/www/html/vendor/autoload.php';
(new Glpi\Kernel\Kernel())->boot();
$baseline = getenv('SP_GROUPS_BASELINE') === '1';
require_once $baseline ? '/tmp/TicketGroups-before.php' : '/var/www/html/plugins/superpowers/src/TicketGroups.php';
require_once '/var/www/html/plugins/superpowers/src/StandardFilters.php';
global $DB;
$auth = new Auth();
$auth->auth_succeded = $auth->user->getFromDB(2);
Session::init($auth, true);
if (!Ticket::canView() || DBConnection::getReadConnection() !== $DB) {
    throw new RuntimeException('Expected disposable single-DB GLPI with default admin');
}
foreach (['glpi_tickets', 'glpi_tickets_users'] as $table) {
    $DB->doQuery("CREATE TEMPORARY TABLE sp_fixture LIKE $table");
    $DB->doQuery("ALTER TABLE sp_fixture RENAME TO $table");
}
$DB->doQuery("INSERT INTO glpi_tickets (id, name, status, priority, date_mod, is_deleted)
    SELECT seq, CONCAT('Synthetic ', seq), MOD(seq - 1, 6) + 1, MOD(seq - 1, 5) + 1,
        CURRENT_DATE - INTERVAL 10 DAY + INTERVAL MOD(seq, 14) DAY + INTERVAL seq SECOND, seq > 30000 FROM seq_1_to_30001");
$DB->doQuery('INSERT INTO glpi_tickets_users (tickets_id, users_id, type)
    SELECT seq, 2, 2 FROM seq_1_to_30000 WHERE MOD(seq, 3) = 0');

$DB->doQuery('UPDATE glpi_tickets SET date = date_mod');

function sample(string $name, callable $run): mixed
{
    $expected = $run();
    $times = [];
    for ($i = 0; $i < 7; ++$i) {
        memory_reset_peak_usage();
        $base = memory_get_usage();
        $start = hrtime(true);
        $result = $run();
        $times[] = (hrtime(true) - $start) / 1e6;
        $memory = memory_get_peak_usage() - $base;
        if ($result !== $expected) {
            throw new RuntimeException("Unstable $name");
        }
    }
    sort($times);
    printf("%s ms=%.2f [%.2f,%.2f] peak_delta=%d hash=%s\n", $name, $times[3], $times[0], $times[6], $memory,
        hash('sha256', json_encode($expected, JSON_THROW_ON_ERROR)));
    return $expected;
}

printf("GLPI=%s PHP=%s\n", GLPI_VERSION, PHP_VERSION);
$all = ['criteria' => StandardFilters::criteria('all', 0), 'is_deleted' => 0];
foreach ([12, 3, 5] as $field) {
    $request = $all + ['sort' => [$field, 19], 'order' => [$field === 3 ? 'DESC' : 'ASC', 'DESC'],
        'visible' => implode(',', range(29975, 30001))];
    $summary = sample("field-$field", static function () use ($request, $field) {
        $result = TicketGroups::summary($field, $request);
        ksort($result['membership']);
        return $result;
    });
    if ($summary['total'] !== 30000 || count($summary['membership']) !== 26 || isset($summary['membership'][30001])) {
        throw new RuntimeException('Incorrect page membership');
    }
    if ($field !== 5) {
        $keys = $field === 3 ? range(5, 1) : range(1, 6);
        foreach ($keys as $index => $key) {
            $group = $summary['groups'][$index];
            $size = intdiv(30000, count($keys));
            if ($group['key'] !== (string) $key || $group['start'] !== $index * $size || $group['count'] !== $size) {
                throw new RuntimeException('Incorrect group jump');
            }
        }
    }
}
// Compare the aggregate with the full native result, including period boundaries.
foreach ([[19, 'ASC'], [19, 'DESC'], [15, 'ASC'], [15, 'DESC']] as [$field, $direction]) {
    $request = $all + ['sort' => [$field, 2], 'order' => [$direction, 'ASC'], 'visible' => '1,5,9,10,11,12,30001'];
    $summary = sample("date-$field-$direction", static function () use ($request, $field) {
        $result = TicketGroups::summary($field, $request);
        ksort($result['membership']);
        return $result;
    });
    // Force the fallback with a nested AND without changing the result set.
    $fallback = $request;
    $fallback['criteria'] = [['link'=>'AND', 'criteria'=>$request['criteria']]];
    $native = TicketGroups::summary($field, $fallback);
    ksort($native['membership']);
    if ($summary !== $native || $summary['total'] !== 30000 || count($summary['membership']) !== 6) {
        throw new RuntimeException('Incorrect period groups or membership');
    }
}
function presetCount(array $query, bool $baseline): ?int
{
    if (!$baseline) {
        return TicketGroups::countPreset($query);
    }
    $data = Search::prepareDatasForSearch(Ticket::class, $query);
    Search::constructSQL($data);
    Search::constructData($data, true);
    return (int) $data['data']['totalcount'];
}

foreach (['all' => 30000, 'mine' => 5000] as $preset => $expected) {
    $query = ['criteria' => StandardFilters::criteria($preset, 0), 'is_deleted' => 0, 'sort' => [], 'order' => ['DESC']];
    $count = sample("count-$preset", static fn() => presetCount($query, $baseline));
    if ($count !== $expected) {
        throw new RuntimeException("Incorrect count $preset: $count");
    }
}

// Default installation without matching saved searches; only the Mine section is open.
$presets = array_filter(StandardFilters::settings(''), static fn($preset) => $preset['enabled']);
sample('sidebar-mine', static function () use ($presets, $baseline) {
    $visible = [];
    foreach ($presets as $key => $preset) {
        if (!$baseline && $preset['group'] !== 'mine') {
            continue;
        }
        $query = ['criteria' => StandardFilters::criteria($key, $preset['days']), 'is_deleted' => 0,
            'sort' => [], 'order' => ['DESC']];
        $count = presetCount($query, $baseline);
        if ($preset['group'] === 'mine') {
            $visible[$key] = $count;
        }
    }
    return $visible;
});

// A central profile restricted to its own tickets must not see the requested foreign IDs.
$_SESSION['glpiactiveprofile']['ticket'] = Ticket::READMY;
$DB->doQuery('INSERT INTO glpi_tickets_users (tickets_id, users_id, type) VALUES (7, 2, 1)');
$limited = TicketGroups::summary(12, $all + ['sort' => [12], 'order' => ['ASC'], 'visible' => '6,7,8']);
if ($limited['membership'] !== [7 => '1'] || $limited['total'] !== 1
    || (!$baseline && TicketGroups::countPreset($all) !== 1)) {
    throw new RuntimeException('Unexpected restricted result');
}
echo "Restricted membership OK\n";
