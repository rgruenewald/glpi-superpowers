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
$rows = [];
foreach (array_unique([...$page, ...$recent]) as $key) {
    $ticket = new Ticket();
    if ($key <= 0 || !$ticket->can($key, READ) || $ticket->isDeleted()) {
        continue;
    }
    $rows[$key] = [
        'id' => $key,
        'title' => $ticket->fields['name'],
        'status' => Ticket::getStatus($ticket->fields['status']),
        'state' => (int) $ticket->fields['status'],
        'priority' => (int) $ticket->fields['priority'],
        'priorityLabel' => Ticket::getPriorityName($ticket->fields['priority']),
        'updated' => $ticket->fields['date_mod'],
        'created' => $ticket->fields['date'],
    ] + StandardFilters::worklistFlags($ticket, (int) Session::getLoginUserID());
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
