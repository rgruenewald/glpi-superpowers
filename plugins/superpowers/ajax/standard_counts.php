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
if (isset($_GET['activity'])) {
    $input = array_intersect_key($_GET, array_flip(['criteria', 'metacriteria', 'is_deleted', 'as_map', 'browse', 'unpublished']));
    if (!is_array($input['criteria'][0]['criteria'] ?? null) || !$input['criteria'][0]['criteria']
        || !GlpiPlugin\Superpowers\TicketActivity::enabled('overview')) {
        throw new AccessDeniedHttpException();
    }
    $available = GlpiPlugin\Superpowers\TicketActivity::filters();
    foreach (['unread', 'reply'] as $name) {
        if (!isset($available[$name]) || ($requested !== null && !isset($requested[$name]))) {
            continue;
        }
        $activity = $input;
        $activity['criteria'] = [
            ['link' => 'AND', 'criteria' => $input['criteria'][0]['criteria']],
            StandardFilters::criteria($name, 0)[1],
        ];
        $count = TicketGroups::countPreset(Search::manageParams(Ticket::class, $activity, false));
        if ($count !== null) {
            $counts[$name] = $count;
        }
        if (microtime(true) - $start > 1.0) {
            break;
        }
    }
    echo json_encode((object) $counts, JSON_THROW_ON_ERROR);
    return;
}
foreach (StandardFilters::available($requested === null ? null : []) as $key => $preset) {
    // An explicit key can represent a generated fallback when GLPI omitted the native row.
    if ($requested === null ? $preset['saved'] : !isset($requested[$key])) {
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
