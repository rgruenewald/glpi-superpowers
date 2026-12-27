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

$search = is_string($_GET['entity_search'] ?? null) ? trim($_GET['entity_search']) : '';
$page = (int) ($_GET['entity_page'] ?? 1);
$listQuery = http_build_query(['entity_search' => $search, 'entity_page' => $page]);
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (isset($_POST['inline_save']) && ($_POST['complete'] ?? '') !== '1') {
        throw new \Glpi\Exception\Http\AccessDeniedHttpException();
    }
    $saved = true;
    $result = [];
    $redirect = $config_url . '?entities_id=' . $entities_id . '&' . $listQuery;
    $entity = $entities_id;
    if (isset($_POST['creation_default'])) {
        $scope = 'creation_default';
        $entity = 0;
        $message = __('Ticket creation settings saved.', 'superpowers');
        $redirect .= '#creation';
    } elseif (isset($_POST['creation']) && is_array($_POST['creation'])) {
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

$footer = static function (string $scope, int $entity, array $values) use ($escape): void {
    echo Html::hidden('revision', ['value' => TicketmailerSettings::revision($scope, $entity, $values)]);
    echo Html::hidden('complete', ['value' => 1]);
    echo '<div data-fallback class="card-footer sticky-bottom bg-body d-flex gap-3 flex-wrap align-items-center">'
        . '<button type="submit" class="btn btn-primary text-wrap text-break ms-auto order-last"><i class="ti ti-device-floppy me-1" aria-hidden="true"></i>' . $escape(__('Save', 'superpowers')) . '</button>'
        . '<span role="status" data-unsaved hidden>' . $escape(__('Unsaved changes', 'superpowers')) . '</span>'
        . '<span role="status" data-result></span></div></form>';
};
$fragment = $_GET['entity_list'] ?? null;
if (!in_array($fragment, ['templates', 'creation'], true)) {
    $fragment = null;
}
if ($fragment === null) {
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
    $back = $escape(__('Back to modules', 'superpowers'));
    echo '<div id="superpowers-settings" data-revision="' . $revision . '" class="text-break" data-error="'
        . $escape(__('Save could not be confirmed. Check the settings before trying again.', 'superpowers')) . '">'
        . '<div class="card sp-detail sp-settings sp-mail"><div class="card-header gap-2 py-2">'
        . '<a href="config.php#sp-mailer" class="btn btn-icon btn-ghost-secondary flex-shrink-0" title="' . $back . '" aria-label="' . $back . '">'
        . '<i class="ti ti-arrow-left fs-2" aria-hidden="true"></i></a>'
        . '<h2 class="mb-0"><i class="ti ti-mail me-2" aria-hidden="true"></i>Ticketmailer</h2>'
        . '<span data-state class="badge bg-' . $color . '-lt"><span class="text-body">' . $escape($state) . '</span></span></div>'
        . '<nav class="nav nav-tabs px-2" id="sp-mail-tabs" hidden>';
    foreach (['replies' => __('Replies and timeline', 'superpowers'), 'actions' => __('Actions & fields', 'superpowers'),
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
        ['replies', __('Email replies', 'superpowers'), [
            'public_reply' => __('Public reply without email', 'superpowers'),
            'set_waiting' => __('Preselect “Waiting” for replies', 'superpowers'),
        ]],
        ['replies', __('Ticket timeline', 'superpowers'), [
            'timeline_newest_first' => __('Show the newest entries first in all tickets', 'superpowers'),
        ]],
        ['actions', __('Ticket actions', 'superpowers'), [
            'show_action_reply' => __('Answer', 'superpowers'),
            'show_action_task' => __('Task', 'superpowers'),
            'show_action_document' => __('Document', 'superpowers'),
            'show_action_internal_note' => __('Internal note', 'superpowers'),
            'pin_native_solution' => __('Solution', 'superpowers'),
            'pin_native_validation' => __('Request approval', 'superpowers'),
        ]],
        ['actions', __('Visible email fields', 'superpowers'), [
            'show_sender_entity_hierarchy' => __('Parent entities in sender list', 'superpowers'),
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
}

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
        'ORDERBY' => ['completename', 'name', 'id'],
    ]) as $entity) {
        $entity['completename'] = $entity['completename'] ?: ($entity['name'] ?: '#' . $entity['id']);
        $entities[(int) $entity['id']] = $entity;
    }
}

$list = PluginSuperpowersConfig::entityPage($entities, $search, $page);
$listUrl = $escape($config_url . '?' . $listQuery);
$entityFilter = static function (string $tab) use ($list, $entities_id, $search, $escape): void {
    echo '<form data-entity-filter data-error="' . $escape(__('Could not refresh the list. Try again.', 'superpowers')) . '" method="get" action="#' . $tab . '" class="d-flex flex-wrap gap-2 align-items-center mb-3">'
        . Html::hidden('entities_id', ['value' => $entities_id])
        . '<input class="form-control w-auto mw-100" type="search" name="entity_search" value="' . $escape($search) . '"'
        . ' placeholder="' . __('Search entities', 'superpowers') . '" aria-label="' . __('Search entities', 'superpowers') . '">'
        . '<div data-pages class="ms-auto d-flex flex-wrap gap-2 align-items-center">';
    if ($search !== '') {
        echo '<a data-clear href="?entities_id=' . $entities_id . '#' . $tab . '">' . __('Show all', 'superpowers') . '</a>';
    }
    echo '<span class="ms-auto" role="status">' . sprintf(__('Entities: %d', 'superpowers'), $list['total']) . '</span>';
    if ($list['pages'] > 1) {
        foreach ([-1 => __('Previous', 'superpowers'), 1 => __('Next', 'superpowers')] as $step => $label) {
            $target = $list['page'] + $step;
            if ($target >= 1 && $target <= $list['pages']) {
                $query = http_build_query(['entities_id' => $entities_id, 'entity_search' => $search, 'entity_page' => $target]);
                echo '<a class="btn" data-page="' . $target . '" href="?' . $escape($query) . '#' . $tab . '">' . $label . '</a>';
            }
            if ($step === -1) {
                echo '<span>' . $list['page'] . ' / ' . $list['pages'] . '</span>';
            }
        }
    }
    echo '</div></form>';
};
if ($fragment !== 'creation') {
    echo '<section data-mail-panel="templates"><h2 class="h3">'
        . __('Template by entity', 'superpowers') . '</h2><div class="text-secondary mb-3">'
        . __('The selected template provides the initial subject and signature.', 'superpowers') . ' '
        . __('Without its own template, an entity can inherit one from a parent entity.', 'superpowers')
        . '</div>';
    $entityFilter('templates');
    echo '<div class="row g-2 mx-0 d-none d-md-flex fw-semibold pb-2">';
    foreach ([__('Entity', 'superpowers'), __('Assigned template', 'superpowers'), __('Effective template', 'superpowers')] as $heading) {
        echo '<div class="col-4">' . $escape($heading) . '</div>';
    }
    echo '</div><div data-entity-rows>';
    $templates = $templateRows = [];
    foreach ($DB->request([
        'SELECT' => ['id', 'name', 'itemtype'], 'FROM' => 'glpi_notificationtemplates',
        'WHERE' => ['itemtype' => Ticket::class], 'ORDERBY' => ['name', 'id'],
    ]) as $template) {
        $templates[(int) $template['id']] = $template['name'];
        $templateRows[(int) $template['id']] = $template;
    }
    $assignmentPage = PluginSuperpowersConfig::templateAssignmentPage(array_keys($list['rows']), $templateRows);
    foreach ($list['rows'] as $matrix_entities_id => $entity) {
        $assignment = PluginSuperpowersConfig::notificationTemplateAssignmentForEntity($matrix_entities_id, $assignmentPage);
        $source = $entities[$assignment['source_entities_id']]['completename']
            ?? $entities[$assignment['source_entities_id']]['name']
            ?? (string) $assignment['source_entities_id'];
        $effective = __('No template', 'superpowers');
        if ($assignment['effective'] > 0) {
            $effective = $escape($templates[$assignment['effective']] ?? sprintf(__('Template #%d', 'superpowers'), $assignment['effective']));
            if ($assignment['source_entities_id'] !== $matrix_entities_id) {
                $effective .= ' <span class="text-secondary">(' . $escape(sprintf(__('Inherited from %s', 'superpowers'), (string) $source)) . ')</span>';
            }
        }
        $form_id = 'superpowers-assignment-' . $matrix_entities_id;
        $name = (string) ($entity['name'] ?: $entity['completename']);
        echo '<form data-autosave data-own-revision class="border-top py-2" id="' . $form_id . '" data-template="' . $assignment['direct']
            . '" method="post" action="' . $listUrl . '">';
        echo Html::hidden('_glpi_csrf_token', ['value' => Session::getNewCSRFToken()]);
        echo Html::hidden('entities_id', ['value' => $entities_id]);
        echo Html::hidden('assignment_entities_id', ['value' => $matrix_entities_id]);
        echo Html::hidden('save_template_assignment', ['value' => 1]);
        echo '<div class="row g-2 mx-0 align-items-center"><h3 class="col-12 col-md-4 fs-4 mb-0">'
            . $escape((string) ($entity['completename'] ?: $name)) . '</h3><div class="col-12 col-md-4">';
        $empty = $matrix_entities_id === 0 ? __('No template', 'superpowers') : __('Inherit from parent', 'superpowers');
        echo '<label class="d-md-none" for="' . $form_id . '-select">' . __('Assigned template', 'superpowers') . '</label>'
            . '<select class="form-select" name="notificationtemplates_id" id="' . $form_id . '-select" aria-label="'
            . $escape(__('Assigned template', 'superpowers') . ': ' . ($entity['completename'] ?: $name)) . '">';
        foreach ([0 => $empty] + $templates as $value => $label) {
            echo '<option value="' . $value . '"' . ($value === $assignment['direct'] ? ' selected' : '') . '>' . $escape($label) . '</option>';
        }
        echo '</select></div><div class="col-12 col-md-4"><span class="d-md-none text-secondary">'
            . __('Effective template', 'superpowers') . ': </span><span data-effective>' . $effective . '</span></div></div>';
        $footer('template', $matrix_entities_id, [$assignment['direct']]);
    }
    echo '</div>';
    if ($entities === []) {
        echo '<div class="sp-card">' . __('No accessible entities.', 'superpowers') . '</div>';
    }
    echo '</section>';
}
if ($fragment !== 'templates') {
    $profiles = PluginSuperpowersCreation::profiles();
    $policies = TicketmailerSettings::storedPolicies(array_keys($list['rows']), $profiles, $fragment === null);
    echo '<section data-mail-panel="creation" id="sp-creation"><h2 class="h3">'
        . __('Which form opens for new tickets?', 'superpowers') . '</h2><p>'
        . __('The global default applies to existing and new entities. Entity and profile overrides take precedence.', 'superpowers') . '</p>'
        . '<ul><li><strong>' . __('GLPI standard', 'superpowers') . ':</strong> '
        . __('Use the usual GLPI ticket form.', 'superpowers') . '</li><li><strong>'
        . __('Ticketmailer only', 'superpowers') . ':</strong> '
        . __('Write an email to create a ticket. This replaces the GLPI form and Kanban quick creation. Users need permission to create, read and update tickets.', 'superpowers')
        . '</li></ul><p class="text-secondary">'
        . __('With Ticketmailer only, you cannot create a ticket directly from an asset, followup or task. Create it separately instead.', 'superpowers') . '</p>';
    if ($fragment === null) {
        $default = $policies[PluginSuperpowersCreation::GLOBAL_DEFAULT] ?? 'standard';
        echo '<form data-autosave data-own-revision class="sp-card" method="post" action="' . $listUrl . '">'
            . Html::hidden('_glpi_csrf_token', ['value' => Session::getNewCSRFToken()])
            . Html::hidden('entities_id', ['value' => $entities_id])
            . '<label class="form-label d-block fw-bold"><i class="ti ti-world me-2" aria-hidden="true"></i>'
            . __('Global default', 'superpowers') . '<select class="form-select mt-2" name="creation_default">';
        foreach (['standard' => __('GLPI standard', 'superpowers'), 'exclusive' => __('Ticketmailer only', 'superpowers')] as $value => $label) {
            echo '<option value="' . $value . '"' . ($default === $value ? ' selected' : '') . '>' . $escape($label) . '</option>';
        }
        echo '</select></label>';
        $footer('creation_default', 0, [$default]);
    }
    $entityFilter('creation');
    echo '<div data-entity-rows>';
    foreach ($list['rows'] as $id => $entity) {
        echo '<form data-autosave data-own-revision class="sp-card" id="creation-' . $id . '" method="post" action="' . $listUrl . '">'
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
    echo '</div></section>';
}
if ($fragment === null) {
    echo '</div></div></div>';
    Html::footer();
}
