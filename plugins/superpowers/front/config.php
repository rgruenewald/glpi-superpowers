<?php

declare(strict_types=1);

use Glpi\Application\View\TemplateRenderer;
use GlpiPlugin\Superpowers\Branding;
use GlpiPlugin\Superpowers\Modules;
use GlpiPlugin\Superpowers\SettingsView;
use GlpiPlugin\Superpowers\SharedSearchRemoval;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
Session::checkRight('config', UPDATE);
if (!Plugin::isPluginActive('superpowers')) {
    throw new Glpi\Exception\Http\AccessDeniedHttpException();
}
$url = $GLOBALS['CFG_GLPI']['root_doc'] . '/plugins/superpowers/front/config.php';
$labels = [
    'navigation' => __('Navigation & Appearance', 'superpowers'),
    'workspace' => 'Ticket Workspace',
    'performance' => __('Performance', 'superpowers'),
    'rules' => __('Ticket rules', 'superpowers'),
    'mailer' => 'Ticketmailer',
    'notifications' => __('Agent notifications', 'superpowers'),
    'knowledge' => __('Knowledge base', 'superpowers'),
];
$icons = [
    'performance' => 'gauge', 'navigation' => 'compass', 'workspace' => 'layout-dashboard', 'rules' => 'adjustments',
    'mailer' => 'mail', 'notifications' => 'bell', 'knowledge' => 'book',
];
$descriptions = [
    'performance' => __('Defer hidden dashboard updates and check page load times locally.', 'superpowers'),
    'rules' => __('Protect opening dates and control status changes after replies and solutions.', 'superpowers'),
    'navigation' => __('Choose the menu position, shortcuts and start page for agents.', 'superpowers'),
    'workspace' => __('Group saved ticket searches in the sidebar. Agents can reply, create tasks and add documents directly in the ticket timeline.', 'superpowers'),
    'mailer' => __('Write emails and replies directly in a ticket. Sent messages appear in the timeline. Use private notes for internal discussions.', 'superpowers'),
    'notifications' => __('Choose which profiles can enable emails about new tickets, external replies and assignments in their personal settings.', 'superpowers'),
    'knowledge' => __('Articles and FAQs that start with a main heading no longer show an extra title. Update details appear below the text.', 'superpowers'),
];
if (GlpiPlugin\Superpowers\Spam\Access::administrator()) {
    $labels['spam'] = __('Spam protection', 'superpowers');
    $icons['spam'] = 'shield-check';
    $descriptions['spam'] = __('Filter all Superpowers IMAP receivers except those you exclude.', 'superpowers');
}
$section = $_GET['section'] ?? '';
$posted = $_SERVER['REQUEST_METHOD'] === 'POST';
$pages = [
    'workspace' => ['overview' => __('Ticket overview', 'superpowers'), 'details' => __('Ticket details', 'superpowers')],
    'navigation' => ['layout' => __('Menu & layout', 'superpowers'), 'branding' => __('Logo & colors', 'superpowers'), 'start' => __('Start page & links', 'superpowers')],
];
if (!$posted) {
    $section = match ($section) {
        'appearance' => 'navigation', 'profiles', 'searches' => 'workspace', default => $section,
    };
}
$tabs = is_string($section) ? ($pages[$section] ?? []) : [];
$tab = $_GET['tab'] ?? array_key_first($tabs);
if (!$posted && $tabs && ($tab === 'profiles' || ($_GET['section'] ?? '') === 'profiles')) {
    $tab = $section === 'workspace' ? 'details' : 'layout';
}
$audiencePost = $posted && isset($_POST['feature']) && in_array($section, ['navigation', 'workspace', 'knowledge', 'mailer'], true);
if (!is_string($section) || $section === 'spam' || (!isset($labels[$section]) && $section !== '' && !($posted && $section === 'toggle'))
    || ($tab !== null && (!is_string($tab) || !isset($tabs[$tab])))
    || ($posted && !$audiencePost && !$tabs && !in_array($section, ['toggle', 'notifications', 'knowledge', 'rules', 'performance'], true))) {
    throw new Glpi\Exception\Http\BadRequestHttpException();
}
$inline = $posted && ($_POST['inline_save'] ?? '') === '1' && $section !== 'toggle';
$error = '';
$confirmDisable = null;
$confirmTitle = __('Disable module?', 'superpowers');
$confirmAction = __('Save and disable', 'superpowers');
if ($posted) {
    try {
        $before = $inline && $tab === 'overview' && isset($_POST['searches']) ? SharedSearchRemoval::assignments() : null;
        $result = Modules::save($audiencePost ? 'audience' : ($tab ?? $section), $_POST);
        if (!$inline) {
            if ($audiencePost && $section === 'mailer') {
                Html::redirect($GLOBALS['CFG_GLPI']['root_doc'] . '/plugins/superpowers/front/config.form.php');
                exit;
            }
            Session::addMessageAfterRedirect(__('Settings saved.', 'superpowers'), false, INFO);
            $anchor = $section === 'toggle' ? $_POST['module'] : $section;
            if ($section === 'toggle' && isset($_POST['return_detail'])) {
                $detail = $anchor === 'interface' ? 'navigation' : $anchor;
                $returnTab = $_POST['return_detail'];
                $target = is_string($returnTab) && isset($pages[$detail][$returnTab]) ? '&tab=' . $returnTab : '';
                Html::redirect($url . '?section=' . $detail . $target);
                exit;
            }
            Html::redirect($url . ($section === 'toggle' ? '#sp-' . ($anchor === 'interface' ? 'navigation' : $anchor)
                : '?section=' . $section . ($tab ? '&tab=' . $tab : '')));
            exit;
        }
    } catch (InvalidArgumentException $exception) {
        if (str_starts_with($exception->getMessage(), 'confirm:')) {
            $confirmDisable = substr($exception->getMessage(), 8);
        }
        $featureLabel = null;
        if (str_starts_with($confirmDisable ?? '', 'feature:')) {
            $featureLabel = match (substr($confirmDisable, 8)) {
                'landing' => __('Start page', 'superpowers'),
                'logo' => __('Logo destination', 'superpowers'),
                'navigation' => __('Header & navigation', 'superpowers'),
                'overview', 'details' => $pages['workspace'][substr($confirmDisable, 8)],
                'knowledge' => __('Article view', 'superpowers'),
            };
            $confirmTitle = sprintf(__('Reset %s?', 'superpowers'), $featureLabel);
            $confirmAction = __('Reset', 'superpowers');
        }
        $error = match ($exception->getMessage()) {
            'confirm:' . $confirmDisable => $featureLabel !== null
                ? sprintf(
                    __('Removing the last profile will reset %s to the GLPI standard. Other module settings remain unchanged.', 'superpowers'),
                    $featureLabel
                )
                : sprintf(
                    __('Saving this change will disable the entire %s module.', 'superpowers'),
                    $labels[$confirmDisable === 'interface' ? 'navigation' : $confirmDisable]
                ),
            'receivers' => __('Resolve pending mail imports before disabling spam protection.', 'superpowers'),
            'branding' => __('Check the shape, color values and palette.', 'superpowers'),
            'image' => __('Choose a valid PNG, JPEG or WebP image up to 2 MB.', 'superpowers'),
            'stale' => __('Settings changed elsewhere. Reload the page before editing.', 'superpowers'),
            'default' => __('Check the GLPI default. Reload if it was changed elsewhere.', 'superpowers'),
            'hidden' => __('Keep unavailable searches in their original group.', 'superpowers'),
            'standards' => __('Check standard filter names and day limits.', 'superpowers'),
            'searches' => __('Check the JSON format, start view and search groups.', 'superpowers'),
            'group' => __('Each group needs a name and at least one search.', 'superpowers'),
            'ids' => __('Use positive search IDs, each in one group only.', 'superpowers'),
            'templates' => __('Choose a valid ticket template for each event.', 'superpowers'),
            'incomplete' => __('Setup required', 'superpowers'),
            'recipients' => __('Choose at least one recipient profile.', 'superpowers'),
            default => __('Settings were not saved.', 'superpowers'),
        };
    }
    if ($inline && $error !== '') {
        header('Content-Type: application/json');
        echo json_encode([
            'saved' => false, 'message' => $error, 'confirmDisable' => $confirmDisable,
            'confirmTitle' => $confirmTitle, 'confirmAction' => $confirmAction,
        ], JSON_THROW_ON_ERROR);
        exit;
    }
    if ($section === 'toggle') {
        // A failed activation must show the saved profiles, not an empty toggle POST.
        $section = ($_POST['module'] ?? '') === 'notifications' ? 'notifications' : '';
        $posted = false;
    }
}
$snapshot = Modules::formSnapshot();
$revision = $snapshot['revision'];
if ($error !== '' && ($_POST['revision'] ?? null) !== $revision) {
    $posted = false;
}
// A failed profile-only submission has no values for the surrounding settings form.
if ($audiencePost) {
    $posted = false;
}
$settings = $snapshot['settings'];
$saved = array_intersect_key($settings, $labels);
$saved['navigation'] = $settings['interface'];
$issues = $snapshot['issues'];
if (isset($issues['interface'])) {
    $issues['navigation'] = $issues['interface'];
}
$issue = match ($issues[$section] ?? '') {
    'features' => __('Select at least one feature.', 'superpowers'),
    'templates' => __('Choose a valid ticket template for each event.', 'superpowers'),
    default => '',
};
$status = static fn(string $key): array => match (true) {
    isset($issues[$key]) => [__('Setup required', 'superpowers'), 'warning'],
    !$saved[$key] => [__('Inactive', 'superpowers'), 'secondary'],
    default => [__('Active', 'superpowers'), 'success'],
};
if ($inline && isset($result)) {
    $searchTokens = isset($before) && $revision === $result['revision'] ? SharedSearchRemoval::choices($before) : [];
    [$state, $color] = $status($section);
    header('Content-Type: application/json');
    echo json_encode([
        'searchTokens' => $searchTokens,
        'branding' => $tab === 'branding' ? Branding::appearance() : null,
        'saved' => true, 'revision' => $result['revision'], 'original' => $result['original'], 'state' => $state, 'color' => $color,
        'issue' => $issue,
        'confirmedShutdown' => isset($_POST['confirm_disable']) && !$saved[$section],
    ], JSON_THROW_ON_ERROR);
    exit;
}
if ($tab === 'details') {
    \GlpiPlugin\Superpowers\Core\Integration\PageAssets::detailSettings();
}
Html::header('GLPI Superpowers', $url, 'config', 'plugins');
$action = '?section=' . $section . ($tabs ? '&tab=' . $tab : '');
$conflict = Modules::conflict();
$view = compact('section', 'revision', 'conflict', 'confirmDisable', 'error', 'action', 'labels', 'icons', 'descriptions');
if (!$conflict && $confirmDisable !== null) {
    $view += compact('confirmTitle', 'confirmAction') + [
        'hiddenFields' => SettingsView::hiddenFields(array_diff_key($_POST, array_flip(['_glpi_csrf_token', 'confirm_disable']))),
        'csrf' => Session::getNewCSRFToken(),
    ];
} elseif (!$conflict && $section === '') {
    $states = $tokens = [];
    foreach (array_keys($labels) as $key) {
        $states[$key] = $status($key);
        $tokens[$key] = Session::getNewCSRFToken();
    }
    $view += compact('saved', 'issues', 'states', 'tokens');
} elseif (!$conflict) {
    [$state, $color] = $status($section);
    $view += compact('state', 'color', 'issue', 'tabs', 'tab', 'posted') + [
        'toggleToken' => Session::getNewCSRFToken(),
        'moduleEnabled' => $saved[$section],
    ];
    $view += (new SettingsView($posted ? $_POST : null))->detail($tab ?? $section, $action, $revision, $snapshot['branding']);
}
echo TemplateRenderer::getInstance()->render('@superpowers/settings/index.html.twig', $view);
Html::footer();
