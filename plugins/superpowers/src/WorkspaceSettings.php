<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Config;
use InvalidArgumentException;
use Profile;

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
    private static ?array $values = null;

    public static function get(string $key): string
    {
        if (self::$values === null) {
            $config = Config::getConfigurationValues(self::CONTEXT, ['workspace']);
            $values = json_decode($config['workspace'] ?? '{}', true);
            self::$values = is_array($values) ? $values : [];
        }
        return self::$values[$key] ?? self::SIDEBAR_DEFAULTS[$key] ?? ($key === 'searches' ? '{}' : '');
    }

    public static function enabled(string $module): bool
    {
        return in_array($module, self::MODULES, true) && self::get($module) === '1'
            && Modules::enabled($module === 'navigation' ? 'navigation' : 'workspace');
    }

    public static function profiles(): array
    {
        return array_column((new Profile())->find(['interface' => 'central'], 'name'), 'name', 'id');
    }

    public static function save(array $input): void
    {
        $values = ['logo' => ($input['logo'] ?? '') === 'tickets' ? 'tickets' : 'default'];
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
        $transfer = self::get('transfer_profiles');
        if (($input['transfer_present'] ?? '') === '1') {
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
        $values['searches'] = self::searches($input['searches'] ?? '{}');
        self::saveStandards($values, $input);
        $json = json_encode($values, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        Config::setConfigurationValues(self::CONTEXT, ['workspace' => $json]);
        self::$values = null;
        if (Config::getConfigurationValues(self::CONTEXT)['workspace'] !== $json) {
            throw new \RuntimeException('Ticket Workspace settings not saved');
        }
    }

    private static function saveStandards(array &$values, array $input): void
    {
        $old = self::get('standards');
        $values['standards'] = isset($input['standards']) ? StandardFilters::validate($input['standards'], $old) : $old;
        if ($values['standards'] !== '' || $old !== '') {
            $custom = json_decode($values['searches'], true)['groups'] ?? [];
            StandardFilters::checkAssignments($old, $values['standards'], $custom, self::sharedSearches());
        }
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

    private static function searches(mixed $raw): string
    {
        $config = is_string($raw) && strlen($raw) <= 12000 ? json_decode($raw, false, 6) : null;
        if (!is_object($config) || array_diff(array_keys((array) $config), ['landing', 'groups'])
            || !is_int($config->landing ?? 0) || ($config->landing ?? 0) < 0 || !is_array($config->groups ?? [])) {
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
