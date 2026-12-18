<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\Modules;
use GlpiPlugin\Superpowers\NotificationSettings;
use GlpiPlugin\Superpowers\WorkspaceSettings;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
Session::checkRight('config', UPDATE);
if (!Plugin::isPluginActive('superpowers')) {
    throw new Glpi\Exception\Http\AccessDeniedHttpException();
}
$url = $GLOBALS['CFG_GLPI']['root_doc'] . '/plugins/superpowers/front/config.php';
$saved = Modules::selected();
$posted = $_SERVER['REQUEST_METHOD'] === 'POST';
$errors = [];
if ($posted) {
    // GLPI checks the request origin. Only redirect after the entire transaction succeeds.
    try {
        Modules::save($_POST);
        Session::addMessageAfterRedirect(__('Settings saved.', 'superpowers'), false, INFO);
        Html::redirect($url);
        exit;
    } catch (DomainException $error) {
        $errors['notifications'] = __('Settings not saved. Resolve overlapping ticket email rules first.', 'superpowers');
    } catch (InvalidArgumentException $error) {
        [$field, $message] = match ($error->getMessage()) {
            'standards' => ['searches', __('Check standard filter names and day limits.', 'superpowers')],
            'searches' => ['searches', __('Check the JSON format, start view and search groups.', 'superpowers')],
            'group' => ['searches', __('Each group needs a name and at least one search.', 'superpowers')],
            'ids' => ['searches', __('Use positive search IDs, each in one group only.', 'superpowers')],
            'recipients' => ['notifications', __('Choose at least one recipient profile.', 'superpowers')],
            default => ['profiles', __('Check the search groups and agent profiles.', 'superpowers')],
        };
        $errors[$field] = $message;
    }
}
Html::header('GLPI Superpowers', $url, 'config', 'plugins');
$conflicts = NotificationSettings::mailConflicts();
$profiles = WorkspaceSettings::profiles();
$escape = static fn(string $text): string => htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$value = static fn(string $key): string => $posted
    ? (is_string($_POST[$key] ?? null) ? $_POST[$key] : '') : WorkspaceSettings::get($key);
