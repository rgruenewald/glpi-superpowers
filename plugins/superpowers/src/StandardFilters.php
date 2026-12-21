<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use InvalidArgumentException;
use SavedSearch;
use Search;
use Session;
use Ticket;

/** Portable GLPI searches. No installation-specific IDs or writes to saved searches. */
final class StandardFilters
{
    public const ACTIVITY = [
        'unread' => 87101, 'reply' => 87102, 'unanswered' => 87103,
        'awaiting' => 87104, 'customer' => 87105, 'due' => 87106,
        'scheduled' => 87107, 'pastdue' => 87108,
    ];

    private const GROUPS = [
        'mine' => ['My tickets', 'Meine Tickets'],
        'team' => ['All tickets', 'Alle Tickets'],
        'attention' => ['Needs attention', 'Handlungsbedarf'],
        'archive' => ['Archive', 'Archiv'],
    ];

    private const PRESETS = [
        'mine' => ['mine', true, 'Open', 'Offen'],
        'working' => ['mine', true, 'In progress', 'In Bearbeitung'],
        'waiting' => ['mine', true, 'Pending', 'Wartend'],
        'untouched' => ['mine', false, 'No followups or tasks', 'Ohne Antwort oder Aufgabe'],
        'new' => ['team', true, 'New', 'Neu'],
        'open' => ['team', true, 'Open', 'Offen'],
        'process' => ['team', true, 'In progress', 'In Bearbeitung'],
        'pending' => ['team', true, 'Pending', 'Wartend'],
        'all' => ['team', true, 'All', 'Alle'],
        'free' => ['team', false, 'Unassigned', 'Nicht zugeteilt'],
        'today' => ['team', false, 'Received today', 'Heute eingegangen'],
        'updated' => ['team', false, 'Updated today', 'Heute geändert'],
        'unread' => ['attention', true, 'Unread', 'Ungelesen'],
        'reply' => ['attention', true, 'Reply required', 'Antwort erforderlich'],
        'unanswered' => ['attention', false, 'No public reply yet', 'Noch keine öffentliche Antwort'],
        'awaiting' => ['attention', false, 'Waiting for a reply', 'Warte auf Rückmeldung'],
        'customer' => ['attention', false, 'Unread customer replies', 'Ungelesene Kundenantworten'],
        'due' => ['attention', false, 'Due today', 'Heute fällig'],
        'scheduled' => ['attention', false, 'My tasks due today', 'Meine Aufgaben heute'],
        'pastdue' => ['attention', false, 'My overdue tasks', 'Meine überfälligen Aufgaben'],
        'idle' => ['attention', true, 'Unchanged for %d days', 'Seit %d Tagen unverändert', 7],
        'aged' => ['attention', true, 'Open for %d days', 'Seit %d Tagen offen', 14],
        'high' => ['attention', false, 'High priority or higher', 'Hohe Priorität oder höher'],
        'late' => ['attention', false, 'Overdue', 'Überfällig'],
        'solved' => ['archive', true, 'Solved', 'Gelöst'],
        'closed' => ['archive', false, 'Closed', 'Geschlossen'],
    ];

    public static function settings(string $json): array
    {
        $defaults = [];
        foreach (self::PRESETS as $key => $preset) {
            $defaults[$key] = ['enabled' => $preset[1], 'group' => $preset[0], 'label' => '', 'days' => $preset[4] ?? 0];
        }
        if ($json === '') {
            return $defaults;
        }
        $rows = json_decode($json, true);
        if (is_array($rows)) {
            unset($rows['_groups'], $rows['_hidden']);
        }
        if (!is_array($rows) || array_diff_key($rows, $defaults)) {
            throw new InvalidArgumentException('standards');
        }
        foreach ($rows as $key => $row) {
            if (!is_array($row) || count($row) !== 4 || !is_bool($row['enabled'] ?? null)
                || !is_string($row['group'] ?? null) || !isset(self::GROUPS[$row['group']])
                || !is_string($row['label'] ?? null) || mb_strlen($row['label']) > 64
                || !is_int($row['days'] ?? null)
                || ($defaults[$key]['days'] ? ($row['days'] < 1 || $row['days'] > 3650) : $row['days'] !== 0)) {
                throw new InvalidArgumentException('standards');
            }
        }
        return $rows + $defaults;
    }

