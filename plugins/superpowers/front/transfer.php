<?php

declare(strict_types=1);

use Glpi\Exception\Http\AccessDeniedHttpException;
use GlpiPlugin\Superpowers\TicketTransfer;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
header('Cache-Control: private, no-store');
header('Content-Type: application/json');
$number = static function (string $key): int {
    $value = filter_var($_POST[$key] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 0]]);
    if ($value === false) {
        throw new AccessDeniedHttpException();
    }
    return $value;
};
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !Plugin::isPluginActive('superpowers')) {
    throw new AccessDeniedHttpException();
}
$id = $number('id');
$ticket = TicketTransfer::source($id);
try {
    switch ($_POST['action'] ?? '') {
        case 'choices':
            $result = TicketTransfer::choices($ticket);
            break;
        case 'preview':
            if (!is_string($_POST['revision'] ?? null)) {
                throw new AccessDeniedHttpException();
            }
            $result = TicketTransfer::preview($ticket, $number('target'), $_POST['revision']);
            break;
        case 'move':
            if (isset($_POST['group']) || !is_string($_POST['confirmation'] ?? null)
                || !is_string($_POST['revision'] ?? null) || !is_string($_POST['note'] ?? null)) {
                throw new AccessDeniedHttpException();
            }
            TicketTransfer::move($id, $number('target'), $_POST['revision'], trim($_POST['note']), $_POST['confirmation']);
            $result = ['moved' => $id];
            Session::addMessageAfterRedirect(sprintf(__('Ticket #%d transferred.', 'superpowers'), $id), true, INFO);
            break;
        default:
            throw new AccessDeniedHttpException();
    }
} catch (DomainException $e) {
    http_response_code(409);
    $result = ['error' => $e->getMessage()];
}
echo json_encode($result, JSON_THROW_ON_ERROR);
