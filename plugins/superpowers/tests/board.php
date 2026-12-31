<?php

// Isolated registration/landing contract. Run directly, without GLPI.
declare(strict_types=1);

namespace Glpi\Plugin {
    final class Hooks
    {
        public const ADD_CSS = 'css';
        public const ADD_JAVASCRIPT = 'js';
        public const ADD_HEADER_TAG = 'header';
        public const POST_INIT = 'post';
    }
}

namespace GlpiPlugin\Superpowers {
    final class TicketGroups
    {
        public static array $calls = [];
        public static function countPreset(array $query): ?int
        {
            self::$calls[] = $query;
            return match ($query['criteria'][1]['field'] ?? null) {
                '87101' => 0, '87102' => null, default => 7,
            };
        }
    }

    final class TicketDetails { public static function context(\Ticket $ticket, string $root): array { return ['id'=>42]; } }
    final class TimelineAuthors { public static function request(\Ticket $ticket): array { return []; } }
    final class QuickSettings { public static function context(): array { return []; } }
    final class Modules
    {
        public static function enabled(string $key): bool { return false; }
        public static function active(string $key): bool { return false; }
    }

    final class WorkspaceSettings
    {
        public static array $config = [];
        public static array $modules = [];
        public static function storedSearches(): array
        {
            $config = json_decode(self::get('searches'), true);
            return is_array($config) ? $config : [];
        }
        public static function get(string $key): string { return self::$config[$key] ?? ''; }
        public static function allows(string $feature): bool
        {
            $selection = self::$config['profiles_' . $feature] ?? (in_array($feature, ['details', 'landing', 'navigation'], true)
                ? self::get('agent_profiles') : null);
            return $selection === null || in_array((string) $_SESSION['glpiactiveprofile']['id'], array_map('trim', explode(',', $selection)), true);
        }
        public static function effective(string $key): string { return self::get($key); }
        public static function enabled(string $module): bool { return in_array($module, self::$modules, true) && self::allows($module); }
    }
}

namespace {
    use GlpiPlugin\Superpowers\Board;
    use GlpiPlugin\Superpowers\TicketGroups;
    use GlpiPlugin\Superpowers\StandardFilters;
    use GlpiPlugin\Superpowers\Navigation;
    require __DIR__ . '/../src/Language.php';
    require __DIR__ . '/../src/Navigation.php';
    use GlpiPlugin\Superpowers\WorkspaceSettings;

    require __DIR__ . '/../src/Board.php';
    require __DIR__ . '/../src/TicketActivity.php';

