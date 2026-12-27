<?php

declare(strict_types=1);

use Glpi\Exception\Http\AccessDeniedHttpException;
use GlpiPlugin\Superpowers\TicketDetails;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
header('Cache-Control: private, no-store');
header('Content-Type: application/json');
// Only preflight may be batched. Never forward a client revision or note here.
if (isset($_POST['ids'])) {
    $ids = $_POST['ids'];
    $action = $_POST['action'] ?? null;
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !in_array($action, ['claim', 'note'], true)
        || isset($_POST['id']) || isset($_POST['revision']) || isset($_POST['note'])
        || !is_string($ids) || !preg_match('/^[1-9][0-9]{0,18}(?:,[1-9][0-9]{0,18}){0,9}$/D', $ids)) {
        throw new AccessDeniedHttpException();
    }
    $tickets = [];
    foreach (explode(',', $ids) as $value) {
        $id = filter_var($value, FILTER_VALIDATE_INT);
        if (!$id || isset($tickets[$id])) {
            throw new AccessDeniedHttpException();
        }
        $tickets[$id] = true;
    }
    $plans = [];
    foreach (array_keys($tickets) as $id) {
        try {
            $plan = TicketDetails::quick($id, $action, '', '');
        } catch (AccessDeniedHttpException | DomainException) {
            $plan = [];
        }
        $plans[] = ['id' => $id] + $plan;
        if (!isset($plan['revision'])) {
            break;
        }
    }
    echo json_encode(['plans' => $plans], JSON_THROW_ON_ERROR);
    return;
}
$id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !$id || !is_string($_POST['action'] ?? null)
    || !is_string($_POST['revision'] ?? '') || !is_string($_POST['note'] ?? '')) {
    throw new AccessDeniedHttpException();
}
try {
    $result = TicketDetails::quick($id, $_POST['action'], $_POST['revision'] ?? '', trim($_POST['note'] ?? ''));
} catch (DomainException $e) {
    http_response_code(409);
    $result = ['error' => $e->getMessage()];
}
echo json_encode($result, JSON_THROW_ON_ERROR);
