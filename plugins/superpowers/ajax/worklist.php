<?php

declare(strict_types=1);

use Glpi\Exception\Http\AccessDeniedHttpException;
use GlpiPlugin\Superpowers\TicketDetails;
use GlpiPlugin\Superpowers\WorkspaceSettings;
use GlpiPlugin\Superpowers\Board;
use GlpiPlugin\Superpowers\StandardFilters;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
header('Cache-Control: private, no-store');
$id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);
$ids = array_values(array_map('intval', $_SESSION['glpilistitems'][Ticket::class] ?? []));
$features = TicketDetails::features();
if (!$features['worklist'] || !Board::canUseDetails()
    || $id < 1 || !(new Ticket())->can($id, READ)) {
    throw new AccessDeniedHttpException();
}
// Limit the number of per-item ACL checks for unusually large GLPI pages.
$position = array_search($id, $ids, true);
$start = max(0, min(count($ids) - 100, (int) $position - 49));
$page = $position !== false ? array_slice($ids, $start, 100) : [$id];
$recent = $features['recent'] ? array_slice($_SESSION['superpowers_recent_tickets'][Session::getLoginUserID()] ?? [], 0, 10) : [];
// Older clients and stale feature snapshots must still receive complete rows.
$compact = ($_GET['compact'] ?? null) === '1' && ($features['queue_tools'] ?? null) === false;
$rows = [];
$keys = array_filter(array_unique([...$page, ...$recent]), static fn(int $key): bool => $key > 0);
// GLPI buffers complete rows including descriptions. Bound memory on long pages.
$tickets = static function (array $keys): Generator {
    foreach (array_chunk($keys, 20) as $batch) {
        yield from Ticket::getSeveralFromDBByCrit(['id' => $batch]);
    }
};
foreach ($tickets($keys) as $ticket) {
    $key = (int) $ticket->getID();
    if (!$ticket->can($key, READ) || $ticket->isDeleted()) {
        continue;
    }
    $rows[$key] = [
        'id' => $key,
        'title' => $ticket->fields['name'],
        'status' => Ticket::getStatus($ticket->fields['status']),
        'state' => (int) $ticket->fields['status'],
    ];
    if (!$compact) {
        $rows[$key] += [
            'priority' => (int) $ticket->fields['priority'],
            'priorityLabel' => Ticket::getPriorityName($ticket->fields['priority']),
            'updated' => $ticket->fields['date_mod'],
            'created' => $ticket->fields['date'],
        ];
    }
}
// Only the personal assignments of readable tickets affect these presentation flags.
if (!$compact && $rows) {
    $assignees = [];
    foreach ($GLOBALS['DB']->request([
        'SELECT' => ['tickets_id', 'users_id'],
        'FROM' => 'glpi_tickets_users',
        'WHERE' => ['tickets_id' => array_keys($rows), 'type' => CommonITILActor::ASSIGN],
    ]) as $actor) {
        $assignees[$actor['tickets_id']][] = (int) $actor['users_id'];
    }
    $user = (int) Session::getLoginUserID();
    foreach ($rows as $key => $row) {
        $rows[$key] += StandardFilters::worklistFlags($row['priority'], $assignees[$key] ?? [], $user);
    }
}
header('Content-Type: application/json');
$visible = static fn(array $keys): array => array_values(array_filter(array_map(
    static fn(int $key) => $rows[$key] ?? null, $keys
)));
$items = $visible($page);
$result = ['page' => $items, 'recent' => $visible($recent)];
if ($position !== false && count($items) === count($ids) && WorkspaceSettings::enabled('overview')) {
    // Only a complete, readable page can identify a search group across tabs.
    $result['viewKey'] = Board::viewKey();
}
echo json_encode(isset($_GET['recent']) ? $result : $items, JSON_THROW_ON_ERROR);
