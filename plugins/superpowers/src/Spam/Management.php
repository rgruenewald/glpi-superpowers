<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Spam;

use Config;
use DomainException;
use GlpiPlugin\Superpowers\Modules;
use PluginSuperpowersConfig;
use Session;
use Ticket;
use Toolbox;

final class Management
{
    public static function getMenuContent(): array
    {
        try {
            Access::agent();
        } catch (DomainException) {
            return [];
        }
        return ['title' => __('Spam protection', 'superpowers'), 'icon' => 'ti ti-shield-check',
            'page' => PluginSuperpowersConfig::getWebDir(false) . '/front/spam.php'];
    }

    public static function tabs(): array
    {
        Access::agent();
        $tabs = ['block' => __('Blocked senders', 'superpowers'), 'trash' => __('Removed blocks', 'superpowers'),
            'history' => __('Block history', 'superpowers')];
        if (Session::haveRight('ticket', Ticket::READALL)) {
            $tabs['held'] = __('Quarantine', 'superpowers');
        }
        if (Access::administrator()) {
            $tabs += ['protect' => __('Protected senders', 'superpowers'), 'audit' => __('Audit log', 'superpowers'),
                'setup' => __('Exceptions', 'superpowers')];
        }
        return $tabs;
    }

    public static function submit(array $input): ?string
    {
        Access::agent();
        $action = $input['operation'] ?? '';
        $id = filter_var($input['id'] ?? null, FILTER_VALIDATE_INT);
        if (($input['confirmed'] ?? null) !== '1') {
            throw new DomainException('confirm');
        }
        if ($action === 'block' || $action === 'protect') {
            if (!is_string($input['target'] ?? null) || !is_string($input['reason'] ?? null)) {
                throw new DomainException('invalid');
            }
            Entries::add($action, $input['target'], $input['reason']);
        } elseif ($action === 'retention' && Access::administrator() && isset(self::tabs()['held'])) {
            return Ledger::write(static function (Ledger $journal) use ($input): string {
                $old = Receiver::settings();
                $days = filter_var($input['days'] ?? null, FILTER_VALIDATE_INT);
                if ($days < 1 || $days > 365 || ($input['revision'] ?? '') !== hash('sha256', serialize($old))) {
                    throw new DomainException('stale');
                }
                $settings = $old;
                $settings['days'] = $days;
                self::save($journal, $old, $settings);
                return hash('sha256', serialize($settings));
            });
        } elseif ($action === 'setup' && Access::administrator()) {
            return self::configure($input);
        } elseif ($id > 0 && $action === 'release') {
            Quarantine::release($id);
        } elseif ($id > 0 && in_array($action, ['remove', 'restore', 'purge'], true)) {
            Entries::change($id, $action);
        } else {
            throw new DomainException('denied');
        }
        return null;
    }

    private static function receivers(): array
    {
        global $DB;
        $rows = [];
        foreach ($DB->request(['FROM' => 'glpi_mailcollectors', 'ORDER' => 'id']) as $row) {
            $host = Toolbox::parseMailServerConnectString($row['host']);
            $supported = $host['type'] === 'spimap';
            $entity = $supported ? Receiver::destination((int) $row['id']) : null;
            $rows[(int) $row['id']] = ['name' => $row['name'], 'active' => (bool) $row['is_active'], 'binding' => Receiver::binding($row),
                'supported' => $supported, 'entity' => $entity,
                'valid' => $entity !== null && Receiver::distinctFolders($row) && ($host['ssl'] || $host['tls']) && $host['validate-cert'] !== false
                    && (int) $row['requester_field'] === 0 && (int) $host['port'] > 0];
        }
        return $rows;
    }

