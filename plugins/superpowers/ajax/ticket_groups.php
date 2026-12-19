<?php

declare(strict_types=1);

use Glpi\Exception\Http\AccessDeniedHttpException;
use Glpi\Exception\Http\BadRequestHttpException;
use GlpiPlugin\Superpowers\TicketGroups;
use GlpiPlugin\Superpowers\WorkspaceSettings;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
if (Session::getCurrentInterface() !== 'central' || !Ticket::canView() || !WorkspaceSettings::enabled('overview')) {
    throw new AccessDeniedHttpException();
}
$field = filter_input(INPUT_GET, 'dimension', FILTER_VALIDATE_INT);
if (!$field || !in_array($field, TicketGroups::FIELDS, true) || !isset(Search::getCleanedOptions(Ticket::class)[$field])) {
    throw new BadRequestHttpException();
}
header('Cache-Control: private, no-store');
header('Content-Type: application/json; charset=utf-8');
echo json_encode(TicketGroups::summary($field, $_GET), JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE);