    public static function groups(string $json): array
    {
        $defaults = array_fill_keys(array_keys(self::GROUPS), ['enabled' => true, 'ids' => []]);
        $groups = json_decode($json, true)['_groups'] ?? $defaults;
        if (!is_array($groups) || array_diff_key($groups, $defaults) || array_diff_key($defaults, $groups)) {
            throw new InvalidArgumentException('standards');
        }
        $seen = [];
        foreach ($groups as $group) {
            if (!is_array($group) || count($group) !== 2 || !is_bool($group['enabled'] ?? null)
                || !is_array($group['ids'] ?? null) || !array_is_list($group['ids'])) {
                throw new InvalidArgumentException('standards');
            }
            foreach ($group['ids'] as $id) {
                if (!is_int($id) || $id < 1 || isset($seen[$id])) {
                    throw new InvalidArgumentException('ids');
                }
                $seen[$id] = true;
            }
        }
        // The editor fixes section order; only the entries within a section are sortable.
        return array_replace($defaults, $groups);
    }

    public static function hidden(string $raw): array
    {
        $ids = json_decode($raw, true)['_hidden'] ?? [];
        if (!is_array($ids) || !array_is_list($ids)) {
            throw new InvalidArgumentException('ids');
        }
        $seen = [];
        foreach ($ids as $id) {
            if (!is_int($id) || $id <= 0 || isset($seen[$id])) {
                throw new InvalidArgumentException('ids');
            }
            $seen[$id] = true;
        }
        return $ids;
    }

