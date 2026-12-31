<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use DBConnection;
use Search;
use Session;
use Ticket;

final class TicketGroups
{
    public const FIELDS = [12, 80, 5, 4, 19, 15, 3, 7];

    /** Skip the page query only when GLPI itself uses its separate counts. */
    public static function countPreset(array $query): ?int
    {
        $query['sort'] = [];
        $data = Search::prepareDatasForSearch(Ticket::class, $query);
        Search::constructSQL($data);
        if ((!$data['search']['no_search'] && empty($data['sql']['has_sql_limit']))
            || $data['search']['export_all'] || empty($data['sql']['count'])) {
            Search::constructData($data, true);
            return isset($data['data']['totalcount']) ? (int) $data['data']['totalcount'] : null;
        }
        $db = DBConnection::getReadConnection();
        $total = 0;
        foreach ($data['sql']['count'] as $count) {
            $result = $db->doQuery($count);
            $total += (int) $db->result($result, 0, 0);
            $result->free();
        }
        return $total;
    }

    /** Read the native, permission-filtered result in its original order, without rendering ticket HTML. */
    public static function summary(int $field, array $request): array
    {
        $input = array_intersect_key($request, array_flip(['criteria', 'metacriteria', 'is_deleted', 'sort', 'order']));
        $params = Search::manageParams(Ticket::class, $input, false);
        $params['export_all'] = 1;
        $data = Search::prepareDatasForSearch(Ticket::class, $params, [$field]);
        $visible = array_fill_keys(array_map('intval', explode(',', (string) ($request['visible'] ?? ''))), true);
        // For numeric keys and date periods each key occupies one contiguous run. Secondary
        // ordering cannot affect its start. Leave complex filters and other sorts to GLPI.
        $aggregate = in_array($field, [3, 12, 15, 19], true) && (int) ($data['search']['sort'][0] ?? 0) === $field
            && !array_diff($data['search']['sort'], [1, 2, 3, 12, 15, 19])
            && count($visible) <= 1000 && empty($data['search']['metacriteria']) && empty($data['search']['all_search']);
        foreach ($data['search']['criteria'] as $rule) {
            if (isset($rule['criteria']) || !empty($rule['meta'])
                || !in_array((string) ($rule['field'] ?? ''), ['2', '3', '12', '15', '19'], true)) {
                $aggregate = false;
            }
        }
        if ($aggregate) {
            // Keep tocompute (joins) and the native ACL/WHERE. Omit display columns with duplicate aliases.
            $data['toview'] = [$field];
            $data['search']['sort'] = [];
            $data['search']['disable_order_by_fallback'] = true;
        }
        Search::constructSQL($data);
        $query = $data['sql']['search'];
        $sql = $query->getQuery();
        $bindings = $query->getParams();
        $today = date('Y-m-d');
        $yesterday = date('Y-m-d', strtotime('yesterday'));
        $monday = date('Y-m-d', strtotime('monday this week'));
        if ($aggregate) {
            $direction = ($data['search']['order'][0] ?? null) === 'ASC' ? 'ASC' : 'DESC';
            $column = 'ITEM_Ticket_' . $field;
            $slots = implode(',', array_fill(0, count($visible), '?'));
            $keyColumn = $column;
            if ($field === 15 || $field === 19) {
                // Match PHP's local boundaries, including Sunday on a Monday.
                // A fixed-width period key avoids returning every timestamp to PHP.
                $keyColumn = 'period_key';
                $sql = "SELECT id, CASE WHEN DATE($column) > ? THEN 4 WHEN DATE($column) = ? THEN 3
                        WHEN DATE($column) = ? THEN 2 WHEN DATE($column) >= ? THEN 1 ELSE 0 END AS period_key
                        FROM ($sql) AS dated";
                $bindings = [$today, $today, $yesterday, $monday, ...$bindings];
            }
            $sql = "SELECT $keyColumn, CASE WHEN id IN ($slots) THEN id END AS member_id, COUNT(*) AS quantity
                    FROM ($sql) AS tickets GROUP BY $keyColumn, member_id ORDER BY $keyColumn $direction";
            $bindings = array_merge(array_keys($visible), $bindings);
        }
        $db = DBConnection::getReadConnection();
        $stmt = $db->prepare($sql);
        $db->executeStatement($stmt, $bindings);
        $result = $db->getStatementResult($stmt);
        $groups = [];
        $membership = [];
        $offset = 0;
        $users = [];
        $peopleOnly = ($field === 4 || $field === 5) && ($request['summary_view'] ?? null) === 'people'
            && ($request['visible'] ?? '') === '';
        $unassigned = null;
        while ($row = $db->fetchAssoc($result)) {
            $raw = (string) ($row['ITEM_Ticket_' . $field] ?? '');
            $key = $raw;
            if (isset($row['period_key'])) {
                $key = ['older', 'week', 'yesterday', 'today', 'future'][(int) $row['period_key']];
            } elseif ($field === 15 || $field === 19) {
                $day = substr($raw, 0, 10);
                $key = match (true) {
                    $day > $today => 'future',
                    $day === $today => 'today',
                    $day === $yesterday => 'yesterday',
                    $day >= $monday => 'week',
                    default => 'older',
                };
            } elseif ($field === 4 || $field === 5) {
                $ids = array_filter(array_map('intval', explode(Search::LONGSEP, $raw)));
                // Keep the user lookup in the same order for both response views.
                sort($ids, SORT_NUMERIC);
                foreach ($ids as $id) {
                    $users[$id] = ($users[$id] ?? 0) + 1;
                }
                if ($peopleOnly) {
                    if (!$ids) {
                        $unassigned ??= ['key' => '', 'start' => $offset, 'count' => 0];
                        $unassigned['count']++;
                    }
                    $offset++;
                    continue;
                }
                $key = implode(',', $ids);
            }
            $groups[$key] ??= ['key' => $key, 'start' => $offset, 'count' => 0];
            $id = $aggregate ? $row['member_id'] : $row['id'];
            if (isset($visible[$id])) {
                $membership[$id] = $key;
            }
            $quantity = $aggregate ? (int) $row['quantity'] : 1;
            $groups[$key]['count'] += $quantity;
            $offset += $quantity;
        }
        $result->free();
        $stmt->close();
        $names = [];
        $people = null;
        if ($users) {
            foreach ($db->request([
                'SELECT' => ['id', 'name', 'realname', 'firstname'], 'FROM' => 'glpi_users',
                'WHERE' => ['id' => array_keys($users)],
            ]) as $user) {
                $names[$user['id']] = formatUserName((int) $user['id'], $user['name'], $user['realname'], $user['firstname']);
            }
        }
        if ($field === 4 || $field === 5) {
            $people = [];
            $unassigned ??= $groups[''] ?? null;
            if ($unassigned !== null) {
                $people[] = $unassigned + ['label' => ''];
            }
            foreach ($names as $id => $name) {
                $people[] = ['key' => (string) $id, 'label' => $name, 'count' => $users[$id]];
            }
        }
        if ($peopleOnly) {
            return ['people' => $people];
        }
        $entities = [];
        $includeEntityValues = $field === 80 && ($request['summary_view'] ?? null) !== 'groups';
        if ($includeEntityValues && Session::getActiveEntities()) {
            foreach ($db->request(['SELECT' => ['id', 'completename'], 'FROM' => 'glpi_entities',
                'WHERE' => ['id' => array_values(Session::getActiveEntities())]]) as $entity) {
                $entities[$entity['completename']] = $entity['id'];
            }
        }
        foreach ($groups as &$group) {
            $key = $group['key'];
            $group['label'] = match ($field) {
                12 => Ticket::getStatus((int) $key),
                3 => Ticket::getPriorityName((int) $key),
                4, 5 => implode(', ', array_map(static fn(string $id): string => $names[$id] ?? '', explode(',', $key))),
                default => $key,
            };
            if ($includeEntityValues) {
                $group['value'] = $entities[$key] ?? null;
            }
        }
        unset($group);
        return ['total' => $offset, 'groups' => array_values($groups), 'membership' => $membership, 'people' => $people];
    }
}
