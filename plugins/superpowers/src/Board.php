<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Glpi\Plugin\Hooks;
use Session;
use Ticket;

final class Board
{
    /** Page registration and direct requests share the same profile boundary. */
    public static function canUseDetails(): bool
    {
        return Session::getLoginUserID() && Session::getCurrentInterface() === 'central'
            && WorkspaceSettings::enabled('details') && Ticket::canView();
    }

    /** Presentation context only. Never a substitute for ticket permissions. */
    public static function viewKey(): string
    {
        return hash('sha256', serialize([
            Session::getLoginUserID(), $_SESSION['glpiactiveprofile']['id'] ?? null,
            Session::getActiveEntity(), Session::getActiveEntities(),
            WorkspaceSettings::get('standards'), WorkspaceSettings::get('searches'),
        ]));
    }

    public static function register(): void
    {
        global $CFG_GLPI, $PLUGIN_HOOKS;

        if (!Session::getLoginUserID() || Session::getCurrentInterface() !== 'central' || !Ticket::canView()) {
            return;
        }

        $agent = WorkspaceSettings::allows('details');
        $path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
        $front = rtrim($CFG_GLPI['root_doc'], '/') . '/front/';
        if ($path === $front . 'knowbaseitem.form.php' && ($_GET['sp_edit'] ?? null) === '1'
            && WorkspaceSettings::enabled('details') && Modules::enabled('mailer')) {
            $PLUGIN_HOOKS[Hooks::ADD_JAVASCRIPT]['superpowers'][] = 'js/article-edit.js';
        }
        $list = $path === $front . 'ticket.php';
        $form = $path === $front . 'ticket.form.php';
        if (($list || ($form && WorkspaceSettings::enabled('details'))) && WorkspaceSettings::enabled('overview')) {
            $scripts = $list ? ['js/workspace-view.js', 'js/overview-sidebar.js'] : ['js/workspace-view.js'];
            foreach ($scripts as $script) {
                $PLUGIN_HOOKS[Hooks::ADD_JAVASCRIPT]['superpowers'][] = $script;
            }
        }
        if (($list || $form) && WorkspaceSettings::enabled('overview')) {
            $context = [
                'agent' => $agent,
                'user' => (int) Session::getLoginUserID(),
            ];
            if ($list) {
                $context += self::entities();
                if (Modules::active('performance')) {
                    $context['idleSeconds'] = (int) Performance::options()['idle'];
                    $context['coalesceSidebar'] = true;
                }
                if ($quick = QuickSettings::context()) {
                    $quick['transfer'] = self::canUseDetails() && in_array((string) ($_SESSION['glpiactiveprofile']['id'] ?? 0),
                        explode(',', WorkspaceSettings::get('transfer_profiles')), true);
                    $quick['note'] = Session::haveRight(\ITILFollowup::$rightname, \ITILFollowup::SEEPRIVATE);
                    $quick['spam'] = false;
                    if (in_array('spam', array_merge($quick['primary'], $quick['more']), true) && Spam\Mark::available()) {
                        $quick['spam'] = $CFG_GLPI['root_doc'] . '/plugins/superpowers/front/mark_spam.php';
                        $quick['spamLabel'] = __('Mark as spam', 'superpowers');
                        $quick['spamLimit'] = __('Select at most 50 tickets to mark as spam.', 'superpowers');
                    }
                    foreach (array_keys(Ticket::getAllStatusArray()) as $status) {
                        $quick['statusClasses'][$status] = Ticket::getStatusClass($status);
                    }
                    $quick['claim'] = Session::haveRight(Ticket::$rightname, Ticket::OWN)
                        || Session::haveRight(Ticket::$rightname, Ticket::STEAL);
                    $quick['remember'] = TicketDetails::features()['remember'] ?? true;
                    $context['quick'] = $quick;
                }
                $context['viewKey'] = self::viewKey();
                $context['shortcuts'] = StandardFilters::shortcuts($context['user']);
                if ($activity = TicketActivity::filters()) {
                    $context['activity'] = $activity;
                    $context['activityLabels'] = array_intersect_key(StandardFilters::editor()['labels'], $activity);
                }
                $context['privateScopes'] = self::privateScopes();
                $context['groups'] = WorkspaceSettings::storedSearches()['groups'] ?? [];
                $context += StandardFilters::catalog($context['groups']);
                foreach ($context['standards'] as $key => $preset) {
                    $context['standards'][$key]['query'] = http_build_query($preset['query']);
                }
                $context['dateFormat'] = (int) ($_SESSION['glpidate_format'] ?? 0);
                $context['showCounts'] = !empty($_SESSION['glpishow_count_on_tabs']);
                $context['manageGroups'] = Session::haveRight('config', UPDATE);
                $context['sidebar'] = [
                    'compact' => WorkspaceSettings::get('sidebar_compact') !== '0',
                    'tabs' => WorkspaceSettings::get('sidebar_tabs') === '1',
                    'counts' => WorkspaceSettings::get('sidebar_counts') !== '0',
                    'filter' => WorkspaceSettings::get('sidebar_filter') ?: 'auto',
                    'width' => WorkspaceSettings::get('sidebar_width') !== '0',
                    'visibility' => WorkspaceSettings::get('sidebar_visibility') !== '0',
                ];
            }
            $PLUGIN_HOOKS[Hooks::ADD_HEADER_TAG]['superpowers'][] = [
                'tag' => 'meta',
                'properties' => [
                    'name' => 'ticketworkspace-overview',
                    'data-list' => $list ? '1' : '0',
                    'content' => json_encode($context, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT),
                ],
            ];
            if ($list) {
                foreach (isset($context['quick']) ? ['tiles', 'quick-actions'] : ['tiles'] as $style) {
                    $PLUGIN_HOOKS[Hooks::ADD_CSS]['superpowers'][] = "css/$style.css";
                }
            }
            self::assets('overview', $list ? [
                ...(isset($context['quick']) ? ['entity-picker', 'native-actions', 'quick-write', 'quick-actions'] : []),
                'criteria', 'search', 'menus', 'entities', 'filters', 'groups', 'previews', 'toolbar', 'results',
            ] : []);
        }
        if ($form && self::canUseDetails() && self::positiveId($_GET['id'] ?? null)) {
            $ticket = new Ticket();
            if ($ticket->can((int) $_GET['id'], READ)) {
                $data = TicketDetails::context($ticket, $CFG_GLPI['root_doc']);
                $data['viewKey'] = WorkspaceSettings::enabled('overview') ? self::viewKey() : null;
                $data['dateProtected'] = Modules::active('rules') && TicketRules::dateProtected();
                $data['dateFormat'] = (int) ($_SESSION['glpidate_format'] ?? 0);
                $data['timeZone'] = date_default_timezone_get();
                $data['requestAuthor'] = TimelineAuthors::request($ticket);
                $PLUGIN_HOOKS[Hooks::ADD_HEADER_TAG]['superpowers'][] = [
                    'tag' => 'meta', 'properties' => ['name' => 'sp-ticket-details',
                        'content' => json_encode($data, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT)],
                ];
                if (!in_array('css/tiles.css', $PLUGIN_HOOKS[Hooks::ADD_CSS]['superpowers'] ?? [], true)) {
                    $PLUGIN_HOOKS[Hooks::ADD_CSS]['superpowers'][] = 'css/tiles.css';
                }
            }
            self::assets('details', ['criteria', 'entity-picker', 'fields', 'worklist', 'timeline', 'compose', 'editor']);
        }
    }

