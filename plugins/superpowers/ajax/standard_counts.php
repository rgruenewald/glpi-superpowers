<?php

declare(strict_types=1);

use Glpi\Exception\Http\AccessDeniedHttpException;
use GlpiPlugin\Superpowers\StandardFilters;
use GlpiPlugin\Superpowers\WorkspaceSettings;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
if (Session::getCurrentInterface() !== 'central' || !Ticket::canView() || !WorkspaceSettings::enabled('overview')
    || WorkspaceSettings::get('sidebar_counts') === '0' || empty($_SESSION['glpishow_count_on_tabs'])) {
    throw new AccessDeniedHttpException();
}
header('Cache-Control: private, no-store');
header('Content-Type: application/json; charset=utf-8');
$counts = [];
$start = microtime(true);
foreach (StandardFilters::available() as $key => $preset) {
    if ($preset['saved']) {
        continue;
    }
    if (microtime(true) - $start > 1.0) {
        break;
    }
    $query = $preset['query'];
    $query['sort'] = [];
    $data = Search::prepareDatasForSearch(Ticket::class, $query);
    Search::constructSQL($data);
    Search::constructData($data, true);
    if (isset($data['data']['totalcount'])) {
        $counts[$key] = (int) $data['data']['totalcount'];
    }
}
echo json_encode((object) $counts, JSON_THROW_ON_ERROR);
