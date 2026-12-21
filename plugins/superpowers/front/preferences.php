<?php

declare(strict_types=1);

use Glpi\Exception\Http\AccessDeniedHttpException;
use Glpi\Exception\Http\BadRequestHttpException;
use GlpiPlugin\Superpowers\Preferences;
use GlpiPlugin\Superpowers\PreferenceTab;
use GlpiPlugin\Superpowers\NotificationSettings;

if (!defined('GLPI_ROOT') || !isset($GLOBALS['DB'])) {
    http_response_code(403);
    exit;
}
Session::checkLoginUser();
$user = (int) Session::getLoginUserID();
if ($user <= 0 || !NotificationSettings::enabled('notifications')) {
    throw new AccessDeniedHttpException();
}
// CheckCsrfListener checks the request origin before dispatch in GLPI 12.
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['preset'])) {
    $selection = $_POST['entities'] ?? [];
    if (($_POST['complete'] ?? '') !== '1' || !is_array($selection) || !is_string($_POST['preset'])
        || !is_string($_POST['entity_scope'] ?? '')
        || !Preferences::applyPreset($user, $selection, $_POST['preset'], $_POST['entity_scope'] ?? '')) {
        Session::addMessageAfterRedirect(__('Select available entities and a preset.', 'superpowers'), false, ERROR);
    } else {
        Session::addMessageAfterRedirect(__('Ticket notification preferences saved.', 'superpowers'), false, INFO);
    }
} elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $inline = ($_POST['inline_save'] ?? '') === '1';
    if ((!$inline && ($_POST['complete'] ?? '') !== '1')
        || !is_array($_POST['prefs'] ?? null) || !$_POST['prefs']) {
        throw new BadRequestHttpException();
    }
    // Validate the entire form before an invalid checkbox can be interpreted as off.
    foreach ($_POST['prefs'] as $row) {
        if (!is_array($row) || ($row['complete'] ?? '') !== '1') {
            throw new BadRequestHttpException();
        }
        foreach (array_intersect_key($row, Preferences::DEFAULTS + ['inherit' => 0]) as $value) {
            if (!in_array($value, ['0', '1'], true)) {
                throw new BadRequestHttpException();
            }
        }
    }
    if (($inline && count($_POST['prefs']) !== 1)
        || array_diff_key($_POST['prefs'], Preferences::entities($user))) {
        throw new AccessDeniedHttpException();
    }
    Preferences::save($user, $_POST['prefs']);
    if ($inline) {
        ob_start();
        PreferenceTab::displayTabContentForItem(new Preference());
        $html = ob_get_clean();
        header('Content-Type: application/json');
        echo json_encode(['saved' => true, 'preferences' => $html], JSON_THROW_ON_ERROR);
        exit;
    }
    Session::addMessageAfterRedirect(__('Ticket notification preferences saved.', 'superpowers'), false, INFO);
}
Html::redirect($GLOBALS['CFG_GLPI']['root_doc'] . '/front/preference.php?forcetab=' . urlencode(PreferenceTab::class . '$1'));
