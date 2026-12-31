<?php
/**
 * setup.php — plugin registration and metadata for the
 * `superpowers` plugin. Sourced by GLPI when the plugin
 * is loaded. Lifecycle callbacks live in `hook.php`.
 */

use GlpiPlugin\Superpowers\Board;
use GlpiPlugin\Superpowers\Spam\Quarantine;
use GlpiPlugin\Superpowers\TicketRules;
use GlpiPlugin\Superpowers\Core\Integration\PageAssets;
use GlpiPlugin\Superpowers\Branding;
use GlpiPlugin\Superpowers\Core\Access\ProfileSelection;
use GlpiPlugin\Superpowers\KnowledgeSettings;
use GlpiPlugin\Superpowers\Modules;
use GlpiPlugin\Superpowers\Navigation;
use GlpiPlugin\Superpowers\Notifications;
use GlpiPlugin\Superpowers\NotificationSettings;

define('PLUGIN_SUPERPOWERS_VERSION', '4.1.0'); // x-release-please-version
define('PLUGIN_SUPERPOWERS_MIN_GLPI', '12.0.0');
define('PLUGIN_SUPERPOWERS_MAX_GLPI', '12.0.99');

/**
 * Plugin version. Required by GLPI's plugin loader.
 *
 * @return array<string, mixed>
 */
function plugin_version_superpowers(): array
{
    return [
        'version'         => PLUGIN_SUPERPOWERS_VERSION,
        'name'            => __('GLPI Superpowers', 'superpowers'),
        'author'          => 'Ronny Gruenewald',
        'homepage'        => 'https://github.com/rgruenewald/glpi-superpowers',
        'license'         => 'GPL-3.0-or-later',
        'minGlpiVersion'  => PLUGIN_SUPERPOWERS_MIN_GLPI,
        'requirements'    => [
            'php' => ['min' => '8.3.0'],
            'glpi' => [
                'min' => PLUGIN_SUPERPOWERS_MIN_GLPI,
                'max' => PLUGIN_SUPERPOWERS_MAX_GLPI,
            ],
        ],
    ];
}

/**
 * Runtime init. GLPI includes setup.php inside a closure,
 * so hooks MUST be registered here (global $PLUGIN_HOOKS),
 * not at file top-level.
 */
function plugin_init_superpowers(): void
{
    global $PLUGIN_HOOKS;

    GlpiPlugin\Superpowers\Language::register();
    $PLUGIN_HOOKS['csrf_compliant']['superpowers'] = true;
    $PLUGIN_HOOKS['secured_fields']['superpowers'] = [
        'glpi_plugin_superpowers_spam_state.signing_key',
        'glpi_plugin_superpowers_spam_messages.payload',
    ];
    $path = rawurldecode(explode('?', $_SERVER['REQUEST_URI'] ?? '', 2)[0]);
    $layoutEditor = PageAssets::administration($path);
    Modules::register(static fn(array $active, array $config) => plugin_superpowers_register_modules($active, $path, $config));
    // Retention is independent of the currently enabled modules and profiles.
    $PLUGIN_HOOKS['item_purge']['superpowers'] = [
        Ticket::class => 'plugin_superpowers_item_purge',
        User::class => 'plugin_superpowers_user_purge',
        ITILFollowup::class => [GlpiPlugin\Superpowers\TimelineAuthors::class, 'purge'],
        Entity::class => [GlpiPlugin\Superpowers\Preferences::class, 'purgeEntity'],
    ];
    PageAssets::finish($layoutEditor);
}

