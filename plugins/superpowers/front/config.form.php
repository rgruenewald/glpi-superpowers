<?php
/**
 * Global preferences and per-entity notification-template subject/signature.
 */
use Glpi\Application\View\TemplateRenderer;
use GlpiPlugin\Superpowers\Ticketmailer\TicketmailerSettings;

require_once __DIR__ . '/../inc/bootstrap.php';

Session::checkLoginUser();
if (!Plugin::isPluginActive('superpowers') || \GlpiPlugin\Superpowers\Modules::conflict()) {
    throw new \Glpi\Exception\Http\AccessDeniedHttpException();
}
Session::checkRight('config', UPDATE);

$entities_id = (int) ($_GET['entities_id'] ?? $_POST['entities_id'] ?? ($_SESSION['glpiactive_entity'] ?? 0));
if (!Session::haveAccessToEntity($entities_id)) {
    PluginSuperpowersConfig::displayRightError();
}
global $CFG_GLPI;
$config_url = rtrim((string) ($CFG_GLPI['root_doc'] ?? ''), '/') . '/plugins/superpowers/front/config.form.php';
$escape = static fn(string $text): string => htmlspecialchars($text, ENT_QUOTES, 'UTF-8');

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (isset($_POST['inline_save']) && ($_POST['complete'] ?? '') !== '1') {
        throw new \Glpi\Exception\Http\AccessDeniedHttpException();
    }
    $saved = true;
    $result = [];
    $redirect = $config_url . '?entities_id=' . $entities_id;
    $entity = $entities_id;
    if (isset($_POST['creation']) && is_array($_POST['creation'])) {
        $scope = 'creation';
        $message = __('Ticket creation settings saved.', 'superpowers');
        $redirect .= '#creation-' . $entity;
    } elseif (isset($_POST['save_template_assignment'])) {
        $scope = 'template';
        $entity = filter_var($_POST['assignment_entities_id'] ?? null, FILTER_VALIDATE_INT);
        if (!is_int($entity) || $entity < 0 || !Session::haveAccessToEntity($entity)) {
            PluginSuperpowersConfig::displayRightError();
        }
        $message = __('Template assignment saved.', 'superpowers');
        $redirect .= '#superpowers-assignment-' . $entity;
    } elseif (isset($_POST['save_global_settings'])) {
        $scope = 'global';
        $entity = 0;
        $message = __('Global settings saved.', 'superpowers');
    } else {
        throw new \Glpi\Exception\Http\BadRequestHttpException();
    }
    try {
        $result = TicketmailerSettings::save($scope, $entity, $_POST);
    } catch (InvalidArgumentException $error) {
        $saved = false;
        $message = match ($error->getMessage()) {
            'stale' => __('Settings changed elsewhere. Reload the page before editing.', 'superpowers'),
            'template' => __('Could not save this template. Check your selection.', 'superpowers'),
            default => __('Save could not be confirmed. Check the settings before trying again.', 'superpowers'),
        };
    }
    if (($_POST['inline_save'] ?? '') === '1') {
        header('Content-Type: application/json');
        echo json_encode(['saved' => $saved, 'message' => $message] + $result, JSON_THROW_ON_ERROR);
        exit;
    }
    Session::addMessageAfterRedirect($message, false, $saved ? INFO : ERROR);
    Html::redirect($redirect);
}

Html::header(__('Outbound email', 'superpowers'), $config_url, 'config', 'plugins');

