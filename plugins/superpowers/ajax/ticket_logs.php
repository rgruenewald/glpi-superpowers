<?php

declare(strict_types=1);

use Glpi\Exception\Http\AccessDeniedHttpException;
use Glpi\Exception\Http\BadRequestHttpException;
use GlpiPlugin\Superpowers\Board;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
header('Cache-Control: private, no-store');
$id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);
$after = filter_input(INPUT_GET, 'after', FILTER_VALIDATE_INT);
if (!$id || $id < 1 || !is_int($after) || $after < 0) {
    throw new BadRequestHttpException();
}
$ticket = new Ticket();
if (!Board::canUseDetails() || !$ticket->can($id, READ) || $ticket->isDeleted()) {
    throw new AccessDeniedHttpException();
}

// Keep GLPI's per-item permissions, plugin hooks and timestamp tie-breaks.
// Only send new log text and placement anchors, never the ticket form or other content.
$entries = [];
$authors = [];
$before = ($_SESSION['glpitimeline_order'] ?? '') === 'reverse' ? 'Ticket' : null;
foreach (array_reverse($ticket->getTimelineItems()) as $entry) {
    $item = $entry['item'];
    $key = $entry['type'] . '_' . $item['id'];
    if ($entry['type'] === Log::class && (int) $item['id'] > $after) {
        $author = (int) ($item['users_id'] ?? 0);
        if ($author && !isset($authors[$author])) {
            $user = new User();
            $authors[$author] = $user->getFromDB($author) ? $user->getName() : '';
        }
        $entries[] = [
            'id' => (int) $item['id'], 'before' => $before,
            'time' => Html::convDateTime($item['date']), 'by' => $authors[$author] ?? '',
            'text' => trim(html_entity_decode(strip_tags($item['content']), ENT_QUOTES | ENT_HTML5, 'UTF-8')),
        ];
    }
    // Preserve the actual native timeline successor, including followups,
    // tasks and other non-log items. The browser may already have that item.
    $before = $key;
}
header('Content-Type: application/json; charset=utf-8');
echo json_encode(['entries' => $entries], JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE);