    private static function configure(array $input): string
    {
        return Ledger::write(static function (Ledger $journal) use ($input): string {
            $old = Receiver::settings();
            $rows = self::receivers();
            $days = filter_var($input['days'] ?? $old['days'] ?? 30, FILTER_VALIDATE_INT);
            if ($days < 1 || $days > 365 || ($input['revision'] ?? '') !== hash('sha256', serialize([$old, $rows]))
                || ($input['complete'] ?? '') !== '1') {
                throw new DomainException('stale');
            }
            $settings = ['days' => $days, 'receivers' => []];
            foreach ($old['receivers'] ?? [] as $id => $route) {
                if (!Session::haveAccessToEntity($route['entity'])) {
                    $settings['receivers'][$id] = $route;
                }
            }
            foreach ($rows as $id => $row) {
                $entity = $row['entity'];
                if (isset($settings['receivers'][$id]) || !$row['valid'] || !Session::haveAccessToEntity($entity)) {
                    if (isset($old['receivers'][$id])) {
                        $settings['receivers'][$id] = $old['receivers'][$id];
                    }
                    continue;
                }
                $excluded = ($input['excluded'][$id] ?? '') === '1';
                if ($excluded) {
                    $settings['receivers'][$id] = ['entity' => $entity, 'binding' => $row['binding'],
                        'excluded' => true];
                }
            }
            self::save($journal, $old, $settings);
            // Return the committed snapshot, not another editor's subsequent revision.
            return hash('sha256', serialize([$settings, $rows]));
        });
    }

    private static function save(Ledger $journal, array $old, array $settings): void
    {
        Config::setConfigurationValues(Modules::CONTEXT, ['spam' => json_encode($settings, JSON_THROW_ON_ERROR)]);
        if (Receiver::settings() !== $settings) {
            throw new DomainException('storage');
        }
        $journal->append('setup', Access::agent(), (int) Session::getActiveEntity(), 0, ['from' => $old, 'to' => $settings]);
    }

    /** Use the original journal reference, never a new rule matching the same sender. */
    private static function heldBlocks(array $messages): array
    {
        global $DB;
        $ids = implode(',', array_map('intval', $messages));
        $where = ['action' => 'hold', new \Glpi\DBAL\QueryExpression(
            "JSON_EXTRACT(details, '$.message') IN ($ids)"
        )];
        $entries = [];
        foreach ($DB->request(['SELECT' => ['details'], 'FROM' => Ledger::EVENTS, 'WHERE' => $where]) as $event) {
            $data = json_decode($event['details'], true);
            $entries[(int) $data['message']] = (int) $data['entry'];
        }
        if (!$entries) {
            return [];
        }
        $blocks = [];
        foreach ($DB->request(['SELECT' => ['id', 'target', 'kind'], 'FROM' => Entries::TABLE,
            'WHERE' => ['id' => array_values($entries), 'removed_at' => null, 'kind' => ['block', 'block_glob']]]) as $entry) {
            $blocks[$entry['id']] = $entry;
        }
        return array_map(static fn($id) => $blocks[$id] ?? null, $entries);
    }

    private static function reference(string $type, int $id): array
    {
        if (!$id && $type === 'agent') {
            return ['name' => __('System'), 'url' => null];
        }
        $item = match ($type) {
            'agent' => new \User(), 'entity' => new \Entity(), default => new \MailCollector(),
        };
        $fallback = ['name' => __('Unknown') . ' #' . $id, 'url' => null];
        if (($type === 'entity' && !Session::haveAccessToEntity($id)) || !$item->getFromDB($id)
            || !empty($item->fields['is_deleted'])) {
            return $fallback;
        }
        // GLPI can require reauthentication at the profile even when READ is granted.
        $input = null;
        $reauth = null;
        $link = $item->can($id, READ, $input, $reauth) || $reauth;
        if (!$link && !($type === 'agent' && $id === (int) Session::getLoginUserID())) {
            return $fallback;
        }
        $fields = $item->fields;
        $name = match ($type) {
            'agent' => trim($fields['firstname'] . ' ' . $fields['realname']) ?: $fields['name'],
            'entity' => $fields['completename'] ?: $fields['name'],
            default => $fields['name'],
        };
        return ['name' => $name, 'url' => $link ? $item::getFormURLWithID($id) : null];
    }

