<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Config;
use GlpiPlugin\Superpowers\Core\Settings\SettingsSnapshot;
use GlpiPlugin\Superpowers\Core\Settings\SettingsSections;
use Glpi\Dashboard\Dashboard;
use Glpi\Dashboard\Grid;
use InvalidArgumentException;
use Session;
use GlpiPlugin\Superpowers\Core\Access\ProfileSelection;
use GlpiPlugin\Superpowers\Navigation\NavigationSettings;

final class WorkspaceSettings
{
    public const CONTEXT = 'plugin:superpowers';
    private const MODULES = ['navigation', 'overview', 'details'];
    private const SIDEBAR_DEFAULTS = [
        'sidebar_compact' => '1',
        'sidebar_tabs' => '0',
        'sidebar_counts' => '1',
        'sidebar_width' => '1',
        'sidebar_visibility' => '1',
        'sidebar_filter' => 'auto',
    ];
    public static function loadSnapshot(array $config): void
    {
        SettingsSnapshot::load($config);
    }

    public static function get(string $key): string
    {
        $value = SettingsSnapshot::values()[$key] ?? null;
        return is_string($value) ? $value : (self::SIDEBAR_DEFAULTS[$key] ?? ($key === 'searches' ? '{}' : ''));
    }

    // Before the merge, appearance alone must not activate saved but dormant navigation options.
    public static function effective(string $key): string
    {
        $flag = $key === 'navigation' ? 'layout_saved' : 'start_saved';
        return self::get($flag) === '1' || Modules::legacyNavigation() ? self::get($key) : '';
    }

    public static function enabled(string $module): bool
    {
        return in_array($module, self::MODULES, true) && ($module === 'navigation' ? self::effective($module) : self::get($module)) === '1'
            && self::allows($module)
            && Modules::enabled($module === 'navigation' ? 'navigation' : 'workspace');
    }

    public static function audience(string $feature): ?array
    {
        return ProfileSelection::audience($feature);
    }

    public static function allows(string $feature): bool
    {
        return ProfileSelection::allows($feature);
    }

    public static function profiles(string $feature = ''): array
    {
        return ProfileSelection::profiles($feature);
    }

    public static function issue(callable $missing, ?string $dashboard = null): ?string
    {
        $views = array_filter(['overview', 'details'], static fn($view) => self::get($view) === '1');
        if (!$views && !self::miniEnabled($dashboard)) {
            return 'views';
        }
        return array_filter($views, $missing) ? 'profiles' : null;
    }

    private static function saveSidebar(array &$values, array $input): void
    {
        $filter = $input['sidebar_filter'] ?? null;
        if ($filter !== null && !in_array($filter, ['auto', 'always', 'never'], true)) {
            throw new InvalidArgumentException();
        }
        foreach (array_keys(self::SIDEBAR_DEFAULTS) as $name) {
            // An older form or a disabled fieldset sends none of the options.
            if ($filter === null) {
                $values[$name] = self::get($name);
            } else {
                $values[$name] = $name === 'sidebar_filter' ? $filter : (($input[$name] ?? '') === '1' ? '1' : '0');
            }
        }
    }

    public static function headerMode(): string
    {
        return NavigationSettings::headerMode();
    }

    public static function shortcuts(): array
    {
        return NavigationSettings::shortcuts();
    }

    // Compatibility for full-form callers. Explicit feature audiences take precedence over agent_profiles.
    private static function saveLegacy(array &$values, array $input): void
    {
        $values['logo'] = ($input['logo'] ?? '') === 'tickets' ? 'tickets' : 'default';
        foreach (self::MODULES as $module) {
            $values[$module] = ($input[$module] ?? '') === '1' ? '1' : '0';
        }
        $values['compact_header'] = ($input['compact_header'] ?? self::get('compact_header')) === '0' ? '0' : '1';
        self::saveSidebar($values, $input);
        $values['landing'] = ($input['landing'] ?? '') === '1' ? '1' : '0';
        $profiles = $input['agent_profiles'] ?? [];
        if (!is_array($profiles)) {
            throw new InvalidArgumentException();
        }
        $allowed = self::profiles();
        foreach ($profiles as $id) {
            if (!is_string($id) || !isset($allowed[$id])) {
                throw new InvalidArgumentException();
            }
        }
        $values['agent_profiles'] = implode(',', array_unique($profiles));
        self::saveDetails($values, $input);
        $values['searches'] = self::searches($input['searches'] ?? '{}');
        self::saveStandards($values, $input);
    }

