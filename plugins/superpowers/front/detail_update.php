<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\TicketDetails;
use Glpi\Exception\Http\AccessDeniedHttpException;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
header('Cache-Control: private, no-store');
header('Content-Type: application/json');
$id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
$fields = is_string($_POST['fields'] ?? null) ? json_decode($_POST['fields'], true, 10) : null;
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !$id || !is_array($fields) || !is_string($_POST['revision'] ?? null)) {
    throw new AccessDeniedHttpException();
}
try {
    $result = TicketDetails::save($id, $_POST['revision'], $fields);
} catch (DomainException $e) {
    http_response_code(409);
    $result = ['error' => $e->getMessage()];
}
echo json_encode($result, JSON_THROW_ON_ERROR);