    public static function view(string $tab, array $query): array
    {
        global $DB;
        $tabs = self::tabs();
        if (!isset($tabs[$tab])) {
            throw new DomainException('denied');
        }
        $admin = Access::administrator();
        $base = compact('tabs', 'tab', 'admin') + ['csrf' => Session::getNewCSRFToken()];
        if ($tab === 'setup') {
            $settings = Receiver::settings();
            $receivers = self::receivers();
            $revision = hash('sha256', serialize([$settings, $receivers]));
            foreach ($settings['receivers'] ?? [] as $id => $route) {
                if (!Session::haveAccessToEntity($route['entity'])) {
                    unset($receivers[$id], $settings['receivers'][$id]);
                }
            }
            foreach ($receivers as $id => $row) {
                if ($row['entity'] !== null && !Session::haveAccessToEntity($row['entity'])) {
                    unset($receivers[$id], $settings['receivers'][$id]);
                    continue;
                }
                $base['refs']['receiver'][$id] = self::reference('receiver', $id);
            }
            return $base + compact('settings', 'receivers', 'revision');
        }
        $page = max(1, min(100000, (int) ($query['page'] ?? 1)));
        $where = [];
        if ($tab === 'audit' || $tab === 'history') {
            $table = Ledger::EVENTS;
            $select = ['id', 'event_time', 'action', 'users_id', 'entities_id', 'details'];
            if ($tab === 'history') {
                $where['action'] = ['block', 'remove', 'restore', 'purge'];
            } else {
                $select[] = 'tickets_id';
                $base['intact'] = Ledger::intact();
            }
        } elseif ($tab === 'held') {
            $settings = Receiver::settings();
            $base['days'] = $settings['days'] ?? 30;
            $base['revision'] = hash('sha256', serialize($settings));
            $table = Quarantine::TABLE;
            $select = ['id', 'sender', 'received_at', 'entities_id', 'mailcollectors_id'];
            $where = ['state' => 'held', 'entities_id' => Session::getActiveEntities()];
        } else {
            $table = Entries::TABLE;
            $select = ['id', 'kind', 'target', 'created_at', 'users_id', 'entities_id', 'reason', 'hits', 'last_hit'];
            $where['removed_at'] = $tab === 'trash' ? ['>', 0] : null;
            if (!$admin || $tab !== 'trash') {
                $where['kind'] = $tab === 'protect' ? ['protect', 'protect_glob'] : ['block', 'block_glob'];
            }
        }
        $columns = match ($tab) {
            'audit', 'history' => ['date' => 'event_time', 'action' => 'action', 'agent' => 'users_id', 'entity' => 'entities_id']
                + ($tab === 'audit' ? ['ticket' => 'tickets_id'] : []) + ['q' => 'details'],
            'held' => ['q' => 'sender', 'subject' => null, 'expiry' => 'received_at', 'date' => 'received_at',
                'entity' => 'entities_id', 'receiver' => 'mailcollectors_id'],
            default => ['q' => 'target', 'date' => 'created_at', 'agent' => 'users_id', 'entity' => 'entities_id',
                'reason' => 'reason', 'hits' => 'hits', 'last' => 'last_hit'],
        };
        $refs = array_intersect_key($columns, array_flip(['agent', 'entity', 'receiver']));
        // Resolve names only from records visible on this tab, before applying user filters.
        foreach ($refs as $key => $field) {
            $base['choices'][$key] = [];
            foreach ($DB->request(['SELECT' => [$field], 'FROM' => $table, 'WHERE' => $where, 'GROUP' => $field]) as $record) {
                $id = (int) $record[$field];
                $ref = self::reference($key, $id);
                $base['refs'][$key][$id] = $ref;
                $base['choices'][$key][$id] = $ref['name'] . ($ref['url'] ? ' (#' . $id . ')' : '');
            }
            natcasesort($base['choices'][$key]);
        }
        $sort = is_string($query['sort'] ?? null) && isset($columns[$query['sort']]) ? $query['sort'] : 'date';
        $direction = ($query['dir'] ?? '') === 'asc' ? 'asc' : 'desc';
        $filters = ['sort' => $sort, 'dir' => $direction];
        foreach ($columns as $key => $field) {
            if (!$field) {
                continue;
            }
            if (in_array($key, ['date', 'last', 'expiry'], true)) {
                foreach (['from' => '>=', 'until' => '<'] as $bound => $comparison) {
                    $param = ($key === 'date' ? '' : $key) . $bound;
                    $value = $query[$param] ?? '';
                    if (is_string($value) && preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D', $value, $parts)
                        && checkdate((int) $parts[2], (int) $parts[3], (int) $parts[1])) {
                        $filters[$param] = $value;
                        $time = strtotime($value . ($bound === 'until' ? ' +1 day' : ''));
                        $where[] = [$field => [$comparison, $time - ($key === 'expiry' ? 86400 * $base['days'] : 0)]];
                    }
                }
                continue;
            }
            $value = is_string($query[$key] ?? null) ? trim($query[$key]) : '';
            if ($value === '') {
                continue;
            }
            $filters[$key] = $value;
            if (isset($refs[$key])) {
                $labels = $base['choices'][$key];
                $exact = array_search($value, $labels, true);
                $ids = array_keys(array_filter($labels, static fn($label) => mb_stripos($label, $value) !== false));
                $where[] = [$field => $exact !== false ? $exact : (ctype_digit($value) ? (int) $value : ($ids ?: [-1]))];
            } elseif ($key === 'action') {
                $where[] = [$field => $value];
            } elseif ($key === 'hits' || $key === 'ticket') {
                $where[] = [$field => ctype_digit($value) ? (int) $value : -1];
            } else {
                $like = '%' . addcslashes(mb_strtolower($value), '%_\\') . '%';
                if ($field === 'details') {
                    // Do not match hidden audit fields such as receiver bindings or checksums.
                    $where[] = new \Glpi\DBAL\QueryExpression(
                        $tab === 'history' ? "LOWER(JSON_UNQUOTE(JSON_EXTRACT(details, '$.target'))) LIKE ?"
                            : "(LOWER(JSON_UNQUOTE(JSON_EXTRACT(details, '$.target'))) LIKE ? OR LOWER(JSON_UNQUOTE(JSON_EXTRACT(details, '$.reason'))) LIKE ?)",
                        null, $tab === 'history' ? [$like] : [$like, $like]
                    );
                } else {
                    $where[$field] = ['LIKE', $like];
                }
            }
        }
        $field = $columns[$sort];
        $dir = strtoupper($direction);
        $order = ["$field $dir", "id $dir"];
        if (isset($refs[$sort]) && $base['choices'][$sort]) {
            $ids = implode(',', array_map('intval', array_keys($base['choices'][$sort])));
            $order[0] = new \Glpi\DBAL\QueryExpression("FIELD($field, $ids) $dir");
        } elseif ($field === 'details') {
            $order[0] = new \Glpi\DBAL\QueryExpression("JSON_UNQUOTE(JSON_EXTRACT(details, '$.target')) $dir");
        }
        $base['columns'] = $columns;
        foreach ($columns as $key => $column) {
            $base['sortLinks'][$key] = '?' . http_build_query(['tab' => $tab, 'sort' => $key,
                'dir' => $sort === $key && $direction === 'asc' ? 'desc' : 'asc'] + $filters);
        }
        $rows = [];
        foreach ($DB->request(['SELECT' => $select, 'FROM' => $table, 'WHERE' => $where, 'ORDER' => $order,
            'LIMIT' => 51, 'START' => ($page - 1) * 50]) as $row) {
            if ($tab === 'history') {
                $row['details'] = json_decode($row['details'], true)['target'] ?? '';
            }
            $rows[] = $row;
        }
        $more = count($rows) > 50;
        $rows = array_slice($rows, 0, 50);
        if ($tab === 'held' && $rows) {
            $base['blocks'] = self::heldBlocks(array_column($rows, 'id'));
        }
        foreach ($rows as $i => $row) {
            foreach (['agent' => 'users_id', 'entity' => 'entities_id', 'receiver' => 'mailcollectors_id'] as $key => $field) {
                if (isset($row[$field])) {
                    $id = (int) $row[$field];
                    $base['refs'][$key][$id] ??= self::reference($key, $id);
                }
            }
            if ($tab === 'held') {
                $open = (string) $row['id'] === ($query['preview'] ?? '');
                $rows[$i]['mail'] = Quarantine::preview((int) $row['id'], $open);
                $rows[$i]['open'] = $open;
                $rows[$i]['expiry'] = $row['received_at'] + 86400 * $base['days'];
            } elseif ($tab === 'audit') {
                $details = json_decode($row['details'], true) ?: [];
                if ($row['action'] === 'setup') {
                    // Keep the full receiver bindings in the ledger, not in the view.
                    $before = $details['from']['receivers'] ?? [];
                    $after = $details['to']['receivers'] ?? [];
                    $details = [
                        'from' => ['days' => $details['from']['days'] ?? 30, 'exceptions' => count($before)],
                        'to' => ['days' => $details['to']['days'] ?? 30, 'exceptions' => count($after)],
                        'exceptions_changed' => $before != $after,
                    ];
                }
                $rows[$i]['details'] = $details;
            }
        }
        $url = '?' . http_build_query(['tab' => $tab] + $filters) . '&page=';
        return $base + compact('rows', 'page', 'more', 'url', 'filters');
    }
}
