<?php

declare(strict_types=1);

use Glpi\Application\View\TemplateRenderer;
use Glpi\Exception\Http\AccessDeniedHttpException;
use GlpiPlugin\Superpowers\Spam\Mark;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
if (!Plugin::isPluginActive('superpowers') || !Mark::available()) {
    throw new AccessDeniedHttpException();
}
$front = $GLOBALS['CFG_GLPI']['root_doc'] . '/front/';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        $count = Mark::confirm($_POST);
        Session::addMessageAfterRedirect(sprintf(__('Tickets processed: %d', 'superpowers'), $count), false, INFO);
    } catch (DomainException) {
        Session::addMessageAfterRedirect(__('Nothing changed. Check the selection, ticket state and permissions.', 'superpowers'), false, ERROR);
    }
    Html::redirect($front . 'ticket.php');
    exit;
}
try {
    if (!is_string($_GET['source'] ?? null) || !is_string($_GET['ids'] ?? null)) {
        throw new AccessDeniedHttpException();
    }
    $view = Mark::preview($_GET['source'], $_GET['ids']);
} catch (DomainException) {
    throw new AccessDeniedHttpException();
}
$view['cancel'] = $front . ($view['source'] === 'mailer' ? 'ticket.form.php?id=' . array_key_first($view['rows']) : 'ticket.php');
Html::header(__('Mark as spam', 'superpowers'), '', 'helpdesk', 'ticket');
echo TemplateRenderer::getInstance()->render('@superpowers/mark_spam.html.twig', $view);
Html::footer();
