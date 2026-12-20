<?php

declare(strict_types=1);

use Glpi\Exception\Http\AccessDeniedHttpException;
use GlpiPlugin\Superpowers\TicketActivity;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
$ticket = new Ticket();
$id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
$event = filter_var($_POST['event'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !$id || $event === false
    || !in_array($_POST['read'] ?? null, ['0', '1', 'status', 'auto'], true)
    || (string) ($_POST['user'] ?? '') !== (string) Session::getLoginUserID() || !Plugin::isPluginActive('superpowers')
    || !TicketActivity::enabled('details') || !$ticket->can($id, READ) || $ticket->isDeleted()) {
    throw new AccessDeniedHttpException();
}
header('Cache-Control: private, no-store');
header('Content-Type: application/json; charset=utf-8');
if ($_POST['read'] === 'status') {
    echo json_encode(['answered' => TicketActivity::state($ticket)['answered']], JSON_THROW_ON_ERROR);
} else {
    $cursor = ($_POST['cursor'] ?? '') === 'none' ? null : filter_var($_POST['cursor'] ?? null,
        FILTER_VALIDATE_INT, ['options' => ['min_range' => 0, 'max_range' => TicketActivity::MAX_EVENT]]);
    if ($cursor === false) {
        throw new AccessDeniedHttpException();
    }
    echo json_encode(TicketActivity::mark($ticket, $event, $_POST['read'] !== '0', $cursor), JSON_THROW_ON_ERROR);
}