function plugin_superpowers_register_modules(array $active, string $path, ?array $config = null): void
{
    global $PLUGIN_HOOKS;

    $excludedProfile = !empty($active['mailer']) && !ProfileSelection::allows('mailer');
    if ($excludedProfile) {
        // Profile selection controls composition, not audit retention or template privacy.
        $active['mailer'] = false;
        $PLUGIN_HOOKS['post_init']['superpowers'] = 'plugin_superpowers_register_log_tab';
        $PLUGIN_HOOKS['item_get_datas']['superpowers'] = [
            NotificationTargetTicket::class => 'plugin_superpowers_filter_notification_template_data',
        ];
    }
    if (empty($active['mailer']) && ($excludedProfile || ($_POST['_superpowers_internal_note'] ?? null) === '1')) {
        // A form opened before shutdown still posts to GLPI's native controller.
        $PLUGIN_HOOKS['pre_item_add']['superpowers'][ITILFollowup::class] = 'plugin_superpowers_reject_stale_note';
    }
    // Each agent owns a separate GLPI menu cache, including fuzzy search.
    if (empty($active['mailer']) && (!empty($_SESSION['superpowers_creation_menu'])
        || isset($_SESSION['glpimenu']['helpdesk']['content']['pluginsuperpowersproactive']))) {
        unset($_SESSION['glpimenu'], $_SESSION['superpowers_creation_menu']);
    }
    if (empty($active['mailer']) && str_ends_with($path, '/superpowers/front/config.form.php') && Session::haveRight('config', UPDATE)) {
        plugin_superpowers_mail_settings_assets();
    }
    if (empty($active['mailer']) && isset($_SESSION['superpowers_timeline'])) {
        PluginSuperpowersConfig::restoreTimelineOrder();
    }
    if ((!empty($active['spam'])) !== (!empty($_SESSION['superpowers_spam_menu']))) {
        unset($_SESSION['glpimenu']);
        $_SESSION['superpowers_spam_menu'] = !empty($active['spam']);
    }
    // Keep existing Superpowers IMAP endpoints usable without filtering when switched off.
    if (!empty($active['spam'])) {
        $PLUGIN_HOOKS['mail_server_protocols']['superpowers'] = static fn(array $protocols): array => $protocols + [
            'spimap' => ['label' => 'Superpowers IMAP', 'protocol' => Laminas\Mail\Protocol\Imap::class,
                'storage' => [Quarantine::class, 'storage']],
        ];
    } else {
        $PLUGIN_HOOKS['mail_server_protocols']['superpowers'] = [GlpiPlugin\Superpowers\Spam\Receiver::class, 'unfiltered'];
    }
    if ($active === []) {
        return;
    }
    if ($active['mailer']) {
        plugin_superpowers_register_mailer();
    }
    if ($active['notifications'] && NotificationSettings::enabled('notifications')) {
        Notifications::register();
        if (str_ends_with($path, '/front/preference.php')) {
            $PLUGIN_HOOKS['add_css']['superpowers'][] = 'css/tiles.css';
            $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/autosave.js';
        }
        if ($active['mailer']) {
            // GLPI has one callback per plugin, hook and item type. Run mail
            // suppression before the queue module inspects a nested update.
            $PLUGIN_HOOKS['pre_item_update']['superpowers'][Ticket::class] = 'plugin_superpowers_before_update';
            $PLUGIN_HOOKS['item_add']['superpowers'][ITILFollowup::class] = 'plugin_superpowers_followup_added';
        }
    }
    if (!empty($active['performance'])) {
        GlpiPlugin\Superpowers\Performance::register($path);
    }
    if (!empty($active['rules'])) {
        // One slot per item and hook. Keep the mailer's validation first for
        // followups and let notifications see the effective ticket input.
        foreach (['pre_item_add' => 'beforeFollowup', 'post_prepareadd' => 'prepareFollowup'] as $hook => $method) {
            $previous = $PLUGIN_HOOKS[$hook]['superpowers'][ITILFollowup::class] ?? null;
            $PLUGIN_HOOKS[$hook]['superpowers'][ITILFollowup::class] = static function (ITILFollowup $item) use ($previous, $method): void {
                if ($previous !== null) {
                    $previous($item);
                }
                if (is_array($item->input) && Modules::active('rules')) {
                    TicketRules::$method($item);
                }
            };
        }
        foreach (['pre_item_update' => 'beforeUpdate', 'post_prepareupdate' => 'protectDate'] as $hook => $method) {
            $previous = $PLUGIN_HOOKS[$hook]['superpowers'][Ticket::class] ?? null;
            $PLUGIN_HOOKS[$hook]['superpowers'][Ticket::class] = static function (Ticket $item) use ($previous, $method): void {
                if (Modules::active('rules')) {
                    TicketRules::$method($item);
                }
                if ($previous !== null) {
                    $previous($item);
                }
            };
        }
        $PLUGIN_HOOKS['item_update']['superpowers'][Ticket::class] = [TicketRules::class, 'afterUpdate'];
    }
    if (!empty($active['spam'])) {
        if (isset($PLUGIN_HOOKS['timeline_actions']['superpowers'])) {
            $PLUGIN_HOOKS['timeline_actions']['superpowers'] = [GlpiPlugin\Superpowers\Spam\Mark::class, 'timeline'];
        }
        $menu = (array) ($PLUGIN_HOOKS['menu_toadd']['superpowers']['helpdesk'] ?? []);
        if (str_ends_with($path, '/superpowers/front/spam.php')) {
            $PLUGIN_HOOKS['add_css']['superpowers'][] = 'css/tiles.css';
            if (in_array($_GET['tab'] ?? '', ['setup', 'held'], true)) {
                $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/autosave.js';
            }
        }
        $menu[] = GlpiPlugin\Superpowers\Spam\Management::class;
        $PLUGIN_HOOKS['menu_toadd']['superpowers']['helpdesk'] = $menu;
        foreach ([Ticket::class, ITILFollowup::class] as $type) {
            $previous = $PLUGIN_HOOKS['post_prepareadd']['superpowers'][$type] ?? null;
            $PLUGIN_HOOKS['post_prepareadd']['superpowers'][$type] = static function ($item) use ($previous): void {
                if ($previous !== null) {
                    $previous($item);
                }
                Quarantine::claim($item);
            };
            $previous = $PLUGIN_HOOKS['item_add']['superpowers'][$type] ?? null;
            $PLUGIN_HOOKS['item_add']['superpowers'][$type] = static function ($item) use ($previous): void {
                Quarantine::imported($item);
                if ($previous !== null) {
                    $previous($item);
                }
            };
        }
    }
    if ($active['navigation']) {
        Branding::register($config);
        Navigation::register();
    }
    if ($active['workspace']) {
        if (GlpiPlugin\Superpowers\WorkspaceSettings::get('details') === '1') {
            GlpiPlugin\Superpowers\TimelineAuthors::register();
        }
        Board::register();
        if (!empty($active['performance']) && !isset($_GET['embed'])) {
            PageAssets::preloadWorkspace();
        }
    }
    if ($active['knowledge']) {
        KnowledgeSettings::register($path);
    }
}

