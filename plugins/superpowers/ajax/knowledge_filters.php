<?php

declare(strict_types=1);

use Glpi\Exception\Http\AccessDeniedHttpException;
use GlpiPlugin\Superpowers\Core\Access\ProfileSelection;
use GlpiPlugin\Superpowers\KnowledgeSettings;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
if (!KnowledgeSettings::enabled('knowledge') || !ProfileSelection::allows('knowledge')
    || !KnowledgeSettings::options()['search'] || !KnowbaseItem::canView()) {
    throw new AccessDeniedHttpException();
}
header('Cache-Control: private, no-store');
header('Content-Type: application/json; charset=utf-8');

// Match GLPI's aside builder: keep its visibility joins, dates and FAQ restrictions.
global $DB;
$active = array_fill_keys(Session::getActiveEntities(), true);
// After the picker loads, only the article index is consumed. Recheck visibility on every request.
$choicesOnly = ($_GET['choices'] ?? null) === '1';
$indexOnly = !$choicesOnly && ($_GET['index'] ?? null) === '1';
$multiple = count($active) > 1;
$entities = [];
if (!$indexOnly && $multiple) {
    foreach ($DB->request([
        'SELECT' => ['id', 'completename', 'entities_id'],
        'FROM' => 'glpi_entities', 'WHERE' => ['id' => array_keys($active)], 'ORDERBY' => ['completename'],
    ]) as $row) {
        $entities[] = [
            'id' => (string) $row['id'], 'name' => $row['completename'],
            'parent' => isset($active[$row['entities_id']]) ? (string) $row['entities_id'] : null,
        ];
    }
}
$types = Session::getCurrentInterface() === 'central' && Session::haveRight(KnowbaseItem::$rightname, READ);
// Display the toolbar without scanning the entire knowledge base on every article view.
if ($choicesOnly) {
    echo json_encode(compact('entities', 'types'), JSON_THROW_ON_ERROR);
    return;
}
$criteria = KnowbaseItem::getListRequest([], 'browse');
$criteria['SELECT'] = ['glpi_knowbaseitems.id', 'glpi_knowbaseitems.is_faq', 'glpi_knowbaseitems.entities_id'];
unset($criteria['ORDERBY']);
$articles = [];
foreach ($DB->request($criteria) as $row) {
    $articles[$row['id']] = [
        'type' => $row['is_faq'] ? 'faq' : 'internal',
        'entity' => $multiple && isset($active[$row['entities_id']]) ? (string) $row['entities_id'] : null,
    ];
}
echo json_encode($indexOnly ? compact('articles') : compact('articles', 'entities', 'types'), JSON_THROW_ON_ERROR);
