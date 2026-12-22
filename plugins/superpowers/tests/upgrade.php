<?php
// Exercise the install hook against an existing table in the disposable stack.
use GlpiPlugin\Superpowers\Preferences;
use GlpiPlugin\Superpowers\AgentTemplates;

if (PHP_SAPI !== 'cli' || getenv('SUPERPOWERS_E2E') !== '1' || getenv('GLPI_SMTP_HOST') !== 'mailpit') {
    exit(1);
}
require '/var/www/html/vendor/autoload.php';
(new Glpi\Kernel\Kernel())->boot();
global $DB;
$user = new User();
if (!$user->getFromDBbyName('glpi')) {
    throw new RuntimeException('Missing synthetic administrator');
}
$id = (int) $user->getID();
$override = ['notify_new' => 1, 'notify_unassigned' => 0, 'notify_assigned' => 1, 'notify_assignment' => 0];
$templates = AgentTemplates::choices();
$ids = array_map(AgentTemplates::selected(...), array_keys(AgentTemplates::SUBJECTS));
if (count(array_unique($ids)) !== 4 || array_diff($ids, array_keys($templates))) {
    throw new RuntimeException('Missing editable ticket templates');
}
$translation = ['notificationtemplates_id' => $ids[1], 'language' => ''];
if ($argv[1] === 'seed') {
    // The site default must not leak into an unsupported user's plugin UI.
    $CFG_GLPI['language'] = 'de_DE';
    foreach (['fr_FR' => 'Résolu', 'fr_CA' => 'Résolu', 'fr_BE' => 'Résolu', 'nl_NL' => 'Solved', 'de_DE' => 'Gelöst',
              'pt_BR' => 'Solucionado', 'pt_PT' => 'Solucionado', 'it_IT' => 'Risolto', 'es_ES' => 'Resuelto'] as $locale => $label) {
        $_SESSION['glpilanguage'] = $locale;
        Session::loadLanguage($locale, false);
        GlpiPlugin\Superpowers\Language::register();
        Plugin::loadLang('superpowers');
        if (__('Solved', 'superpowers') !== $label || $GLOBALS['TRANSLATE']->getLocale() !== $locale) {
            throw new RuntimeException('Unexpected plugin language for ' . $locale);
        }
    }
    $DB->delete('glpi_notificationtemplatetranslations', ['notificationtemplates_id' => $ids[0], 'language' => 'fr_FR']);
    $DB->update('glpi_notificationtemplatetranslations', ['subject' => 'Exemple ##ticket.id##'],
        ['notificationtemplates_id' => $ids[1], 'language' => 'fr_FR']);
    $DB->update('glpi_notificationtemplatetranslations', ['subject' => 'Custom reply ##ticket.id##'], $translation);
    if (Preferences::all($id) !== [] || !$DB->insert(Preferences::TABLE, ['users_id' => $id, 'entities_id' => 0] + $override)) {
        throw new RuntimeException('Cannot seed clean preferences table');
    }
    // Simulate the previous schema on the disposable stack. The new switch must stay off.
    $DB->doQuery('ALTER TABLE ' . Preferences::TABLE . ' DROP COLUMN notify_unassigned,
        ALTER COLUMN notify_new SET DEFAULT 1, ALTER COLUMN notify_assigned SET DEFAULT 1,
        ALTER COLUMN notify_assignment SET DEFAULT 1');
} elseif ($argv[1] !== 'verify' || Preferences::all($id) !== [0 => $override]) {
    throw new RuntimeException('Reinstallation changed preferences');
} else {
    foreach (Preferences::DEFAULTS as $field => $default) {
        if ((string) $DB->listFields(Preferences::TABLE)[$field]['Default'] !== (string) $default) {
            throw new RuntimeException('Unexpected upgraded default: ' . $field);
        }
    }
    foreach (['es_MX' => 'Nuevo ticket', 'pt_PT' => 'Novo chamado', 'it_IT' => 'Nuovo ticket', 'nl_NL' => 'New ticket'] as $locale => $expected) {
        $message = AgentTemplates::render($ids[0], $locale, 42, 'https://example.test/ticket/42');
        if (($message['subject'] ?? null) !== $expected) {
            throw new RuntimeException('Unexpected notification subject for ' . $locale);
        }
    }
    foreach ([0 => 'Nouveau ticket', 1 => 'Exemple 42'] as $index => $expected) {
        $french = AgentTemplates::render($ids[$index], 'fr_CA', 42, 'https://example.test/ticket/42');
        if (($french['subject'] ?? null) !== $expected) {
            throw new RuntimeException('Missing or overwritten French template');
        }
    }
    $message = AgentTemplates::render($ids[1], 'en_GB', 42, 'https://example.test/ticket/42');
    if ($message['subject'] !== 'Custom reply 42') {
        throw new RuntimeException('Reinstallation overwrote custom subject');
    }
    $DB->update('glpi_notificationtemplatetranslations', ['subject' => '##ticket.content##'], $translation);
    if (isset(AgentTemplates::choices()[$ids[1]]) || AgentTemplates::render($ids[1], 'en_GB', 42, 'test') !== null) {
        throw new RuntimeException('Unsupported tags not rejected');
    }
    $DB->update('glpi_notificationtemplatetranslations', ['subject' => 'Custom reply ##ticket.id##'], $translation);
    $original = $DB->request(['FROM' => 'glpi_notificationtemplatetranslations', 'WHERE' => $translation])->current()['content_html'];
    $DB->update('glpi_notificationtemplatetranslations', ['content_html' => '<img src="/front/document.send.php?docid=42">'], $translation);
    if (isset(AgentTemplates::choices()[$ids[1]]) || AgentTemplates::render($ids[1], 'en_GB', 42, 'test') !== null) {
        throw new RuntimeException('Inline GLPI document accepted');
    }
    $DB->update('glpi_notificationtemplatetranslations', ['content_html' => $original], $translation);
    echo "Verified existing agent preferences after reinstall" . PHP_EOL;
}