    // Compatibility for callers using the original full-form API.
    public static function save(string|array $section, array $input = [], ?callable $guard = null): ?string
    {
        return SettingsSections::save($section, $input, $guard);
    }

    public static function apply(string|array $section, array &$values, array $input): void
    {
        $checked = static fn(string $key): string => ($input[$key] ?? '') === '1' ? '1' : '0';
        if (is_array($section)) {
            self::saveLegacy($values, $section);
        } elseif ($section === 'overview') {
            $values['overview'] = $checked('overview');
            self::saveSidebar($values, $input);
            if ($values['overview'] === '1') {
                if (($input['quick_present'] ?? '') === '1') {
                    QuickSettings::apply($values, $input);
                }
                if (isset($input['searches'])) {
                    $values['searches'] = self::mergeGroups($input['searches']);
                }
                self::saveStandards($values, $input);
            }
        } elseif ($section === 'details') {
            $values['details'] = $checked('details');
            self::saveDetails($values, $input);
        } else {
            throw new InvalidArgumentException();
        }
    }

    public static function dashboards(): array
    {
        return array_filter(Dashboard::getAll(true, true, 'mini_core'),
            static fn($key): bool => Grid::canViewSpecificicDashboard($key), ARRAY_FILTER_USE_KEY);
    }

    public static function systemDefault(string $name): string
    {
        return Config::getConfigurationValues('core', [$name])[$name] ?? '';
    }

    public static function miniEnabled(?string $dashboard = null): bool
    {
        $dashboard ??= self::systemDefault('default_dashboard_mini_ticket');
        return $dashboard !== '' && $dashboard !== 'disabled';
    }

    public static function proposedDefault(string $name, array $input): ?string
    {
        if (!isset($input['original_default'])) {
            return null;
        }
        if (self::systemDefault($name) !== $input['original_default']) {
            throw new InvalidArgumentException('default');
        }
        $next = $input[$name] ?? $input['original_default'];
        if ($name === 'default_dashboard_mini_ticket') {
            // GLPI stores the dashboard key and the disabled state in the same field.
            $next = $input['original_default'];
            if (($input['show_mini'] ?? '') !== '1') {
                $next = 'disabled';
            } elseif (!self::miniEnabled($next)) {
                $next = 'mini_tickets';
            }
        }
        if ($next === $input['original_default']) {
            return null;
        }
        if (!is_string($next) || !Session::haveRight('config', UPDATE) || Session::getCurrentInterface() !== 'central') {
            throw new InvalidArgumentException('default');
        }
        if ($name === 'page_layout' ? !in_array($next, ['horizontal', 'vertical'], true)
            : ($next !== 'disabled' && !isset(self::dashboards()[$next]))) {
            throw new InvalidArgumentException('default');
        }
        return $next;
    }

    public static function saveDefault(string $name, string $next): void
    {
        Config::setConfigurationValues('core', [$name => $next]);
        if (self::systemDefault($name) !== $next) {
            throw new \RuntimeException('GLPI default not saved');
        }
    }

    private static function mergeGroups(mixed $raw): string
    {
        $old = self::storedSearches();
        $new = json_decode(self::searches($raw), true);
        if (isset($new['landing']) && $new['landing'] !== ($old['landing'] ?? 0)) {
            throw new InvalidArgumentException('searches');
        }
        // Keep legacy labels readable, but don't accept new multiline names via JSON.
        $previous = array_column($old['groups'] ?? [], 'label');
        foreach ($new['groups'] ?? [] as $group) {
            if (preg_match('/\R/u', $group['label']) && !in_array($group['label'], $previous, true)) {
                throw new InvalidArgumentException('group');
            }
        }
        $visible = self::sharedSearches();
        // A hidden search cannot be inserted, removed or reassigned through the advanced editor.
        $hidden = static function (array $groups) use ($visible): array {
            $result = [];
            foreach ($groups as $group) {
                foreach ($group['ids'] as $id) {
                    if (!isset($visible[$id])) {
                        $result[$id] = $group['label'];
                    }
                }
            }
            ksort($result);
            return $result;
        };
        if ($hidden($old['groups'] ?? []) !== $hidden($new['groups'] ?? [])) {
            throw new InvalidArgumentException('hidden');
        }
        $old['groups'] = $new['groups'] ?? [];
        return self::searches(json_encode($old, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE));
    }