$snapshot = \GlpiPlugin\Superpowers\Modules::formSnapshot();
$revision = $snapshot['revision'];
[$state, $color] = match (true) {
    isset($snapshot['issues']['mailer']) => [__('Setup required', 'superpowers'), 'warning'],
    $snapshot['settings']['mailer'] => [__('Active', 'superpowers'), 'success'],
    default => [__('Inactive', 'superpowers'), 'secondary'],
};
$audience = new \GlpiPlugin\Superpowers\Audience();
$settings = PluginSuperpowersConfig::forEntity(0);
$footer = static function (string $scope, int $entity, array $values) use ($escape): void {
    echo Html::hidden('revision', ['value' => TicketmailerSettings::revision($scope, $entity, $values)]);
    echo Html::hidden('complete', ['value' => 1]);
    echo '<div data-fallback class="card-footer sticky-bottom bg-body d-flex gap-3 flex-wrap align-items-center">'
        . '<button type="submit" class="btn btn-primary text-wrap text-break ms-auto order-last"><i class="ti ti-device-floppy me-1" aria-hidden="true"></i>' . $escape(__('Save', 'superpowers')) . '</button>'
        . '<span role="status" data-unsaved hidden>' . $escape(__('Unsaved changes', 'superpowers')) . '</span>'
        . '<span role="status" data-result></span></div></form>';
};
$back = $escape(__('Back to modules', 'superpowers'));
echo '<div id="superpowers-settings" data-revision="' . $revision . '" class="text-break" data-error="'
    . $escape(__('Save could not be confirmed. Check the settings before trying again.', 'superpowers')) . '">'
    . '<div class="card sp-detail sp-settings sp-mail"><div class="card-header gap-2 py-2">'
    . '<a href="config.php#sp-mailer" class="btn btn-icon btn-ghost-secondary flex-shrink-0" title="' . $back . '" aria-label="' . $back . '">'
    . '<i class="ti ti-arrow-left fs-2" aria-hidden="true"></i></a>'
    . '<h2 class="mb-0"><i class="ti ti-mail me-2" aria-hidden="true"></i>Ticketmailer</h2>'
    . '<span data-state class="badge bg-' . $color . '-lt"><span class="text-body">' . $escape($state) . '</span></span></div>'
    . '<nav class="nav nav-tabs px-2" id="sp-mail-tabs" hidden>';
foreach (['replies' => __('Replies and timeline', 'superpowers'), 'actions' => __('Actions & dialog', 'superpowers'),
    'templates' => __('Template by entity', 'superpowers'), 'creation' => __('Ticket creation', 'superpowers')] as $key => $title) {
    echo '<a class="nav-link" href="#' . $key . '">' . $escape($title) . '</a>';
}
echo '</nav>';
echo '<div class="card-body">';
echo '<div data-mail-panel="replies actions"><form data-autosave data-own-revision method="post" action="' . $escape($config_url) . '">';
echo Html::hidden('_glpi_csrf_token', ['value' => Session::getNewCSRFToken()]);
echo Html::hidden('entities_id', ['value' => $entities_id]);
echo Html::hidden('save_global_settings', ['value' => 1]);
echo '<h2 class="visually-hidden">' . __('Global settings', 'superpowers') . '</h2>';
$groups = [
    [__('Replies and timeline', 'superpowers'), __('The waiting status only takes effect when the reply is sent. Timeline order applies to all tickets.', 'superpowers'), [
        'set_waiting' => __('Preselect waiting status', 'superpowers'),
        'timeline_newest_first' => __('Newest timeline entries first', 'superpowers'),
    ]],
    [__('Ticket actions', 'superpowers'), __('Choose which actions appear as buttons on the ticket. Other actions stay in the GLPI menu.', 'superpowers'), [
        'show_action_reply' => __('Answer', 'superpowers'),
        'show_action_task' => __('Task', 'superpowers'),
        'show_action_document' => __('Document', 'superpowers'),
        'show_action_internal_note' => __('Internal note', 'superpowers'),
    ]],
    [__('Email dialog', 'superpowers'), __('Choose the available email and internal-note controls.', 'superpowers'), [
        'show_sender_entity_hierarchy' => __('Show full entity hierarchy in sender selection', 'superpowers'),
        'show_answer_templates' => __('Answer templates', 'superpowers'),
        'show_solution_templates' => __('Solution templates', 'superpowers'),
        'show_followup_source' => __('Followup source', 'superpowers'),
    ]],
];
echo TemplateRenderer::getInstance()->render('@superpowers/settings/mail-options.html.twig', [
    'groups' => $groups,
    'settings' => $settings,
]);
$footer('global', 0, TicketmailerSettings::switches($settings));
echo '<div data-mail-panel="replies">';
$audience->panel('mailer', 'Ticketmailer');
echo '</div></div>';
$audience->forms('config.php?section=mailer', $revision);

global $DB;
$active_entities = array_values(array_unique(array_map('intval', Session::getActiveEntities())));
$active_entity = (int) ($_SESSION['glpiactive_entity'] ?? 0);
if (!in_array($active_entity, $active_entities, true) && Session::haveAccessToEntity($active_entity)) {
    $active_entities[] = $active_entity;
}
$entities = [];
if ($active_entities !== []) {
    foreach ($DB->request([
        'SELECT' => ['id', 'name', 'completename'],
        'FROM' => Entity::getTable(),
        'WHERE' => ['id' => $active_entities],
        'ORDERBY' => 'completename',
    ]) as $entity) {
        $entities[(int) $entity['id']] = $entity;
    }
}