// A note opened before a profile change must never become a public followup.
function plugin_superpowers_reject_stale_note(ITILFollowup $followup): void
{
    if (($followup->input['_superpowers_internal_note'] ?? null) === '1') {
        $followup->input = false;
    }
}

function plugin_superpowers_mail_settings_assets(): void
{
    global $PLUGIN_HOOKS;
    $PLUGIN_HOOKS['add_css']['superpowers'][] = 'css/tiles.css';
    $PLUGIN_HOOKS['add_css']['superpowers'][] = 'css/modules.css';
    $PLUGIN_HOOKS['add_javascript']['superpowers'] = ['public/js/settings.js', 'public/js/autosave.js'];
}

function plugin_superpowers_register_mailer(): void
{
    global $PLUGIN_HOOKS;
    $PLUGIN_HOOKS['redefine_menus']['superpowers'] = 'PluginSuperpowersCreation::menu';
    $PLUGIN_HOOKS['menu_toadd']['superpowers'] = ['helpdesk' => 'PluginSuperpowersProactive'];
    // GLPI loads timeline tabs asynchronously into the ticket page. Register
    // against the hosting page, not the presence of a form in the initial DOM.
    // During plugin init SCRIPT_NAME may still point to GLPI's front controller.
    $path = rawurldecode(explode('?', $_SERVER['REQUEST_URI'] ?? $_SERVER['SCRIPT_NAME'] ?? '', 2)[0]);
    $page = basename($path);
    if ($page !== 'ticket.form.php' && !str_ends_with(dirname($path), '/superpowers/front')) {
        $page = '';
    }
    if (in_array($page, ['ticket.form.php', 'log_entry.php'], true)
        && !in_array('css/tiles.css', $PLUGIN_HOOKS['add_css']['superpowers'] ?? [], true)) {
        $PLUGIN_HOOKS['add_css']['superpowers'][] = 'css/tiles.css';
    }
    if ($page === 'config.form.php') {
        plugin_superpowers_mail_settings_assets();
    } elseif (in_array($page, ['ticket.form.php', 'compose.php', 'new.php', 'send.php', 'log_entry.php'], true)) {
        $PLUGIN_HOOKS['add_css']['superpowers'][] = 'public/css/superpowers.css';
        if ($page !== 'log_entry.php') {
            $scripts = ['public/js/compose-attachments.js', 'public/js/compose-recipients.js', 'public/js/ticketmailer/knowledge.js', 'public/js/composer.js', 'public/js/compose-workspace.js'];
            if (in_array($page, ['new.php', 'send.php'], true)) {
                array_unshift($scripts, 'public/js/proactive-images.js');
            }
            if ($page === 'ticket.form.php') {
                $scripts[] = 'public/js/ticket-timeline.js';
                $scripts[] = 'public/js/compose-entry.js';
                $scripts[] = 'public/js/compose-dock.js';
            }
            $PLUGIN_HOOKS['add_javascript']['superpowers'] = $scripts;
        }
    }

    PluginSuperpowersConfig::applyTimelineOrderForCurrentTicket();

    $PLUGIN_HOOKS['timeline_answer_actions']['superpowers']
        = 'PluginSuperpowersTimelineAction::getAnswerActions';
    $PLUGIN_HOOKS['timeline_actions']['superpowers']
        = 'PluginSuperpowersTimelineAction::displayActions';
    $PLUGIN_HOOKS['pre_item_update']['superpowers'] = [
        Ticket::class => 'PluginSuperpowersTicketDetails::suppressAssignmentNotification',
    ];
    $PLUGIN_HOOKS['pre_item_add']['superpowers'] = [
        Ticket::class => 'PluginSuperpowersCreation::guard',
        ITILFollowup::class => 'plugin_superpowers_force_internal_note_private',
        ITILSolution::class => 'PluginSuperpowersTicketupdate::prepareLinkedSolution',
    ];
    // Business rules can change the target entity during prepareInputForAdd.
    $PLUGIN_HOOKS['post_prepareadd']['superpowers'] = [
        Ticket::class => 'PluginSuperpowersCreation::guard',
        ITILFollowup::class => 'plugin_superpowers_prepare_internal_note',
    ];
    $PLUGIN_HOOKS['item_add']['superpowers'] = [
        ITILFollowup::class => 'plugin_superpowers_set_internal_note_solved',
    ];
    $PLUGIN_HOOKS['item_get_datas']['superpowers'] = [
        NotificationTargetTicket::class => 'plugin_superpowers_filter_notification_template_data',
    ];
    $PLUGIN_HOOKS['post_init']['superpowers'] = 'plugin_superpowers_post_init';
}

/**
 * Plugin prerequisites. Required by GLPI's plugin loader.
 */
function plugin_superpowers_check_prerequisites(): bool
{
    if (version_compare(GLPI_VERSION, PLUGIN_SUPERPOWERS_MIN_GLPI, 'lt')
        || version_compare(GLPI_VERSION, PLUGIN_SUPERPOWERS_MAX_GLPI, 'gt')) {
        echo sprintf(
            __('This plugin requires GLPI %1$s through %2$s (you have %3$s).', 'superpowers'),
            PLUGIN_SUPERPOWERS_MIN_GLPI,
            PLUGIN_SUPERPOWERS_MAX_GLPI,
            GLPI_VERSION,
        );
        return false;
    }
    return true;
}

/**
 * Plugin config check. Required by GLPI's plugin loader.
 * Returns true unconditionally: this plugin reads SMTP
 * from GLPI's core config and ships no plugin-side form
 * (per spec § A8 / A9).
 */
function plugin_superpowers_check_config($verbose = false): bool
{
    return true;
}
