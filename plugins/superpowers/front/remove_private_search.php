<?php

declare(strict_types=1);

use Glpi\Exception\Http\AccessDeniedHttpException;
use GlpiPlugin\Superpowers\WorkspaceSettings;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
$id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !$id || !Plugin::isPluginActive('superpowers')
    || Session::getCurrentInterface() !== 'central' || !Ticket::canView() || !WorkspaceSettings::enabled('overview')) {
    throw new AccessDeniedHttpException();
}

// A search can be shared or renamed between rendering the list and confirmation.
global $DB;
$DB->beginTransaction();
try {
    $DB->doQuery('SELECT id FROM glpi_savedsearches WHERE id = ' . $id . ' FOR UPDATE');
    $search = new SavedSearch();
    if (!$search->getFromDBByCrit([
        'id' => $id, 'users_id' => Session::getLoginUserID(), 'is_private' => 1, 'itemtype' => Ticket::class,
    ] + getEntitiesRestrictCriteria(SavedSearch::getTable(), '', '', true))
        || trim($search->fields['name']) !== ($_POST['name'] ?? null) || !$search->can($id, PURGE)
        || !$search->delete(['id' => $id], true)) {
        throw new AccessDeniedHttpException();
    }
    $DB->commit();
} catch (Throwable $e) {
    $DB->rollBack();
    throw $e;
}
header('Content-Type: application/json');
echo json_encode(['removed' => $id], JSON_THROW_ON_ERROR);
