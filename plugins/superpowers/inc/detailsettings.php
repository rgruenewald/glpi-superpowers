<?php

use GlpiPlugin\Superpowers\TicketDetails;

if (!defined('GLPI_ROOT') || !isset($escape, $posted)) {
    exit;
}
$deDetails = str_starts_with($_SESSION['glpilanguage'] ?? '', 'de');
$labelsDetails = $deDetails ? [
    'Ticketdetails', 'Personen', 'Geräte und Elemente', 'Verknüpfungen', 'Service-Levels',
    'Status', 'Priorität', 'Kategorie', 'Typ', 'Einheit', 'Dringlichkeit', 'Auswirkung', 'Anfragequelle', 'Erstellungsdatum', 'Standort', 'Zeitaufwand', 'ID (extern)',
] : [
    'Ticket details', 'People', 'Devices and items', 'Links', 'Service levels',
    'Status', 'Priority', 'Category', 'Type', 'Entity', 'Urgency', 'Impact', 'Request source', 'Creation date', 'Location', 'Duration', 'External ID',
];
$labelsDetails = array_combine(array_keys(TicketDetails::LAYOUT['groups'] + TicketDetails::LAYOUT['fields']), $labelsDetails);
?>
<section class="my-3" id="sp-detail-settings"
         data-labels="<?= $escape(json_encode($labelsDetails, JSON_THROW_ON_ERROR)) ?>" data-lang="<?= $deDetails ? 'de' : 'en' ?>">
    <?php
    $features = TicketDetails::features();
    $layout = TicketDetails::layout();
    // Another section may have rejected the transaction. Redisplay valid edits.
    if ($posted && isset($_POST['detail_layout'])) {
        try {
            $features = json_decode(TicketDetails::validateFeatures($_POST['detail_features'] ?? []), true);
            $layout = json_decode(TicketDetails::validateLayout($_POST['detail_layout'] ?? null), true)
                + ['actions' => TicketDetails::ACTIONS];
        } catch (InvalidArgumentException) {
            // Never render unvalidated layout keys or modes.
        }
    }
    $featureGroups = [
        [__('Worklist', 'superpowers'), 'list-details', [
            'worklist' => [__('Offer the worklist', 'superpowers'), __('Switch between tickets on the current results page from the ticket header.', 'superpowers')],
            'recent' => [__('Recently opened', 'superpowers'), __('Show up to ten tickets from this session without duplicates.', 'superpowers')],
            'queue_search' => [__('Search box', 'superpowers'), __('Find tickets by number or subject in the worklist.', 'superpowers')],
            'queue_tools' => [__('Filters, grouping and sorting', 'superpowers'), __('Adjust the worklist without changing the ticket overview.', 'superpowers')],
            'group_name' => [__('Search group heading', 'superpowers'), __('Example: “All tickets · 19”. Without a group, show “Search results”.', 'superpowers')],
        ]],
        [__('Timeline', 'superpowers'), 'history', [
            'direct_actions' => [__('Show actions on entries', 'superpowers'), __('Show edit and conversion icons instead of using the … menu.', 'superpowers')],
            'compact_dates' => [__('Compact timestamps', 'superpowers'), __('Show creation and update icons with times instead of GLPI’s default dates.', 'superpowers')],
            'compact_mail' => [__('Compact delivery records', 'superpowers'), __('Hide empty copy fields. Keep recipients and subject visible.', 'superpowers')],
            'logs' => [__('Show changes on opening', 'superpowers'), __('Show status changes and other edits immediately. The timeline filter remains available.', 'superpowers')],
        ]],
        [__('Tasks', 'superpowers'), 'list-check', [
            'agenda' => [__('Show open tasks on the right', 'superpowers'), __('Show tasks, assignees and scheduled dates in a card without removing timeline entries.', 'superpowers')],
            'agenda_open' => [__('Expand tasks on opening', 'superpowers'), __('When off, initially show only the heading and count.', 'superpowers')],
            'short_plan' => [__('Show start time and duration', 'superpowers'), __('In both views: 14:00 +00:30 instead of 14:00 to 14:30.', 'superpowers')],
            'private_task' => [__('Default new tasks to private', 'superpowers'), __('When off, use the GLPI default. Existing tasks do not change.', 'superpowers')],
            'more_task' => [__('Expand more options', 'superpowers'), __('Show task date, category, status and group immediately.', 'superpowers')],
        ]],
        [__('Editing', 'superpowers'), 'edit', [
            'title' => [__('Edit title on click', 'superpowers'), __('Enter or leaving the field saves. Escape cancels the edit.', 'superpowers')],
            'active_outline' => [__('Highlight active editor', 'superpowers'), __('A blue outline marks the active editor, for example an internal note.', 'superpowers')],
            'knowledge' => [__('Ticketmailer article preview', 'superpowers'), __('Hover over an article to read its text before selecting it.', 'superpowers')],
            'remember' => [__('Remember layout in browser', 'superpowers'), __('Reuse sidebar visibility, width and editor height on the next ticket.', 'superpowers')],
        ]],
    ];
    ?>
    <div class="sp-feature-settings">
        <?php foreach ($featureGroups as [$title, $glyph, $options]): ?>
            <section class="sp-card">
                <h3><i class="ti ti-<?= $glyph ?> me-2" aria-hidden="true"></i><?= $escape($title) ?></h3>
                <?php foreach ($options as $key => [$label, $hint]): ?>
                    <label class="form-check form-switch">
                        <input type="hidden" name="detail_features[<?= $key ?>]" value="0">
                        <input type="checkbox" role="switch" class="form-check-input" name="detail_features[<?= $key ?>]"
                               value="1" data-option="<?= $key ?>" <?= $features[$key] ? 'checked' : '' ?>>
                        <?php require __DIR__ . '/detailpreview.php'; ?>
                        <span class="form-check-label"><?= $escape($label) ?></span>
                        <small class="text-secondary d-block"><?= $escape($hint) ?></small>
                    </label>
                <?php endforeach; ?>
            </section>
        <?php endforeach; ?>
    </div>
    <section class="sp-card">
        <h3><i class="ti ti-layout-sidebar-right me-2" aria-hidden="true"></i><?= $deDetails ? 'Rechte Seitenleiste' : 'Right sidebar' ?></h3>
        <p class="text-secondary"><?= $deDetails ? 'Ziehe Kacheln und Felder an ihre Position oder nutze die Pfeile. Der Zustand der Kacheln gilt beim Öffnen eines Tickets. Pflichtfelder und Fehler bleiben erreichbar.' : 'Drag cards and fields or use the arrows. Cards use this initial state when opening a ticket. Required fields and errors stay accessible.' ?></p>
        <input type="hidden" name="detail_layout" value="<?= $escape(json_encode($layout, JSON_THROW_ON_ERROR)) ?>">
        <div class="sp-layout-canvas"></div>
    </section>
    <section class="sp-card">
        <h3><i class="ti ti-layout-bottombar me-2" aria-hidden="true"></i><?= $deDetails ? 'Aktionsleiste' : 'Action bar' ?></h3>
        <p class="text-secondary"><?= $deDetails ? 'Die Auswahl gilt nur für verfügbare Aktionen. Berechtigungen und Versandregeln bleiben unverändert.' : 'Only available actions are shown. Permissions and delivery policies still apply.' ?></p>
        <div class="sp-action-settings"></div>
    </section>
</section>