echo '<section data-mail-panel="templates"><h2 class="h3">'
    . __('Template by entity', 'superpowers') . '</h2><div class="text-secondary mb-3">'
    . __('The selected template provides the initial subject and signature.', 'superpowers') . ' '
    . __('Without its own template, an entity can inherit one from a parent entity.', 'superpowers')
    . '</div>';
foreach ($entities as $matrix_entities_id => $entity) {
    $assignment = PluginSuperpowersConfig::notificationTemplateAssignmentForEntity($matrix_entities_id);
    $source = $entities[$assignment['source_entities_id']]['completename']
        ?? $entities[$assignment['source_entities_id']]['name']
        ?? (string) $assignment['source_entities_id'];
    $effective = __('No template', 'superpowers');
    if ($assignment['effective'] > 0) {
        $template = new NotificationTemplate();
        $effective = $template->getFromDB($assignment['effective'])
            ? $escape((string) $template->getName())
            : $escape(sprintf(__('Template #%d', 'superpowers'), $assignment['effective']));
        if ($assignment['source_entities_id'] !== $matrix_entities_id) {
            $effective .= '<div class="text-secondary">'
                . $escape(sprintf(__('Inherited from %s', 'superpowers'), (string) $source)) . '</div>';
        }
    }
    $form_id = 'superpowers-assignment-' . $matrix_entities_id;
    $name = (string) ($entity['name'] ?: $entity['completename']);
    echo '<form data-autosave data-own-revision class="sp-card" id="' . $form_id . '" data-template="' . $assignment['direct']
        . '" method="post" action="' . $escape($config_url) . '">';
    echo Html::hidden('_glpi_csrf_token', ['value' => Session::getNewCSRFToken()]);
    echo Html::hidden('entities_id', ['value' => $entities_id]);
    echo Html::hidden('assignment_entities_id', ['value' => $matrix_entities_id]);
    echo Html::hidden('save_template_assignment', ['value' => 1]);
    echo '<div class="mb-3"><h3>' . $escape((string) ($entity['completename'] ?: $name)) . '</h3>';
    $rand = mt_rand();
    echo '<label class="form-label" for="dropdown_notificationtemplates_id' . $rand . '">'
        . __('Assigned template', 'superpowers') . '</label>';
    NotificationTemplate::dropdown([
        'name'       => 'notificationtemplates_id',
        'rand'       => $rand,
        'value'      => $assignment['direct'],
        'width'      => '100%',
        'emptylabel' => $matrix_entities_id === 0 ? __('No template', 'superpowers') : __('Inherit from parent', 'superpowers'),
        'condition'  => ['itemtype' => Ticket::class],
    ]);
    echo '<div class="form-label mt-3">' . __('Effective template', 'superpowers') . '</div>'
        . '<div data-effective="' . $escape(__('Reload the page to see the effective template.', 'superpowers')) . '">'
        . $effective . '</div></div>';
    $footer('template', $matrix_entities_id, [$assignment['direct']]);
}
if ($entities === []) {
    echo '<div class="sp-card">' . __('No accessible entities.', 'superpowers') . '</div>';
}
echo '</section>';
$profiles = PluginSuperpowersCreation::profiles();
$policies = Config::getConfigurationValues('plugin:superpowers');
echo '<section data-mail-panel="creation" id="sp-creation"><h2 class="h3">' . __('Ticket creation', 'superpowers') . '</h2><p>'
    . __('Exclusive mode requires ticket creation, read and update rights. Linked creation is unavailable.', 'superpowers') . '</p>';
foreach ($entities as $id => $entity) {
    echo '<form data-autosave data-own-revision class="sp-card" id="creation-' . $id . '" method="post" action="' . $escape($config_url) . '">'
        . Html::hidden('_glpi_csrf_token', ['value' => Session::getNewCSRFToken()])
        . Html::hidden('entities_id', ['value' => $id])
        . '<h3>' . $escape($entity['completename']) . '</h3><div class="row g-3 mb-3">';
    $modes = TicketmailerSettings::policies($id, $profiles, $policies);
    echo TemplateRenderer::getInstance()->render('@superpowers/settings/creation-policies.html.twig', [
        'profiles' => $profiles,
        'modes' => $modes,
    ]);
    echo '</div>';
    $footer('creation', $id, $modes);
}
echo '</section></div></div></div>';
Html::footer();
