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
    final class Modules
    {
        public static function enabled(string $key): bool { return false; }
    }

    final class WorkspaceSettings
    {
        public static array $config = [];
        public static array $modules = [];
        public static function get(string $key): string { return self::$config[$key] ?? ''; }
        public static function enabled(string $module): bool { return in_array($module, self::$modules, true); }
    }
}

namespace {
    use GlpiPlugin\Superpowers\Board;
    use GlpiPlugin\Superpowers\Navigation;
    require __DIR__ . '/../src/Navigation.php';
    use GlpiPlugin\Superpowers\WorkspaceSettings;

    require __DIR__ . '/../src/Board.php';

    const READ = 1;
    const UPDATE = 2;
    final class Session
    {
        public static function haveRight(string $key, int $right): bool { return $key === 'config' && $right === UPDATE && !empty($_SESSION['admin']); }
        public static function getLoginUserID(): int { return $_SESSION['user']; }
        public static function getCurrentInterface(): string { return $_SESSION['interface']; }
        public static function getActiveEntities(): array { return $_SESSION['active'] ?? [0, 1]; }
        public static function getActiveEntity(): int { return array_key_first(self::getActiveEntities()); }
        public static function getIsActiveEntityRecursive(): bool { return $_SESSION['recursive']; }
    }
    function getSonsOf(string $table, int $id): array { return $id === 0 ? [0, 1] : [$id => $id]; }
    function getTreeLeafValueName(string $table, int $id): string { return 'Site ' . $id; }
    final class Ticket
    {
        public static bool $visible = true;
        public function can(int $id, int $right): bool { return false; }
        public static function canCreate(): bool { return true; }
        public static function canView(): bool { return self::$visible; }
    }
    require __DIR__ . '/../src/StandardFilters.php';
    final class Search
    {
        public static function getCleanedOptions(string $type): array { return array_fill(1, 82, []); }
    }
    function getEntitiesRestrictCriteria(...$args): array { return []; }
    $GLOBALS['DB'] = new class {
        public function request(array $request): array
        {
            check($request['WHERE'] === ['itemtype' => 'Ticket', 'is_private' => 1, 'users_id' => Session::getLoginUserID()], 'private only');
            return [['id' => 8, 'query' => 'sp_scope=1:0'], ['id' => 9, 'query' => 'sp_scope[]=all']];
        }
    };
    final class SavedSearch
    {
        public static function getTable(): string { return 'glpi_savedsearches'; }
        public static string $rightname = 'bookmark_public';
        public array $fields;
        public static string $type = 'Ticket';
        public static bool $visible = true;
        public function can(int $id, int $right): bool
        {
            $this->fields = ['itemtype' => self::$type];
            return $right === READ && self::$visible;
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
        if (WorkspaceSettings::enabled('navigation')) {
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
    check(registerPage('central')['js']['superpowers'] === ['js/header.js', 'js/logo.js'], 'no agent profiles');
    WorkspaceSettings::$config['agent_profiles'] = '183, 83';
    $kb = registerPage('knowbaseitem');
    check(in_array('js/header.js', $kb['js']['superpowers'], true), 'header without ticket workspace');
    WorkspaceSettings::$config['compact_header'] = '0';
    check(!in_array('js/header.js', registerPage('central')['js']['superpowers'], true), 'native header on request');
    unset(WorkspaceSettings::$config['compact_header']);
    check(!isset(registerPage('ticket.form', ['id' => 42])['post']), 'direct link');
    $land = registerPage('central', ['superpowers' => 'overview'])['post']['superpowers'];
    check(is_callable($land), 'post_init');
    check(\GlpiPlugin\Superpowers\Navigation::landingUrl() === null, 'overview opt out');
    $land = registerPage('central')['post']['superpowers'];
    check(\GlpiPlugin\Superpowers\Navigation::landingUrl() === '/test/front/savedsearch.php?action=load&id=67', 'saved landing');
    check(\GlpiPlugin\Superpowers\Navigation::landingUrl() === null, 'once per session');
    foreach ([[false, 'Ticket'], [true, 'User']] as [$allowed, $type]) {
        SavedSearch::$visible = $allowed;
        SavedSearch::$type = $type;
        unset($_SESSION['ticketworkspace_landed']);
        check(\GlpiPlugin\Superpowers\Navigation::landingUrl() === '/test/front/ticket.php', 'landing fallback');
    }
    WorkspaceSettings::$modules = ['details'];
    check(Board::canUseDetails(), 'selected profile may open worklist');
    $_SESSION['interface'] = 'helpdesk';
    check(!Board::canUseDetails(), 'central only');
    $_SESSION['interface'] = 'central';
    $before = Board::viewKey();
    check(registerPage('ticket.form') === [], 'new ticket unchanged');
    check(registerPage('ticket.form', ['id' => 42])['js']['superpowers'] === ['js/details.js'], 'independent details');
    WorkspaceSettings::$config['agent_profiles'] = '183';
    check(registerPage('ticket.form', ['id' => 42]) === [], 'exact profile');
    check(!Board::canUseDetails(), 'unselected profile cannot open worklist directly');
    WorkspaceSettings::$modules = ['overview'];
    $hooks = registerPage('ticket');
    check($hooks['js']['superpowers'] === ['js/workspace-view.js', 'js/overview.js'], 'independent overview');
    $context = json_decode($hooks['header']['superpowers'][0]['properties']['content'], true);
    check(!$context['agent'] && $context['groups'] === $groups && $context['multiple'], 'context');
    check(count($context['standards']) === 11 && str_contains($context['standards']['mine']['query'], 'myself'), 'default filters');
    check($context['entity'] === 'All entities' && $context['scope'] === 'all', 'explicit all');
    check($context['privateScopes'] === [8 => '1:0'], 'only valid private scopes');
    check(!$context['manageGroups'] && $context['sidebar']['compact'] && !$context['sidebar']['tabs'], 'compact reader view');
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
