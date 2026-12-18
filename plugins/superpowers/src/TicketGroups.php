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

    /** Read the native, permission-filtered result in its original order, without rendering ticket HTML. */
    public static function summary(int $field, array $request): array
    {
        $input = array_intersect_key($request, array_flip(['criteria', 'metacriteria', 'is_deleted', 'sort', 'order']));
        $params = Search::manageParams(Ticket::class, $input, false);
        $params['export_all'] = 1;
        $data = Search::prepareDatasForSearch(Ticket::class, $params, [$field]);
        Search::constructSQL($data);
        $query = $data['sql']['search'];
        $db = DBConnection::getReadConnection();
        $stmt = $db->prepare($query->getQuery());
        $db->executeStatement($stmt, $query->getParams());
        $result = $db->getStatementResult($stmt);
        $groups = [];
        $visible = array_fill_keys(array_map('intval', explode(',', (string) ($request['visible'] ?? ''))), true);
        $membership = [];
        $offset = 0;
        $users = [];
        $today = date('Y-m-d');
        $yesterday = date('Y-m-d', strtotime('yesterday'));
        $monday = date('Y-m-d', strtotime('monday this week'));
        while ($row = $db->fetchAssoc($result)) {
            $raw = (string) ($row['ITEM_Ticket_' . $field] ?? '');
            $key = $raw;
            if ($field === 15 || $field === 19) {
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
                sort($ids, SORT_NUMERIC);
                $key = implode(',', $ids);
                foreach ($ids as $id) {
                    $users[$id] = ($users[$id] ?? 0) + 1;
                }
            }
            $groups[$key] ??= ['key' => $key, 'start' => $offset, 'count' => 0];
            if (isset($visible[$row['id']])) {
                $membership[$row['id']] = $key;
            }
            ++$groups[$key]['count'];
            ++$offset;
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
            if (isset($groups[''])) {
                $people[] = $groups[''] + ['label' => ''];
            }
            foreach ($names as $id => $name) {
                $people[] = ['key' => (string) $id, 'label' => $name, 'count' => $users[$id]];
            }
        }
        $entities = [];
        if ($field === 80 && Session::getActiveEntities()) {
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
            if ($field === 80) {
                $group['value'] = $entities[$key] ?? null;
            }
        }
        unset($group);
        return ['total' => $offset, 'groups' => array_values($groups), 'membership' => $membership, 'people' => $people];
    }
}