    private static function saveStandards(array &$values, array $input): void
    {
        $old = self::get('standards');
        $values['standards'] = isset($input['standards']) ? StandardFilters::validate($input['standards'], $old) : $old;
        if ($values['standards'] !== '' || $old !== '') {
            $custom = json_decode($values['searches'] ?? '{}', true)['groups'] ?? [];
            StandardFilters::checkAssignments($old, $values['standards'], $custom, self::sharedSearches());
        }
    }

    private static function saveDetails(array &$values, array $input): void
    {
        foreach (Language::CATALOGS as $code => $_) {
            $name = 'guide_' . $code;
            if (!array_key_exists($name, $input)) {
                continue;
            }
            $url = $input[$name];
            if (!is_string($url) || strlen($url) > 1024 || ($url !== '' && (
                !filter_var($url, FILTER_VALIDATE_URL) || parse_url($url, PHP_URL_SCHEME) !== 'https'
                || parse_url($url, PHP_URL_USER) !== null || parse_url($url, PHP_URL_PASS) !== null
            ))) {
                throw new InvalidArgumentException('guide');
            }
            $values[$name] = $url;
        }
        if (($input['forwarded_present'] ?? '') === '1') {
            $values['forwarded_requester'] = ($input['forwarded_requester'] ?? '') === '1' ? '1' : '0';
        }
        $transfer = self::get('transfer_profiles');
        if (($input['transfer_present'] ?? '') === '1') {
            $allowed = self::profiles();
            $selection = $input['transfer_profiles'] ?? [];
            if (!is_array($selection)) {
                throw new InvalidArgumentException('profiles');
            }
            foreach ($selection as $id) {
                if (!is_string($id) || !isset($allowed[$id])) {
                    throw new InvalidArgumentException('profiles');
                }
            }
            $transfer = implode(',', array_unique($selection));
        }
        $values['transfer_profiles'] = $transfer;
        $values['detail_layout'] = isset($input['detail_layout'])
            ? TicketDetails::validateLayout($input['detail_layout']) : self::get('detail_layout');
        $values['detail_features'] = isset($input['detail_features'])
            ? TicketDetails::validateFeatures($input['detail_features']) : self::get('detail_features');
    }

    /** Shared searches only: private searches always stay in GLPI's personal group. */
    public static function sharedSearches(): array
    {
        global $DB;
        if (!\Ticket::canView() || !\Session::haveRight(\SavedSearch::$rightname, READ)) {
            return [];
        }
        $table = \SavedSearch::getTable();
        $names = [];
        foreach ($DB->request([
            'SELECT' => ['id', 'name'],
            'FROM' => $table,
            'WHERE' => ['itemtype' => \Ticket::class, 'is_private' => 0]
                + getEntitiesRestrictCriteria($table, '', '', true),
            'ORDERBY' => ['name', 'id'],
        ]) as $row) {
            $names[(int) $row['id']] = $row['name'];
        }
        return $names;
    }

    /** Read existing groups and landing tolerantly; validate submitted changes separately. */
    public static function storedSearches(): array
    {
        $config = json_decode(self::get('searches'), true);
        return is_array($config) ? $config : [];
    }

    public static function searches(mixed $raw): string
    {
        $config = is_string($raw) && strlen($raw) <= 12000 ? json_decode($raw, false, 6) : null;
        if (!is_object($config) || array_diff(array_keys((array) $config), ['landing', 'groups'])
            || (property_exists($config, 'landing') && (!is_int($config->landing) || $config->landing < 0))
            || (property_exists($config, 'groups') && !is_array($config->groups))) {
            throw new InvalidArgumentException('searches');
        }
        $seen = [];
        foreach ($config->groups ?? [] as $group) {
            if (!is_object($group) || count((array) $group) !== 2 || !is_string($group->label ?? null)
                || trim($group->label) === '' || !is_array($group->ids ?? null) || !$group->ids) {
                throw new InvalidArgumentException('group');
            }
            foreach ($group->ids as $id) {
                if (!is_int($id) || $id <= 0 || isset($seen[$id])) {
                    throw new InvalidArgumentException('ids');
                }
                $seen[$id] = true;
            }
        }
        return json_encode($config, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    }
}
