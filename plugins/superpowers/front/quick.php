<?php

declare(strict_types=1);

use Glpi\Exception\Http\AccessDeniedHttpException;
use GlpiPlugin\Superpowers\TicketDetails;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
header('Cache-Control: private, no-store');
header('Content-Type: application/json');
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
