<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Config;
use DBConnection;
use Entity;
use Generator;
use Migration;
use RuntimeException;
use Throwable;
use User;

final class Preferences
{
    public const TABLE = 'glpi_plugin_superpowers_notification_preferences';
    public const DEFAULTS = ['notify_new' => 0, 'notify_unassigned' => 0, 'notify_assigned' => 0, 'notify_assignment' => 0];

    public static function install(): void
    {
        global $DB;
        if ($DB->tableExists(self::TABLE)) {
            if (!$DB->fieldExists(self::TABLE, 'notify_unassigned')) {
                $migration = new Migration(PLUGIN_SUPERPOWERS_VERSION);
                $migration->addField(self::TABLE, 'notify_unassigned', 'bool', ['after' => 'notify_new']);
                $migration->migrationOneTable(self::TABLE);
            }
            $fields = $DB->listFields(self::TABLE, false);
            $changes = [];
            foreach (self::DEFAULTS as $field => $default) {
                if (isset($fields[$field]) && (string) $fields[$field]['Default'] !== (string) $default) {
                    $changes[] = "ALTER COLUMN $field SET DEFAULT $default";
                }
            }
            if ($changes) {
                $DB->doQuery('ALTER TABLE ' . self::TABLE . ' ' . implode(', ', $changes));
                $DB->listFields(self::TABLE, false);
            }
            foreach (['users_id', 'entities_id', ...array_keys(self::DEFAULTS)] as $column) {
                if (!$DB->fieldExists(self::TABLE, $column)) {
                    throw new RuntimeException("Missing notification preference column: $column");
                }
            }
            return;
        }
        $sign = DBConnection::getDefaultPrimaryKeySignOption();
        $charset = DBConnection::getDefaultCharset();
        $collation = DBConnection::getDefaultCollation();
        if (!$DB->doQuery('CREATE TABLE IF NOT EXISTS ' . self::TABLE . " (
            id int {$sign} NOT NULL AUTO_INCREMENT,
            users_id int {$sign} NOT NULL,
            entities_id int {$sign} NOT NULL,
            notify_new tinyint NOT NULL DEFAULT 0,
            notify_unassigned tinyint NOT NULL DEFAULT 0,
            notify_assigned tinyint NOT NULL DEFAULT 0,
            notify_assignment tinyint NOT NULL DEFAULT 0,
            PRIMARY KEY (id), UNIQUE KEY user_entity (users_id, entities_id), KEY (entities_id)
        ) ENGINE=InnoDB DEFAULT CHARSET={$charset} COLLATE={$collation}")) {
            throw new RuntimeException('Cannot install notification preferences');
        }
    }

    public static function purgeUser(User $item): void
    {
        global $DB;
        if ($DB->tableExists(self::TABLE)) {
            $DB->delete(self::TABLE, ['users_id' => (int) $item->getID()]);
        }
    }

    public static function purgeEntity(Entity $item): void
    {
        global $DB;
        if ($DB->tableExists(self::TABLE)) {
            $DB->delete(self::TABLE, ['entities_id' => (int) $item->getID()]);
        }
    }

    public static function profiles(): array
    {
        $ids = explode(',', NotificationSettings::get('agent_profiles'));
        return array_map('intval', array_intersect($ids, array_keys(NotificationSettings::profiles())));
    }

    /** @param array<int, int|null>|null $parents Optional parent map for this operation only. */
    public static function entities(int $user, ?array &$parents = null): array
    {
        global $DB;
        $profiles = self::profiles();
        if (!$profiles || $user <= 0) {
            return [];
        }
        $ids = [];
        foreach ($DB->request([
            'SELECT' => ['entities_id', 'is_recursive'],
            'FROM' => 'glpi_profiles_users',
            'WHERE' => ['users_id' => $user, 'profiles_id' => $profiles],
        ]) as $grant) {
            $id = (int) $grant['entities_id'];
            $ids[$id] = $id;
            if ($grant['is_recursive']) {
                $ids += getSonsOf(Entity::getTable(), $id);
            }
        }
        $entities = [];
        if ($ids) {
            foreach ($DB->request([
                'SELECT' => ['id', 'completename', 'entities_id'],
                'FROM' => Entity::getTable(), 'WHERE' => ['id' => array_values($ids)],
            ]) as $row) {
                $id = (int) $row['id'];
                $entities[$id] = $row['completename'];
                if ($parents !== null) {
                    $parents[$id] = (int) $row['entities_id'];
                }
            }
        }
        natcasesort($entities);
        return $entities;
    }

