<?php

declare(strict_types=1);

use Glpi\Exception\Http\AccessDeniedHttpException;
use Glpi\RichText\RichText;
use GlpiPlugin\Superpowers\Modules;
use GlpiPlugin\Superpowers\WorkspaceSettings;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
header('Cache-Control: private, no-store');
header('Content-Type: application/json; charset=utf-8');

// GLPI guards POST requests. Bind each write to the user and ticket that opened the picker, too.
$ticket = new Ticket();
$id = filter_var($_POST['id'] ?? null, FILTER_VALIDATE_INT);
$user = (int) Session::getLoginUserID();
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'XMLHttpRequest'
    || !$user || ($_POST['user'] ?? null) !== (string) $user || !Modules::enabled('mailer')
    || !WorkspaceSettings::enabled('details') || $id < 1 || !$ticket->can($id, READ) || $ticket->isDeleted()
    || !PluginSuperpowersTimelineAction::canUse($ticket)) {
    throw new AccessDeniedHttpException();
}
$action = $_POST['action'] ?? '';
$article = new KnowbaseItem();
$articleId = filter_var($_POST['article'] ?? null, FILTER_VALIDATE_INT);
if ($action === 'article' || $action === 'report') {
    if ($articleId < 1 || !$article->can($articleId, READ)) {
        throw new AccessDeniedHttpException();
    }
    if ($action === 'article') {
        echo json_encode([
            'edit' => $article->can($articleId, UPDATE) ? KnowbaseItem::getFormURLWithID($articleId) . '&sp_edit=1' : null,
            'report' => $article->canComment(),
        ], JSON_THROW_ON_ERROR);
        return;
    }
}
$settings = PluginSuperpowersConfig::interfaceSettings();
$types = [];
if ($settings['show_answer_templates'] && ITILFollowupTemplate::canCreate()) {
    $types['answer'] = new ITILFollowupTemplate();
}
if ($settings['show_solution_templates'] && SolutionTemplate::canCreate()) {
    $types['solution'] = new SolutionTemplate();
}
// FAQ-only authors are forced into FAQ publication by GLPI. Never offer them a draft.
$draft = ['is_faq' => 0, 'users_id' => $user];
if (Session::haveRight(KnowbaseItem::$rightname, CREATE)
    && (!Session::haveRight(KnowbaseItem::$rightname, KnowbaseItem::PUBLISHFAQ)
        || Session::haveRight(KnowbaseItem::$rightname, UPDATE)) && $article->can(-1, CREATE, $draft)) {
    $types['kb'] = $article;
}
$active = array_map('intval', array_values(Session::getActiveEntities()));
if ($action === 'options') {
    global $DB;
    $entities = [];
    if ($active && (isset($types['answer']) || isset($types['solution']))) {
        foreach ($DB->request(['SELECT' => ['id', 'completename'], 'FROM' => 'glpi_entities',
            'WHERE' => ['id' => $active], 'ORDER' => 'completename']) as $row) {
            $entities[] = ['id' => (int) $row['id'], 'name' => $row['completename']];
        }
    }
    $key = bin2hex(random_bytes(24));
    $tokens = $_SESSION['superpowers_library'] ?? [];
    $tokens[$key] = [$user, $id];
    $_SESSION['superpowers_library'] = array_slice($tokens, -32, null, true);
    echo json_encode(['key' => $key, 'types' => array_keys($types), 'entities' => $entities,
        'entity' => (int) $ticket->getField('entities_id')], JSON_THROW_ON_ERROR);
    return;
}
$key = $_POST['key'] ?? null;
if (!is_string($key) || ($_SESSION['superpowers_library'][$key] ?? null) !== [$user, $id]
    || !is_string($action) || ($action !== 'report' && !isset($types[$action]))) {
    throw new AccessDeniedHttpException();
}
$raw = $_POST['text'] ?? null;
$title = is_string($_POST['title'] ?? null) ? trim($_POST['title']) : '';
if (!is_string($raw) || strlen($raw) > 65535 || ($action !== 'report' && ($title === '' || mb_strlen($title) > 200))) {
    throw new AccessDeniedHttpException();
}
// Only simple formatting, no links to ticket documents, embedded files or active markup.
$html = RichText::getSafeHtml(preg_replace('~<([a-z0-9]+)\b[^>]*>~i', '<$1>',
    strip_tags($raw, '<p><br><ul><ol><li><b><strong><i><em><u><blockquote>')));
if (trim(html_entity_decode(strip_tags($html))) === '') {
    throw new AccessDeniedHttpException();
}
if ($action === 'report') {
    if (!$article->canComment()) {
        throw new AccessDeniedHttpException();
    }
    $item = new KnowbaseItem_Comment();
    $input = ['knowbaseitems_id' => $articleId, 'users_id' => $user, 'comment' => $html];
} elseif ($action === 'kb') {
    $item = $article;
    $input = ['name' => $title, 'answer' => $html, 'is_faq' => 0, 'users_id' => $user];
} else {
    $entity = filter_var($_POST['entity'] ?? null, FILTER_VALIDATE_INT);
    if (!in_array($entity, $active, true) || !Session::haveAccessToEntity($entity)) {
        throw new AccessDeniedHttpException();
    }
    $item = $types[$action];
    $input = ['name' => $title, 'content' => $html, 'entities_id' => $entity, 'is_recursive' => 0];
}
if (!$item->can(-1, CREATE, $input)) {
    throw new AccessDeniedHttpException();
}
unset($_SESSION['superpowers_library'][$key]);
$saved = $item->add($input);
echo json_encode(['saved' => (bool) $saved, 'id' => (int) $saved,
    'url' => $saved && $action === 'kb' ? KnowbaseItem::getFormURLWithID($saved) : null], JSON_THROW_ON_ERROR);
