<?php

declare(strict_types=1);

use Glpi\Exception\Http\AccessDeniedHttpException;
use GlpiPlugin\Superpowers\StandardFilters;
use GlpiPlugin\Superpowers\TicketGroups;
use GlpiPlugin\Superpowers\WorkspaceSettings;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
if (Session::getCurrentInterface() !== 'central' || !Ticket::canView() || !WorkspaceSettings::enabled('overview')
    || WorkspaceSettings::get('sidebar_counts') === '0' || empty($_SESSION['glpishow_count_on_tabs'])) {
    throw new AccessDeniedHttpException();
}
header('Cache-Control: private, no-store');
header('Content-Type: application/json; charset=utf-8');
$keys = $_GET['keys'] ?? null;
$requested = is_string($keys) ? array_fill_keys(explode(',', $keys), true) : null;
$counts = [];
$start = microtime(true);
foreach (StandardFilters::available() as $key => $preset) {
    if ($preset['saved'] || ($keys !== null && !isset($requested[$key]))) {
        continue;
    }
    if (microtime(true) - $start > 1.0) {
        break;
    }
    $count = TicketGroups::countPreset($preset['query']);
    if ($count !== null) {
        $counts[$key] = $count;
    }
}
echo json_encode((object) $counts, JSON_THROW_ON_ERROR);