    public static function all(int $user): array
    {
        global $DB;
        $rows = [];
        foreach ($DB->request(['FROM' => self::TABLE, 'WHERE' => ['users_id' => $user]]) as $row) {
            $rows[(int) $row['entities_id']] = array_map('intval', array_intersect_key($row, self::DEFAULTS));
        }
        return $rows;
    }

    /** @param array<int, int|null> $parents Child to parent ID for one operation; null means missing. */
    public static function effective(array $rows, int $entity, array &$parents = []): array
    {
        $source = self::source($rows, $entity, $parents);
        return $source === null ? self::DEFAULTS : $rows[$source];
    }

    /** Resolve one queue switch without loading a large settings page for each recipient. */
    public static function wants(int $user, int $entity, string $switch, array &$parents): bool
    {
        global $DB;
        if (!isset(self::DEFAULTS[$switch])) {
            return false;
        }
        // Keep empty and sparse accounts to one query, with no hierarchy walk for empty accounts.
        $limit = 16;
        $query = ['SELECT' => ['entities_id', $switch], 'FROM' => self::TABLE, 'WHERE' => ['users_id' => $user]];
        $rows = [];
        foreach ($DB->request($query + ['LIMIT' => $limit]) as $row) {
            $rows[(int) $row['entities_id']] = (int) $row[$switch];
        }
        if (count($rows) === $limit && !isset($rows[$entity])) {
            // The sample may omit a nearer override. Re-read the path, including hidden parents.
            $query['WHERE']['entities_id'] = iterator_to_array(self::ancestry($entity, $parents), false);
            $rows = [];
            foreach ($DB->request($query) as $row) {
                $rows[(int) $row['entities_id']] = (int) $row[$switch];
            }
        }
        $source = self::source($rows, $entity, $parents);
        return $source !== null && (bool) $rows[$source];
    }

    /** Nearest saved row, including inaccessible ancestors. Only display names from entities(). */
    public static function source(array $rows, int $entity, array &$parents = []): ?int
    {
        if ($rows) {
            foreach (self::ancestry($entity, $parents) as $id) {
                if (isset($rows[$id])) {
                    return $id;
                }
            }
        }
        return null;
    }

    private static function ancestry(int $entity, array &$parents): Generator
    {
        global $DB;
        $seen = [];
        while (!isset($seen[$entity])) {
            yield $entity;
            if ($entity <= 0) {
                break;
            }
            $seen[$entity] = true;
            if (!array_key_exists($entity, $parents)) {
                $parent = $DB->request([
                    'SELECT' => ['entities_id'], 'FROM' => Entity::getTable(), 'WHERE' => ['id' => $entity],
                ])->current();
                $parents[$entity] = $parent ? (int) $parent['entities_id'] : null;
            }
            if ($parents[$entity] === null) {
                break;
            }
            $entity = $parents[$entity];
        }
    }

    public static function entityScope(int $user, array $entities): string
    {
        $ids = array_keys($entities);
        sort($ids, SORT_NUMERIC);
        return hash('sha256', $user . ':' . implode(',', $ids));
    }

    /** Only the visible state, never the ID or name of a hidden ancestor. */
    public static function baseline(array $effective, bool $custom): string
    {
        $bits = $custom ? '1' : '0';
        foreach (self::DEFAULTS as $field => $_) {
            $bits .= $effective[$field] ? '1' : '0';
        }
        return $bits;
    }

    /** Null denotes a conflict, false an invalid or no longer permitted request. */
    public static function applyPreset(int $user, array $selection, string $preset, ?string $scope = null, ?array $original = null): ?bool
    {
        $values = match ($preset) {
            'mine' => ['notify_assignment' => '1', 'notify_assigned' => '1'],
            'inbox' => ['notify_new' => '1', 'notify_unassigned' => '1'],
            'inherit' => ['inherit' => '1'],
            'off', 'off_all' => [],
            default => null,
        };
        if ($values === null) {
            return false;
        }
        $input = [];
        foreach ($selection as $id) {
            if (!is_string($id) && !is_int($id)) {
                return false;
            }
            $input[$id] = $values + ['complete' => '1'];
        }
        return self::write($user, $input, $original, $preset, $scope);
    }