$labels = [
    'appearance' => __('Appearance', 'superpowers'),
    'navigation' => __('Navigation', 'superpowers'),
    'workspace' => 'Ticket Workspace',
    'mailer' => 'Ticketmailer',
    'notifications' => __('Agent notifications', 'superpowers'),
    'knowledge' => __('Knowledge base', 'superpowers'),
];
$icons = [
    'appearance' => 'table', 'navigation' => 'compass', 'workspace' => 'layout-dashboard',
    'mailer' => 'mail', 'notifications' => 'bell', 'knowledge' => 'book',
];
$descriptions = [
    'appearance' => __('Show more rows in central search results.', 'superpowers'),
    'navigation' => __('Logo destination, agent shortcuts and start view.', 'superpowers'),
    'workspace' => __('Ticket overview for ticket readers, detail actions for agent profiles.', 'superpowers'),
    'mailer' => __('Send email directly from tickets and add private notes.', 'superpowers'),
    'notifications' => __('Notify selected profiles about ticket activity via the GLPI queue.', 'superpowers'),
    'knowledge' => __('Improve readability of articles and FAQs without changing access.', 'superpowers'),
];
$check = static function (string $name, string $label, bool $checked, string $value = '1', string $icon = '') use ($escape): void { ?>
    <label class="form-check form-switch mb-1">
        <input type="checkbox" role="switch" class="form-check-input" name="<?= $escape($name) ?>" value="<?= $escape($value) ?>" <?= $checked ? 'checked' : '' ?>>
        <span class="form-check-label"><?php if ($icon): ?><i class="ti ti-<?= $icon ?> me-1" aria-hidden="true"></i><?php endif; ?><?= $escape($label) ?></span>
    </label>
<?php };
$showError = static function (string $field) use ($errors, $escape): void {
    if (isset($errors[$field])) { ?>
        <p id="sp-error-<?= $field ?>" role="alert" tabindex="-1" autofocus class="alert alert-danger"><?= $escape($errors[$field]) ?></p>
    <?php }
};
$profileList = static function (string $key) use ($profiles, $check, $posted): void {
    $selected = $posted ? (array) ($_POST[$key] ?? []) : explode(',', $key === 'recipients'
        ? NotificationSettings::get('agent_profiles') : WorkspaceSettings::get($key)); ?>
    <div class="row row-cols-1 row-cols-sm-2 row-cols-lg-3 g-2">
        <?php foreach ($profiles as $id => $name) { ?>
            <div class="col"><?php $check($key . '[]', $name, in_array((string) $id, $selected, true), (string) $id); ?></div>
        <?php } ?>
    </div>
<?php };
$areas = [
    'tickets' => __('Working with tickets', 'superpowers'),
    'search' => __('Searching and organizing', 'superpowers'),
    'communication' => __('Communication', 'superpowers'),
    'display' => __('Display', 'superpowers'),
    'policies' => __('Permissions and policies', 'superpowers'),
];
$module = static function (string $key) use ($labels, $icons, $descriptions, $saved, $posted, $check, $escape): void {
    $label = $labels[$key];
    $selected = $posted ? ($_POST['modules'][$key] ?? '') === '1' : $saved[$key]; ?>
    <div id="sp-<?= $key ?>" class="mt-3">
        <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div class="fw-bold"><?php $check("modules[$key]", $label, $selected, '1', $icons[$key]); ?></div>
            <div role="status" aria-atomic="true" class="d-flex flex-wrap align-items-center gap-2">
                <span class="visually-hidden"><?= $escape($label) ?>: </span>
                <small data-scope="<?= $key ?>"></small>
                <span data-state></span>
            </div>
        </div>
        <p class="text-secondary mb-0"><?= $escape($descriptions[$key]) ?></p>
    </div>
<?php };
?>
<form method="post" action="<?= $escape($url) ?>" class="card mx-auto text-break" id="superpowers-settings">
    <div class="card-header flex-wrap gap-2">
        <h2 class="card-title">GLPI Superpowers</h2>
        <div class="d-flex gap-3 flex-wrap ms-auto">
            <a href="https://github.com/rgruenewald/glpi-superpowers" target="_blank" rel="noopener noreferrer"><i class="ti ti-brand-github me-1" aria-hidden="true"></i><?= $escape(__('Project page', 'superpowers')) ?></a>
            <a href="https://github.com/rgruenewald/glpi-superpowers/wiki" target="_blank" rel="noopener noreferrer"><i class="ti ti-book me-1" aria-hidden="true"></i><?= $escape(__('Documentation', 'superpowers')) ?></a>
        </div>
    </div>
    <?php if (Modules::conflict()): ?>
        <p class="alert alert-danger"><?= $escape(__('Deactivate the predecessor plugins before using Superpowers.', 'superpowers')) ?></p>
    <?php else: ?>
    <!-- Submit an explicit empty selection even when every module is off. -->
    <input type="hidden" name="modules[_present]" value="1">
    <nav class="card-body d-flex gap-2 flex-wrap">
        <?php foreach ($areas as $anchor => $title): ?>
            <a class="btn btn-outline-secondary text-wrap" href="#sp-<?= $anchor ?>"><?= $escape($title) ?></a>
        <?php endforeach; ?>
    </nav>
    <div class="list-group list-group-flush">
        <section class="list-group-item py-3" id="sp-tickets">
            <h2 class="h3"><?= $escape($areas['tickets']) ?></h2>
            <?php $module('workspace'); ?>
            <details class="mt-2" id="sp-workspace-options">
                <summary class="fw-semibold"><?= $escape(__('Settings', 'superpowers')) ?>: <?= $escape(__('Ticket views', 'superpowers')) ?></summary>
                <div class="mt-2">
                    <?php $check('overview', __('Ticket overview: search groups, filters and refresh', 'superpowers'), $value('overview') === '1');
                    $check('details', __('Ticket details: agent actions', 'superpowers'), $value('details') === '1'); ?>
                </div>
                <?php require __DIR__ . '/../inc/detailsettings.php'; ?>
                <a class="me-3" href="#sp-profiles"><?= $escape(__('Agent profiles', 'superpowers')) ?></a>
                <a href="#sp-search-settings"><?= $escape(__('Start view and search groups', 'superpowers')) ?></a>
            </details>
        </section>
        <section class="list-group-item py-3" id="sp-search">
            <h2 class="h3"><?= $escape($areas['search']) ?></h2>
            <?php $module('navigation'); ?>
            <details class="mt-2" id="sp-navigation-options">
                <summary class="fw-semibold"><?= $escape(__('Settings', 'superpowers')) ?>: <?= $escape(__('Logo and shortcuts', 'superpowers')) ?></summary>
                <label class="form-label mt-2" for="sp-logo"><?= $escape(__('Logo destination', 'superpowers')) ?></label>
                <select class="form-select mb-3" id="sp-logo" name="logo">
                    <option value="default"><?= $escape(__('GLPI standard', 'superpowers')) ?></option>
                    <option value="tickets" <?= $value('logo') === 'tickets' ? 'selected' : '' ?>><?= $escape(__('Ticket list', 'superpowers')) ?></option>
                </select>
                <div class="my-2">
                    <input type="hidden" name="compact_header" value="0">
                    <?php $check('compact_header', __('Compact header', 'superpowers'), $value('compact_header') !== '0'); ?>
                    <small class="text-secondary"><?= $escape(__('Use the same top bar across sections. Keep page actions in the workspace or in the original toolbar.', 'superpowers')) ?></small>
                </div>
                <?php $check('navigation', __('Agent shortcuts', 'superpowers'), $value('navigation') === '1');
                $check('landing', __('Open tickets at sign-in for agents', 'superpowers'), $value('landing') === '1'); ?>
                <a class="me-3" href="#sp-profiles"><?= $escape(__('Agent profiles', 'superpowers')) ?></a>
                <a href="#sp-search-settings"><?= $escape(__('Start view and search groups', 'superpowers')) ?></a>
            </details>
            <details class="mt-3" id="sp-sidebar-options">
                <summary class="fw-semibold"><?= $escape(__('Sidebar', 'superpowers')) ?> · Ticket Workspace</summary>
                <fieldset class="my-3" data-depends="overview">
                    <legend class="visually-hidden"><?= $escape(__('Sidebar', 'superpowers')) ?></legend>
                    <?php $check('sidebar_compact', __('Use simplified sidebar', 'superpowers'), $value('sidebar_compact') === '1');
                    $check('sidebar_tabs', __('Show tabs for tickets and other areas', 'superpowers'), $value('sidebar_tabs') === '1');
                    $check('sidebar_counts', __('Show result counts', 'superpowers'), $value('sidebar_counts') === '1');
                    $check('sidebar_width', __('Remember sidebar width', 'superpowers'), $value('sidebar_width') === '1');
                    $check('sidebar_visibility', __('Remember whether the sidebar is open', 'superpowers'), $value('sidebar_visibility') === '1'); ?>
                    <label for="sp-sidebar-filter" class="form-label mt-2"><?= $escape(__('Filter field in the sidebar', 'superpowers')) ?></label>
                    <select class="form-select" name="sidebar_filter" id="sp-sidebar-filter">
                        <option value="auto"><?= $escape(__('Automatic (8 or more filters)', 'superpowers')) ?></option>
                        <option value="always" <?= $value('sidebar_filter') === 'always' ? 'selected' : '' ?>><?= $escape(__('Always', 'superpowers')) ?></option>
                        <option value="never" <?= $value('sidebar_filter') === 'never' ? 'selected' : '' ?>><?= $escape(__('Never', 'superpowers')) ?></option>
                    </select>
                </fieldset>
            </details>
            <details class="mt-3" id="sp-search-settings" <?= isset($errors['searches']) ? 'open' : '' ?>>
                <summary class="fw-semibold"><?= $escape(__('Start view and search groups', 'superpowers')) ?></summary>
                <p class="form-hint"><?= $escape(__('Group names are visible to all central ticket readers. Only shared ticket searches are listed.', 'superpowers')) ?></p>
                <?php $showError('searches'); ?>
                <input type="hidden" name="standards" disabled value="<?= $escape($value('standards')) ?>"
                    data-standard-editor="<?= $escape(json_encode(\GlpiPlugin\Superpowers\StandardFilters::editor() + ['matches' => \GlpiPlugin\Superpowers\StandardFilters::matches(), 'deletable' => \GlpiPlugin\Superpowers\SharedSearchRemoval::choices()], JSON_THROW_ON_ERROR)) ?>">
                <div id="sp-group-editor" data-searches="<?= $escape(json_encode((object) WorkspaceSettings::sharedSearches(), JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE)) ?>"></div>
                <details open id="sp-advanced" class="mt-3">
                    <summary><?= $escape(__('Saved ticket searches (JSON)', 'superpowers')) ?></summary>
                    <textarea id="sp-searches" class="form-control font-monospace" rows="3" name="searches" maxlength="12000" aria-label="<?= $escape(__('Saved ticket searches (JSON)', 'superpowers')) ?>" <?= isset($errors['searches']) ? 'aria-invalid="true" aria-describedby="sp-error-searches"' : '' ?>><?= $escape($value('searches')) ?></textarea>
                    <p class="form-hint"><?= $escape(__('Use local search IDs, each in one group only. Example:', 'superpowers')) ?>
                        <code>{"landing":0,"groups":[{"label":"Support","ids":[101,102]}]}</code></p>
                </details>
            </details>
            <details class="mt-3" id="sp-shared-searches">
                <summary class="fw-semibold"><?= $escape(__('Manage shared GLPI searches', 'superpowers')) ?></summary>
                <p class="form-hint"><?= $escape(__('Deleting a search affects everyone. To hide it in the sidebar, use the switch in its search group.', 'superpowers')) ?></p>
                <div id="sp-search-management"></div>
            </details>
        </section>
        <section class="list-group-item py-3" id="sp-communication">
            <h2 class="h3"><?= $escape($areas['communication']) ?></h2>
            <?php $module('mailer'); ?>
            <?php if ($saved['mailer']): ?>
                <a class="btn btn-outline-secondary btn-sm mt-2" href="config.form.php"><?= $escape(__('Settings', 'superpowers')) ?>: <?= $escape(__('Outbound email', 'superpowers')) ?></a>
            <?php else: ?>
                <small class="form-hint"><?= $escape(__('Enable and save Ticketmailer to configure outbound email.', 'superpowers')) ?></small>
            <?php endif; ?>
            <?php $module('notifications'); ?>
            <?php if ($conflicts): ?>
                <p data-conflict class="alert alert-warning mt-2 mb-0"><?= $escape(__('Agent notifications blocked by GLPI email rules (IDs):', 'superpowers')) ?> <?= implode(', ', $conflicts) ?></p>
            <?php endif; ?>
            <details class="mt-2" id="sp-recipients" <?= isset($errors['notifications']) ? 'open' : '' ?>>
                <summary class="fw-semibold"><?= $escape(__('Settings', 'superpowers')) ?>: <?= $escape(__('Recipient profiles', 'superpowers')) ?></summary>
                <?php $showError('notifications'); $profileList('recipients'); ?>
            </details>
        </section>
        <section class="list-group-item py-3" id="sp-display">
            <h2 class="h3"><?= $escape($areas['display']) ?></h2>
            <?php $module('appearance'); $module('knowledge'); ?>
        </section>
        <section class="list-group-item py-3" id="sp-policies">
            <h2 class="h3"><?= $escape($areas['policies']) ?></h2>
            <details id="sp-profiles" <?= isset($errors['profiles']) ? 'open' : '' ?>>
                <summary class="fw-semibold"><?= $escape(__('Agent profiles for navigation and workspace', 'superpowers')) ?></summary>
                <?php $showError('profiles'); $profileList('agent_profiles'); ?>
            </details>
            <details class="mt-3" id="sp-transfer">
                <summary class="fw-semibold"><?= $escape(__('Ticket transfer', 'superpowers')) ?></summary>
                <fieldset class="my-3" data-depends="details">
                    <legend class="visually-hidden"><?= $escape(__('Ticket transfer', 'superpowers')) ?></legend>
                    <p><?= $escape(__('Selected agent profiles can transfer editable tickets to any entity, even without access to the destination. This does not grant read access.', 'superpowers')) ?></p>
                    <input type="hidden" name="transfer_present" value="1">
                    <?php $profileList('transfer_profiles'); ?>
                </fieldset>
            </details>
            <?php if ($saved['mailer']): ?>
                <a class="btn btn-outline-secondary btn-sm mt-3" href="config.form.php#sp-creation"><?= $escape(__('Ticket creation', 'superpowers')) ?></a>
            <?php endif; ?>
        </section>
    </div>
    <div class="card-footer sticky-bottom bg-body d-flex align-items-center gap-3 flex-wrap">
        <?= Html::hidden('_glpi_csrf_token', ['value' => Session::getNewCSRFToken()]) ?>
        <input type="hidden" name="complete" value="1">
        <button class="btn btn-primary" type="submit"><?= $escape(__('Save', 'superpowers')) ?></button>
        <span role="status" data-unsaved <?= $posted ? '' : 'hidden' ?>><?= $escape(__('Unsaved changes', 'superpowers')) ?></span>
    </div>
    <?php endif; ?>
</form>
<?php Html::footer();