    /** @param list<string> $dependencies */
    private static function assets(string $module, array $dependencies): void
    {
        global $PLUGIN_HOOKS;

        $PLUGIN_HOOKS[Hooks::ADD_CSS]['superpowers'][] = "css/$module.css";
        foreach ($dependencies as $dependency) {
            $PLUGIN_HOOKS[Hooks::ADD_JAVASCRIPT]['superpowers'][] = "js/workspace/$dependency.js";
        }
        $PLUGIN_HOOKS[Hooks::ADD_JAVASCRIPT]['superpowers'][] = "js/$module.js";
    }

    private static function positiveId(mixed $value): int
    {
        if (!is_int($value) && !is_string($value)) {
            return 0;
        }
        return (int) filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    }

    private static function privateScopes(): array
    {
        $table = \SavedSearch::getTable();
        $scopes = [];
        foreach ($GLOBALS['DB']->request([
            'SELECT' => ['id', 'query'], 'FROM' => $table,
            'WHERE' => [
                'itemtype' => Ticket::class, 'is_private' => 1, 'users_id' => Session::getLoginUserID(),
            ] + getEntitiesRestrictCriteria($table, '', '', true),
        ]) as $row) {
            parse_str($row['query'], $query);
            $scope = $query['sp_scope'] ?? null;
            if (is_string($scope) && preg_match('/^(all|[0-9]+:[01])$/D', $scope)) {
                $scopes[(int) $row['id']] = $scope;
            }
        }
        return $scopes;
    }

    private static function entities(): array
    {
        $active = Session::getActiveEntities();
        // GLPI also lets users select the entire accessible tree via its root.
        $all = true;
        $multiple = count($active) > 1;
        if (empty($_SESSION['glpientity_fullstructure'])) {
            $grants = $_SESSION['glpiactiveprofile']['entities'] ?? [];
            $all = !empty($grants);
            foreach ($grants as $grant) {
                $id = (int) $grant['id'];
                // A recursive selection already includes every child of an active root.
                if (!isset($active[$id]) || (!empty($grant['is_recursive'])
                    && !Session::getIsActiveEntityRecursive()
                    && array_diff_key(getSonsOf('glpi_entities', $id), $active))
                ) {
                    $all = false;
                    $multiple = true;
                    break;
                }
            }
        }
        $name = $all ? __('All entities', 'superpowers')
            : getTreeLeafValueName('glpi_entities', Session::getActiveEntity());
        if (!$all && Session::getIsActiveEntityRecursive()) {
            $name .= ' + ' . __('Child entities', 'superpowers');
        }
        return [
            'multiple' => $multiple,
            'all' => $all,
            'activeEntity' => (int) Session::getActiveEntity(),
            'scope' => $all ? 'all' : Session::getActiveEntity() . ':' . (int) Session::getIsActiveEntityRecursive(),
            'entity' => $name,
            'entityTitle' => $_SESSION['glpiactive_entity_name'] ?? $name,
        ];
    }
}