    /** HTTP callers must supply the rendered baseline. Internal setup can set absolute values. */
    public static function save(int $user, array $input, ?array $original = null): ?bool
    {
        return self::write($user, $input, $original, null, null);
    }

    private static function write(int $user, array $input, ?array $original, ?string $preset, ?string $scope): ?bool
    {
        global $DB;
        $DB->beginTransaction();
        try {
            // Serialize even the first override. Take no consistent reads before acquiring the lock.
            $lock = $DB->doQuery("SELECT id FROM glpi_users WHERE id = $user FOR UPDATE");
            NotificationSettings::loadSnapshot(Config::getConfigurationValues(NotificationSettings::CONTEXT, ['notifications']));
            if (!$DB->fetchAssoc($lock) || !NotificationSettings::enabled('notifications')) {
                $DB->rollBack();
                return false;
            }
            $parents = [];
            $allowed = self::entities($user, $parents);
            if ($preset === 'off_all') {
                if ($scope !== null && $scope !== self::entityScope($user, $allowed)) {
                    $DB->rollBack();
                    return false;
                }
                $input = array_fill_keys(array_keys($allowed), ['complete' => '1']);
            }
            if (!$input || (($preset !== null || $original !== null) && array_diff_key($input, $allowed))
                || ($original !== null && array_diff_key($input, $original))) {
                $DB->rollBack();
                return false;
            }
            $rows = self::all($user);
            $changes = self::changes(array_intersect_key($input, $allowed), $rows, $parents, $original, $preset);
            if ($changes === null) {
                $DB->rollBack();
                return null;
            }
            foreach ($changes as $id => $fields) {
                $key = ['users_id' => $user, 'entities_id' => $id];
                $ok = match (true) {
                    $fields === null => $DB->delete(self::TABLE, $key),
                    isset($rows[$id]) => $DB->update(self::TABLE, array_diff_assoc($fields, $rows[$id]), $key),
                    default => $DB->insert(self::TABLE, $key + $fields),
                };
                if ($ok === false) {
                    throw new RuntimeException('Cannot save notification preferences');
                }
            }
            $DB->commit();
            return true;
        } catch (Throwable $e) {
            $DB->rollBack();
            throw $e;
        }
    }

    /** Plan against one snapshot, before any parent changes can affect its children. */
    private static function changes(array $input, array $rows, array $parents, ?array $original, ?string $preset): ?array
    {
        $changes = [];
        $sources = $rows + $input;
        foreach ($input as $id => $values) {
            if (!is_array($values) || ($values['complete'] ?? '') !== '1') {
                continue;
            }
            $custom = isset($rows[$id]);
            $current = self::effective($rows, $id, $parents);
            $now = self::baseline($current, $custom);
            $before = $original[$id] ?? $now;
            if (($values['inherit'] ?? '') === '1') {
                if ($custom && $before !== $now) {
                    return null;
                }
                if ($custom) {
                    $changes[$id] = null;
                }
                continue;
            }
            $fields = $current;
            $index = 1;
            foreach (self::DEFAULTS as $field => $_) {
                $value = (int) (($values[$field] ?? '') === '1');
                // An explicit undo can match the old baseline after a lost response.
                if ($preset !== null || ($values['edited'][$field] ?? '') === '1' || $value !== (int) $before[$index]) {
                    $fields[$field] = $value;
                }
                ++$index;
            }
            if ($fields == $current) {
                continue;
            }
            // Presets replace all switches. An ordinary edit must not recreate a removed override.
            if (($preset !== null && $before !== $now) || (!$custom && $before[0] === '1')) {
                return null;
            }
            if ($preset !== null && !$custom && count($input) > 1) {
                // A selected ancestor covers this child unless a hidden override intervenes.
                unset($sources[$id]);
                $source = self::source($sources, $id, $parents);
                $sources[$id] = [];
                if ($source !== null && isset($input[$source])) {
                    continue;
                }
            }
            $changes[$id] = $fields;
        }
        return $changes;
    }
}