    const GLPI_ROOT = __DIR__;
    const READ = 1;
    const UPDATE = 2;
    final class Session
    {
        public static function checkLoginUser(): void { check(self::getLoginUserID() > 0, 'logged in'); }
        public static function haveRight(string $key, int $right): bool
        {
            return ($key === 'followup' && $right === ITILFollowup::SEEPUBLIC && !empty($_SESSION['followup']))
                || ($key === 'config' && $right === UPDATE && !empty($_SESSION['admin']))
                || ($key === 'bookmark_public' && $right === READ);
        }
        public static function getLoginUserID(): int { return $_SESSION['user']; }
        public static function getCurrentInterface(): string { return $_SESSION['interface']; }
        public static function getActiveEntities(): array { return $_SESSION['active'] ?? [0, 1]; }
        public static function getActiveEntity(): int { return array_key_first(self::getActiveEntities()); }
        public static function getIsActiveEntityRecursive(): bool { return $_SESSION['recursive']; }
    }
    function getSonsOf(string $table, int $id): array { return $id === 0 ? [0, 1] : [$id => $id]; }
    function getTreeLeafValueName(string $table, int $id): string { return 'Site ' . $id; }
    final class ITILFollowup { public static string $rightname = 'followup'; public const SEEPRIVATE = 1, SEEPUBLIC = 2; }
    final class Ticket
    {
        public static bool $visible = true;
        public function can(int $id, int $right): bool { return $id === 42 && $right === READ; }
        public static function getDefaultSearchRequest(): array { return ['criteria'=>[['field'=>12,'value'=>'notold']], 'sort'=>19, 'order'=>'DESC']; }
        public static function canCreate(): bool { return true; }
        public static function canView(): bool { return self::$visible; }
    }
    require __DIR__ . '/../src/StandardFilters.php';
    final class Search
    {
        public static function manageParams(string $type, array $params, bool $store): array { return $params; }
        public static ?array $options = null;
        public static function getCleanedOptions(string $type): array { return self::$options ?? array_fill(1, 82, []); }
    }
    function getEntitiesRestrictCriteria(...$args): array { return []; }
    $GLOBALS['DB'] = new class {
        public int $sharedReads = 0;
        public function tableExists(string $table): bool { return $table === 'glpi_plugin_superpowers_readmarks'; }
        public function request(array $request): array
        {
            if ($request['WHERE'] === ['itemtype' => 'Ticket', 'is_private' => 0]) {
                ++$this->sharedReads;
                $open = http_build_query(['criteria' => StandardFilters::criteria('open', 0)]);
                // A URL-encoded non-UTF-8 value must not break matching for other shared searches.
                return [['id'=>66, 'query'=>str_replace('notold', '%FF', $open)],
                    ['id'=>67, 'query'=>$open], ['id'=>68, 'query'=>$open],
                    ['id'=>70, 'query'=>http_build_query(['criteria'=>StandardFilters::criteria('new', 0)])]];
            }
            check($request['WHERE'] === ['itemtype' => 'Ticket', 'is_private' => 1, 'users_id' => Session::getLoginUserID()], 'private only');
            return [['id' => 8, 'query' => 'sp_scope=1:0'], ['id' => 9, 'query' => 'sp_scope[]=all']];
        }
    };
    final class SavedSearch_User
    {
        public static int $favorite = 0;
        public static function getDefault(int $user, string $type): array|false
        {
            return $user === $_SESSION['user'] && $type === 'Ticket' && self::$favorite
                ? ['savedsearches_id' => self::$favorite] : false;
        }
    }
    final class SavedSearch
    {
        public static function getTable(): string { return 'glpi_savedsearches'; }
        public static string $rightname = 'bookmark_public';
        public array $fields;
        public static string $type = 'Ticket';
        public static array $privateIds = [];
        public static bool $visible = true;
        public function can(int $id, int $right): bool
        {
            $this->fields = ['itemtype' => self::$type, 'is_private' => (int) in_array($id, self::$privateIds, true)];
            return $right === READ && self::$visible && $id !== 99;
        }
    }
    function __(string $message, string $domain): string { return $message; }
    function check(bool $ok, string $label): void
    {
        if (!$ok) {
            throw new RuntimeException($label);
        }
    }
    function registerPage(string $page, array $query = []): array
    {
        global $PLUGIN_HOOKS;
        $PLUGIN_HOOKS = [];
        $_GET = $query;
        $_SERVER['REQUEST_URI'] = '/test/front/' . $page . '.php?' . http_build_query($query);
        if (in_array('navigation', WorkspaceSettings::$modules, true)) {
            Navigation::register();
        }
        Board::register();
        foreach (['css', 'js'] as $type) {
            foreach ($PLUGIN_HOOKS[$type]['superpowers'] ?? [] as $asset) {
                check(is_file(__DIR__ . '/../public/' . $asset), $asset);
            }
        }
        return $PLUGIN_HOOKS;
    }
    $CFG_GLPI = ['root_doc' => '/test/'];
    $_SERVER['REQUEST_METHOD'] = 'GET';
    $_SESSION = ['user' => 72, 'interface' => 'central', 'glpiactiveprofile' => ['id' => 83], 'glpientity_fullstructure' => true];
    $groups = [['label' => '<Group>', 'ids' => [67, 68]]];
    WorkspaceSettings::$config = ['logo' => 'tickets', 'landing' => '1', 'searches' => json_encode(['groups' => $groups, 'landing' => 67])];
    check(registerPage('ticket') === [], 'disabled');
    WorkspaceSettings::$modules = ['navigation', 'details'];
    check(registerPage('central')['js']['superpowers'] === ['js/logo.js'], 'no agent profiles');
    WorkspaceSettings::$config['agent_profiles'] = '183, 83';
    WorkspaceSettings::$config['profiles_navigation'] = '';
    check(isset(registerPage('central')['post']) && !isset(registerPage('central')['css']), 'landing independent of shortcuts');
    unset(WorkspaceSettings::$config['profiles_navigation']);
    check(in_array('js/header.js', registerPage('central')['js']['superpowers'], true), 'compact for allowed profiles');
    check(in_array('js/header.js', registerPage('knowbaseitem')['js']['superpowers'], true), 'header without ticket workspace');
    WorkspaceSettings::$config['compact_header'] = '0';
    $expanded = registerPage('central');
    check(in_array('js/navigation.js', $expanded['js']['superpowers'], true)
        && in_array('js/header.js', $expanded['js']['superpowers'], true)
        && in_array('expanded', array_column(array_column($expanded['header']['superpowers'], 'properties'), 'data-mode'), true),
        'expanded keeps the same top bar and requests breadcrumbs');
    check(!isset(registerPage('ticket.form', ['id' => 42])['post']), 'direct link');
    $land = registerPage('central', ['superpowers' => 'overview'])['post']['superpowers'];
    check(is_callable($land), 'post_init');
    check(\GlpiPlugin\Superpowers\Navigation::landingUrl() === null, 'overview opt out');
    $land = registerPage('central')['post']['superpowers'];
    check(\GlpiPlugin\Superpowers\Navigation::landingUrl() === '/test/front/savedsearch.php?action=load&id=67', 'saved landing');
    check(\GlpiPlugin\Superpowers\Navigation::landingUrl() === null, 'once per session');
    foreach ([42 => 42, 99 => 67] as $favorite => $expected) {
        unset($_SESSION['ticketworkspace_landed']);
        SavedSearch_User::$favorite = $favorite;
        check(GlpiPlugin\Superpowers\Navigation::landingUrl() === '/test/front/savedsearch.php?action=load&id=' . $expected, 'personal default before shared fallback');
    }
    SavedSearch_User::$favorite = 0;
    SavedSearch::$privateIds = [67];
    unset($_SESSION['ticketworkspace_landed']);
    check(Navigation::landingUrl() === '/test/front/ticket.php', 'a formerly shared search cannot serve as module default once private');
    SavedSearch_User::$favorite = 67;
    unset($_SESSION['ticketworkspace_landed']);
    check(Navigation::landingUrl() === '/test/front/savedsearch.php?action=load&id=67', 'the same private search remains a valid personal default');
    SavedSearch_User::$favorite = 0;
    SavedSearch::$privateIds = [];
    foreach ([[false, 'Ticket'], [true, 'User']] as [$allowed, $type]) {
        SavedSearch::$visible = $allowed;
        SavedSearch::$type = $type;
        unset($_SESSION['ticketworkspace_landed']);
        check(\GlpiPlugin\Superpowers\Navigation::landingUrl() === '/test/front/ticket.php', 'landing fallback');
    }
    unset($_SESSION['ticketworkspace_landed']);
    SavedSearch_User::$favorite = 99;
    parse_str(parse_url(GlpiPlugin\Superpowers\Navigation::landingUrl(), PHP_URL_QUERY), $params);
    check($params['criteria'][0]['value'] === 'notold' && $params['reset'] === 'reset' && $params['savedsearches_id'] === '0', 'discard inaccessible defaults');
    SavedSearch_User::$favorite = 0;
    $original = WorkspaceSettings::$config['searches'];
    WorkspaceSettings::$config['searches'] = json_encode(['groups'=>[['label'=>'Support','ids'=>[18,14]]]]);
    $standards = StandardFilters::settings('');
    foreach ($standards as $key => $row) {
        $standards[$key]['enabled'] = in_array($key, ['open', 'free'], true);
    }
    $standards['_groups'] = StandardFilters::groups('');
    $standards['_groups']['team']['ids'] = [12];
    $standards['_hidden'] = [13];
    WorkspaceSettings::$config['standards'] = json_encode($standards);
    $choices = Navigation::landingGroups([12=>'One', 13=>'Hidden', 14=>'Two', 18=>'First', 67=>'Old', 81=>'Other'], 'Others');
    check($choices === [
        ['label'=>'All tickets','options'=>[67=>'Open','preset:free'=>'Unassigned',12=>'One']],
        ['label'=>'Support','options'=>[18=>'First',14=>'Two']],
        ['label'=>'Others','options'=>[81=>'Other']],
    ], 'sidebar order, shared filters and presets');
    $fixture = json_decode(file_get_contents(__DIR__ . '/fixtures/filter-catalog.json'), true, flags: JSON_THROW_ON_ERROR);
    $expected = array_map(static fn($group) => [
        'label' => $group['label'], 'options' => array_column($group['entries'], 1, 0),
    ], $fixture['expected']);
    check(Navigation::landingGroups($fixture['shared'], 'Other searches') === $expected, 'catalog landing order');
    check(StandardFilters::protectedSearchIds() === [70,67,68], 'protect disabled and duplicate matches');
    WorkspaceSettings::$modules = ['overview'];
    $sidebar = json_decode(registerPage('ticket')['header']['superpowers'][0]['properties']['content'], true);
    foreach (['groups', 'standardGroups', 'hiddenSearches'] as $field) {
        check($sidebar[$field] === $fixture[$field], 'catalog sidebar: ' . $field);
    }
    Search::$options = [12 => null];
    check(array_keys(StandardFilters::available([])) === ['open'], 'field presence, not option value; all criteria required');
    Search::$options = null;
    $assigned = StandardFilters::catalog([['label'=>'Manual', 'ids'=>[67]]]);
    check($assigned['standardGroups'][0]['presets'] === ['free'], 'manual assignment replaces the preset link');
    $disabled = $standards;
    $disabled['_groups']['team']['enabled'] = false;
    WorkspaceSettings::$config['standards'] = json_encode($disabled);
    $disabledCatalog = StandardFilters::catalog([]);
    check(!$disabledCatalog['standardGroups'] && !array_diff([12,13,67,70], $disabledCatalog['hiddenSearches']),
        'disabled sections hide assigned searches and preset representatives');
    WorkspaceSettings::$config['standards'] = json_encode($standards);
    SavedSearch::$type = 'Ticket';
    $_SESSION['glpishow_count_on_tabs'] = true;
    foreach ([
        [['keys' => 'open,new'], ['open' => 7], 0],
        [['keys' => 'free'], ['free' => 7], 0],
        [[], ['free' => 7], 1],
        [['keys' => ['open']], ['free' => 7], 1],
    ] as [$input, $expected, $reads]) {
        $_GET = $input;
        $DB->sharedReads = 0;
        ob_start();
        require __DIR__ . '/../ajax/standard_counts.php';
        check(json_decode(ob_get_clean(), true, flags: JSON_THROW_ON_ERROR) === $expected, 'enabled counts and native fallback');
        check($DB->sharedReads === $reads, 'match shared searches only without explicit keys');
    }
    $_GET = [];
    $_SESSION['followup'] = true;
    $base = [['field'=>'12', 'value'=>'1'], ['link'=>'OR', 'field'=>'12', 'value'=>'2']];
    $view = ['criteria'=>[['link'=>'AND', 'criteria'=>$base]], 'is_deleted'=>'1', 'browse'=>'0'];
    foreach ([
        ['reply,unread,reply', true, ['unread','reply']],
        ['unread', true, ['unread']],
        ['reply,unknown', true, ['reply']],
        ['unknown,customer', true, []],
        ['', true, []],
        [null, true, ['unread','reply']],
        [['reply'], true, ['unread','reply']],
        ['unread,reply', false, ['reply']],
        ['unread', false, []],
    ] as [$selection, $details, $wanted]) {
        WorkspaceSettings::$modules = $details ? ['overview','details'] : ['overview'];
        $_GET = ['activity'=>'1'] + $view;
        if ($selection !== null) {
            $_GET['keys'] = $selection;
        }
        TicketGroups::$calls = [];
        ob_start();
        require __DIR__ . '/../ajax/standard_counts.php';
        $json = ob_get_clean();
        $queries = [];
        foreach ($wanted as $key) {
            $query = $view;
            $query['criteria'][] = StandardFilters::criteria($key, 0)[1];
            $queries[] = $query;
        }
        $actual = TicketGroups::$calls;
        check($actual === $queries, 'activity count calls: ' . json_encode($selection) . ' got ' . count($actual));
        check($json === (in_array('unread', $wanted, true) ? '{"unread":0}' : '{}'), 'zero vs unavailable');
    }
    $_GET = [];
    unset($_SESSION['followup'], $_SESSION['glpishow_count_on_tabs']);
    WorkspaceSettings::$config['landing_preset'] = 'free';
    $preset = '/test/front/ticket.php?reset=reset&' . http_build_query(StandardFilters::available()['free']['query']);
    foreach ([0 => $preset, 42 => '/test/front/savedsearch.php?action=load&id=42'] as $favorite => $expected) {
        unset($_SESSION['ticketworkspace_landed']);
        SavedSearch_User::$favorite = $favorite;
        $DB->sharedReads = 0;
        check(Navigation::landingUrl() === $expected, 'preset fallback after personal default');
        check($DB->sharedReads === 0, 'landing does not scan shared searches');
    }
    unset($_SESSION['ticketworkspace_landed']);
    SavedSearch_User::$favorite = 0;
    WorkspaceSettings::$config['landing_preset'] = 'new';
    check(Navigation::landingUrl() === '/test/front/ticket.php' && $DB->sharedReads === 0, 'disabled preset landing');
    unset(WorkspaceSettings::$config['landing_preset'], WorkspaceSettings::$config['standards']);
    WorkspaceSettings::$config['searches'] = $original;
    WorkspaceSettings::$modules = ['details'];
    check(Board::canUseDetails(), 'selected profile may open worklist');
    WorkspaceSettings::$config['profiles_details'] = '';
    check(!Board::canUseDetails() && registerPage('ticket.form', ['id' => 42]) === [], 'empty details audience overrides legacy grant');
    unset(WorkspaceSettings::$config['profiles_details']);
    $_SESSION['interface'] = 'helpdesk';
    check(!Board::canUseDetails(), 'central only');
    $_SESSION['interface'] = 'central';
    $before = Board::viewKey();
    check(registerPage('ticket.form') === [], 'new ticket unchanged');
    check(registerPage('ticket.form', ['id'=>99]) === [], 'no assets for an unreadable ticket');
    $assets = json_decode(file_get_contents(__DIR__ . '/fixtures/workspace-assets.json'), true, flags: JSON_THROW_ON_ERROR);
    check(registerPage('ticket.form', ['id' => 42])['js']['superpowers'] === $assets['details'], 'independent details');
    WorkspaceSettings::$config['agent_profiles'] = '183';
    check(registerPage('ticket.form', ['id' => 42]) === [], 'exact profile');
    check(!Board::canUseDetails(), 'unselected profile cannot open worklist directly');
    WorkspaceSettings::$config['profiles_details'] = '83';
    WorkspaceSettings::$config['profiles_overview'] = '';
    WorkspaceSettings::$modules = ['overview', 'details'];
    check(Board::canUseDetails() && registerPage('ticket') === [], 'details grant independent of overview and legacy audience');
    check(registerPage('ticket.form', ['id' => 42])['js']['superpowers'] === $assets['details'], 'no overview context for excluded profile');
    unset(WorkspaceSettings::$config['profiles_overview']);
    foreach ([[], ['id' => 42]] as $query) {
        $formHooks = registerPage('ticket.form', $query);
        check(in_array('js/workspace-view.js', $formHooks['js']['superpowers'], true)
            && !in_array('js/overview.js', $formHooks['js']['superpowers'], true), 'label without list bootstrap');
        $meta = $formHooks['header']['superpowers'][0]['properties'];
        check($meta['name'] === 'ticketworkspace-overview' && $meta['data-list'] === '0', 'form overview marker');
        $formContext = json_decode($meta['content'], true, flags: JSON_THROW_ON_ERROR);
        check($formContext['user'] === 72 && $formContext['agent'] === true && !array_key_exists('groups', $formContext), 'form overview without groups');
    }
    unset(WorkspaceSettings::$config['profiles_details']);
    WorkspaceSettings::$modules = ['overview'];
    $hooks = registerPage('ticket');
    check($hooks['js']['superpowers'] === ['js/workspace-view.js', 'js/overview-sidebar.js', ...$assets['overview']], 'independent overview');
    $context = json_decode($hooks['header']['superpowers'][0]['properties']['content'], true);
    check(!$context['agent'] && $context['groups'] === $groups && $context['multiple'], 'context');
    check(count($context['standards']) === 11 && str_contains($context['standards']['mine']['query'], 'myself'), 'default filters');
    check($context['entity'] === 'All entities' && $context['scope'] === 'all', 'explicit all');
    check($context['privateScopes'] === [8 => '1:0'], 'only valid private scopes');
    check(!$context['manageGroups'] && $context['sidebar']['compact'] && !$context['sidebar']['tabs'], 'compact reader view');
    // GLPI 12 QueryBuilder keeps request parameters in the ticket search session.
    $_SESSION['glpisearch']['Ticket'] = ['sp_group'=>'12', 'sort'=>[19,12,2], 'order'=>['DESC','ASC','DESC']];
    $direct = registerPage('ticket');
    check($_GET['sort'] === [12,19,2] && $_GET['order'] === ['ASC','DESC','DESC'], 'group before the first search');
    check(json_decode($direct['header']['superpowers'][0]['properties']['content'], true)['groupBy'] === '12', 'session group in context');
    registerPage('ticket', ['reset'=>'reset','criteria'=>[['field'=>12]]]);
    check($_GET['sort'] === [12,19] && $_GET['order'] === ['ASC','DESC'] && $_GET['sp_group'] === '12' && $_GET['criteria'] === [['field'=>12]], 'reset keeps criteria and group, not old sorts');
    registerPage('ticket', ['savedsearches_id'=>42, 'sp_group'=>'3', 'sort'=>[19], 'order'=>['ASC']]);
    check($_GET['sort'] === [3,19] && $_GET['order'] === ['DESC','ASC'], 'saved grouping precedes session');
    foreach ([['sort'=>[2], 'order'=>['DESC']], ['sp_group'=>'none','savedsearches_id'=>42],
        ['sp_group'=>['12']], ['sp_group'=>'99'], ['start'=>25], ['embed'=>1]] as $explicit) {
        registerPage('ticket', $explicit);
        check($_GET === $explicit, 'explicit sorting, pagination, invalid groups and embeds stay native');
    }
    unset($_SESSION['glpisearch']);
    $_SESSION['glpientity_fullstructure'] = false;
    $_SESSION['glpiactiveprofile']['entities'] = [['id' => 0, 'is_recursive' => true]];
    $entities = static fn() => json_decode(registerPage('ticket')['header']['superpowers'][0]['properties']['content'], true);
    $_SESSION['recursive'] = true;
    $_SESSION['admin'] = true;
    check($context['shortcuts']['free'] === ['5','0'] && $context['shortcuts']['mine'] === ['5','72'], 'quick criteria');
    check($context['viewKey'] === $before, 'same profile and scope');
    $_SESSION['glpiactiveprofile']['id']++;
    check(Board::viewKey() !== $before, 'profile switch invalidates context');
    $_SESSION['glpiactiveprofile']['id']--;
    check(!isset($context['compactHeader']), 'overview does not own the header');
    WorkspaceSettings::$config['sidebar_counts'] = '0';
    check($entities()['manageGroups'] && !$entities()['sidebar']['counts'], 'admin and count preference');
    check($entities()['entity'] === 'All entities', 'recursive root covers all');
    $_SESSION['glpiactiveprofile']['entities'][] = ['id' => 2];
    check($entities()['entity'] === 'Site 0 + Child entities', 'additional grant outside selection');
    $_SESSION['active'] = [0];
    $_SESSION['recursive'] = false;
    array_pop($_SESSION['glpiactiveprofile']['entities']);
    check($entities()['entity'] === 'Site 0' && $entities()['multiple'], 'unselected children');
    $_SESSION['active'] = [1 => 1];
    $_SESSION['glpiactiveprofile']['entities'] = [['id' => 1]];
    check(!$entities()['multiple'], 'single accessible entity');
    check(registerPage('central') === [], 'overview route');
    WorkspaceSettings::$modules = ['navigation', 'overview', 'details'];
    $_SESSION['interface'] = 'helpdesk';
    check(registerPage('ticket') === [], 'helpdesk');
    $_SESSION['interface'] = 'central';
    Ticket::$visible = false;
    check(registerPage('ticket') === [], 'ticket rights');
    Ticket::$visible = true;
    $_SESSION['user'] = 0;
    check(registerPage('ticket') === [], 'anonymous');
    echo "Board registration and landing OK\n";
}
