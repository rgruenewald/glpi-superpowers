<?php

declare(strict_types=1);

use Glpi\Application\View\TemplateRenderer;
use Glpi\Exception\Http\AccessDeniedHttpException;
use GlpiPlugin\Superpowers\Spam\Management;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
$tab = $_GET['tab'] ?? 'block';
$url = $GLOBALS['CFG_GLPI']['root_doc'] . '/plugins/superpowers/front/spam.php';
try {
    if (!Plugin::isPluginActive('superpowers') || !is_string($tab) || !isset(Management::tabs()[$tab])) {
        throw new AccessDeniedHttpException();
    }
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $inline = ($_POST['inline_save'] ?? '') === '1' && (
            ($tab === 'setup' && ($_POST['operation'] ?? '') === 'setup')
            || ($tab === 'held' && ($_POST['operation'] ?? '') === 'retention')
        );
        if ($inline) {
            header('Content-Type: application/json');
        }
        try {
            $revision = Management::submit($_POST);
            if ($inline) {
                echo json_encode(['saved' => true, 'formRevision' => $revision], JSON_THROW_ON_ERROR);
                exit;
            }
            Session::addMessageAfterRedirect(__('Changes saved.', 'superpowers'), false, INFO);
        } catch (DomainException $error) {
            if ($inline) {
                echo json_encode(['saved' => false, 'message' => $error->getMessage() === 'stale'
                    ? __('Settings changed elsewhere. Reload the page before editing.', 'superpowers')
                    : __('No changes saved. Check your permissions and input, then try again.', 'superpowers')], JSON_THROW_ON_ERROR);
                exit;
            }
            Session::addMessageAfterRedirect(match ($error->getMessage()) {
                'protected' => __('This sender is protected.', 'superpowers'),
                'exists' => __('Already listed. Check removed blocks too.', 'superpowers'),
                'import' => __('Import failed. The message remains in quarantine.', 'superpowers'),
                default => __('No changes saved. Check your permissions and input, then try again.', 'superpowers'),
            }, false, ERROR);
        }
        Html::redirect($url . '?tab=' . $tab);
        exit;
    }
    $view = Management::view($tab, $_GET);
} catch (DomainException) {
    throw new AccessDeniedHttpException();
}
if ($tab === 'held') {
    header('Cache-Control: private, no-store');
}
Html::header(__('Spam protection', 'superpowers'), $url, 'helpdesk', Management::class);
echo TemplateRenderer::getInstance()->render('@superpowers/spam.html.twig', $view);
Html::footer();
