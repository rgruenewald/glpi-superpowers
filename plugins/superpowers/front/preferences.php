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
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $badRequest = static function (): never {
        throw new BadRequestHttpException();
    };
    $inline = ($_POST['inline_save'] ?? '') === '1';
    $preset = isset($_POST['preset']);
    if ((!$inline && ($_POST['complete'] ?? '') !== '1') || ($inline && $preset)) {
        $badRequest();
    }
    $original = [];
    if (is_string($_POST['original'] ?? null)) {
        foreach (explode(',', $_POST['original']) as $row) {
            if (!preg_match('/^(0|[1-9][0-9]*):([01]{5})$/D', $row, $match) || isset($original[$match[1]])) {
                $badRequest();
            }
            $original[$match[1]] = $match[2];
        }
    }
    if ($preset) {
        $selection = $_POST['entities'] ?? [];
        if (!$original || !is_array($selection) || !is_string($_POST['preset']) || !is_string($_POST['entity_scope'] ?? null)) {
            $badRequest();
        }
        $saved = Preferences::applyPreset($user, $selection, $_POST['preset'], $_POST['entity_scope'], $original);
    } else {
        $prefs = $_POST['prefs'] ?? null;
        if (!is_array($prefs) || !$prefs) {
            $badRequest();
        }
        // Validate the entire form before an invalid checkbox can be interpreted as off.
        foreach ($prefs as $row) {
            if (!is_array($row) || ($row['complete'] ?? '') !== '1') {
                $badRequest();
            }
            if (isset($row['edited'])) {
                if (!$inline || !is_array($row['edited']) || array_diff_key($row['edited'], Preferences::DEFAULTS)) {
                    $badRequest();
                }
                foreach ($row['edited'] as $marker) {
                    if ($marker !== '1') {
                        $badRequest();
                    }
                }
            }
            foreach (array_intersect_key($row, Preferences::DEFAULTS + ['inherit' => 0]) as $value) {
                if (!in_array($value, ['0', '1'], true)) {
                    $badRequest();
                }
            }
        }
        if ($inline && count($prefs) !== 1) {
            throw new AccessDeniedHttpException();
        }
        if (array_diff_key($prefs, $original)) {
            $badRequest();
        }
        $saved = Preferences::save($user, $prefs, $original);
        if ($saved === false) {
            throw new AccessDeniedHttpException();
        }
    }
    $message = match ($saved) {
        true => __('Ticket notification preferences saved.', 'superpowers'),
        false => __('Select available entities and a preset.', 'superpowers'),
        null => __('Notification settings changed elsewhere. Nothing was saved. Reload the page and try again.', 'superpowers'),
    };
    if ($inline) {
        $result = ['saved' => $saved === true, 'message' => $message];
        if ($saved) {
            ob_start();
            PreferenceTab::displayTabContentForItem(new Preference());
            $result['preferences'] = ob_get_clean();
        }
        header('Content-Type: application/json');
        echo json_encode($result, JSON_THROW_ON_ERROR);
        exit;
    }
    Session::addMessageAfterRedirect($message, false, $saved ? INFO : ERROR);
}
Html::redirect($GLOBALS['CFG_GLPI']['root_doc'] . '/front/preference.php?forcetab=' . urlencode(PreferenceTab::class . '$1'));