    public static function validate(mixed $raw, string $previous = ''): string
    {
        // Preserve JSON types here: associative decoding turns an empty object into an empty ID list.
        $rows = is_string($raw) && strlen($raw) <= 24000 ? json_decode($raw) : null;
        if (!is_object($rows) || array_diff_key(self::PRESETS, (array) $rows)
            || (property_exists($rows, '_groups') && !is_object($rows->_groups))) {
            throw new InvalidArgumentException('standards');
        }
        $settings = self::settings($raw);
        // Retain legacy customizations, but never accept changes to preset definitions.
        $original = self::settings($previous);
        foreach ($settings as $key => $row) {
            foreach (['label', 'days', 'group'] as $property) {
                if ($row[$property] !== $original[$key][$property]) {
                    throw new InvalidArgumentException('standards');
                }
            }
        }
        if (property_exists($rows, '_hidden')) {
            if (!is_array($rows->_hidden)) {
                throw new InvalidArgumentException('ids');
            }
            $settings['_hidden'] = self::hidden($raw);
        }
        if (isset($rows->_groups)) {
            foreach ($rows->_groups as $group) {
                if (!is_array($group->ids ?? null)) {
                    throw new InvalidArgumentException('ids');
                }
            }
            $settings['_groups'] = self::groups($raw);
        }
        return json_encode($settings, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    }

    public static function checkAssignments(string $old, string $next, array $custom, array $visible): void
    {
        $wasHidden = self::hidden($old);
        $hidden = self::hidden($next);
        $changes = array_merge(array_diff($wasHidden, $hidden), array_diff($hidden, $wasHidden));
        if (array_diff($changes, array_keys($visible))) {
            throw new InvalidArgumentException('hidden');
        }
        $previous = self::groups($old);
        $assigned = array_merge([], ...array_column($custom, 'ids'));
        foreach (self::groups($next) as $key => $group) {
            $ids = $group['ids'];
            if (array_intersect($assigned, $ids)) {
                throw new InvalidArgumentException('ids');
            }
            $before = $previous[$key]['ids'];
            $changed = array_merge(array_diff($ids, $before), array_diff($before, $ids));
            if (array_diff($changed, array_keys($visible))) {
                throw new InvalidArgumentException('hidden');
            }
        }
    }

    public static function editor(): array
    {
        $lang = str_starts_with($_SESSION['glpilanguage'] ?? '', 'de') ? 1 : 0;
        return [
            'groups' => array_map(static fn($group) => $group[$lang], self::GROUPS),
            'labels' => array_map(static fn($preset) => $preset[2 + $lang], self::PRESETS),
            'defaults' => self::settings(''),
        ];
    }

    /** Apply just the extra condition within an existing view, not the preset's open status. */
    public static function shortcuts(int $user): array
    {
        $shortcuts = [];
        foreach (['mine', 'new', 'free'] as $name) {
            $criteria = self::criteria($name, 0);
            $rule = end($criteria);
            $shortcuts[$name] = [$rule['field'], $rule['value'] === 'myself' ? (string) $user : $rule['value']];
        }
        return $shortcuts;
    }

    public static function worklistFlags(int $priority, array $assignees, int $user): array
    {
        return [
            'mine' => in_array($user, $assignees, true),
            // GLPI field 5 refers to people, not assigned groups or suppliers.
            'free' => $assignees === [],
            'high' => $priority >= self::HIGH_PRIORITY,
        ];
    }

    private const HIGH_PRIORITY = 4;

    public static function criteria(string $key, int $days): array
    {
        $status = match ($key) {
            'new' => '1', 'process', 'working' => 'process', 'pending', 'waiting' => '4',
            'solved' => '5', 'closed' => '6', 'all', 'today', 'updated' => 'all', default => 'notold',
        };
        $rule = static fn(string $field, string $value, string $searchtype = 'equals') =>
            ['link' => 'AND', 'field' => $field, 'searchtype' => $searchtype, 'value' => $value];
        if (isset(self::ACTIVITY[$key])) {
            return [$rule('12', 'all'), $rule((string) self::ACTIVITY[$key], '1')];
        }
        $rules = [$rule('12', $status)];
        if (self::PRESETS[$key][0] === 'mine') {
            $rules[] = $rule('5', 'myself');
        }
        return array_merge($rules, match ($key) {
            'untouched' => [$rule('27', '1', 'lessthan'), $rule('28', '1', 'lessthan')],
            'free' => [$rule('5', '0')],
            'idle', 'aged' => [$rule($key === 'idle' ? '19' : '15', "-{$days}DAY", 'lessthan')],
            'today', 'updated' => [$rule($key === 'today' ? '15' : '19', 'TODAY')],
            'high' => [$rule('3', '-' . self::HIGH_PRIORITY)], 'late' => [$rule('82', '1')], default => [],
        });
    }

    /** Match only simple, visible ticket searches, never private searches or mixed boolean logic. */
    public static function signature(array $query): ?string
    {
        if (empty($query['criteria']) || !is_array($query['criteria']) || !empty($query['metacriteria'])
            || !empty($query['is_deleted']) || !empty($query['as_map']) || !empty($query['browse'])
            || !empty($query['unpublished']) || !empty($query['entsearchtext'])) {
            return null;
        }
        $rules = [];
        foreach ($query['criteria'] as $rule) {
            if (!is_array($rule) || ($rule['link'] ?? 'AND') !== 'AND' || !is_scalar($rule['field'] ?? null)
                || !is_string($rule['searchtype'] ?? null) || !is_scalar($rule['value'] ?? null)
                || array_diff(array_keys($rule), ['link', 'field', 'value', 'searchtype'])) {
                return null;
            }
            $rules[] = [(string) $rule['field'], $rule['searchtype'], (string) $rule['value']];
        }
        if (in_array(['12', 'equals', 'notold'], $rules, true)) {
            $rules = array_filter($rules, static fn($rule) => $rule !== ['12', 'equals', 'notclosed']);
        }
        sort($rules);
        // URL decoding may yield invalid UTF-8. Only this search is ineligible for matching.
        $signature = json_encode($rules);
        return $signature === false ? null : $signature;
    }

    /** Only the sidebar selects a single representative per filter. */
    public static function matches(): array
    {
        return array_map(static fn(array $ids): int => $ids[0], self::matchingIds());
    }

    public static function protectedSearchIds(): array
    {
        return array_merge(...array_values(self::matchingIds()));
    }

    private static function matchingIds(): array
    {
        if (!Ticket::canView()) {
            return [];
        }
        $matches = [];
        if (Session::haveRight(SavedSearch::$rightname, READ)) {
            $table = SavedSearch::getTable();
            foreach ($GLOBALS['DB']->request([
                'SELECT' => ['id', 'query'], 'FROM' => $table,
                'WHERE' => ['itemtype' => Ticket::class, 'is_private' => 0] + getEntitiesRestrictCriteria($table, '', '', true),
                'ORDERBY' => ['id'],
            ]) as $search) {
                parse_str($search['query'], $query);
                $signature = self::signature($query);
                if ($signature !== null) {
                    $matches[$signature][] = (int) $search['id'];
                }
            }
        }
        $result = [];
        foreach (self::settings(WorkspaceSettings::get('standards')) as $key => $row) {
            $signature = self::signature(['criteria' => self::criteria($key, $row['days'])]);
            if (isset($matches[$signature])) {
                $result[$key] = $matches[$signature];
            }
        }
        return $result;
    }

    /** Ordered presentation only. GLPI still decides which native rows can be read. */
    public static function catalog(array $groups): array
    {
        $raw = WorkspaceSettings::get('standards');
        $standard = self::groups($raw);
        $names = self::editor()['groups'];
        $matches = self::matches();
        $standards = self::available($matches);
        $hiddenSearches = self::hidden($raw);
        $assigned = [];
        foreach (array_merge($groups, $standard) as $group) {
            $assigned += array_fill_keys($group['ids'], true);
        }
        // Explicit assignments take precedence, even in a disabled section.
        $presets = [];
        foreach ($standards as $key => $filter) {
            if ($filter['saved'] === null || !isset($assigned[$filter['saved']])) {
                $presets[$filter['group']][] = $key;
            }
        }
        $standardGroups = [];
        foreach ($standard as $key => $group) {
            if (!$group['enabled']) {
                array_push($hiddenSearches, ...$group['ids']);
                continue;
            }
            $label = $names[$key];
            $keys = $presets[$label] ?? [];
            if ($keys || $group['ids']) {
                $standardGroups[] = ['label'=>$label, 'presets'=>$keys, 'ids'=>$group['ids']];
            }
        }
        // A disabled preset must not reappear under Other searches.
        foreach (array_diff_key($matches, $standards) as $id) {
            if (!isset($assigned[$id])) {
                $hiddenSearches[] = $id;
            }
        }
        return compact('groups', 'standardGroups', 'standards', 'hiddenSearches');
    }

    public static function available(?array $matches = null): array
    {
        $raw = WorkspaceSettings::get('standards');
        $settings = self::settings($raw);
        $groups = self::groups($raw);
        $editor = self::editor();
        $options = Search::getCleanedOptions(Ticket::class);
        $matches ??= self::matches();
        $result = [];
        foreach ($settings as $key => $row) {
            if (!$row['enabled'] || !$groups[$row['group']]['enabled']) {
                continue;
            }
            $criteria = self::criteria($key, $row['days']);
            if (array_diff(array_column($criteria, 'field'), array_keys($options))) {
                continue;
            }
            $query = ['criteria' => $criteria, 'is_deleted' => 0, 'sort' => [19], 'order' => ['DESC']];
            $label = $editor['labels'][$key];
            $result[$key] = [
                'label' => trim($row['label']) ?: ($row['days'] ? sprintf($label, $row['days']) : $label),
                'group' => $editor['groups'][$row['group']],
                'saved' => $matches[$key] ?? null,
                'query' => $query,
            ];
        }
        // Moving a filter must not change the order of the four sections.
        $ordered = [];
        foreach ($editor['groups'] as $group) {
            $ordered += array_filter($result, static fn($row) => $row['group'] === $group);
        }
        return $ordered;
    }
}
