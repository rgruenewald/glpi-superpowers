<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Config;
use SavedSearch;
use Throwable;

final class SharedSearchRemoval
{
    public static function assignments(): array
    {
        return [WorkspaceSettings::get('searches'), WorkspaceSettings::get('standards')];
    }

    /**
     * Renew only the assignment component. Both tokens must describe the very same GLPI record.
     * @param-out array<string, int> $representatives
     */
    public static function choices(?array $before = null, ?array $names = null, ?array &$representatives = null): array
    {
        $protected = StandardFilters::protectedSearchIds($representatives);
        $result = [];
        foreach (($names ?? WorkspaceSettings::sharedSearches()) as $id => $name) {
            $search = new SavedSearch();
            if (!in_array($id, $protected, true) && $search->can($id, PURGE) && $search->fields['name'] === $name) {
                $key = $before === null ? $id : self::fingerprint($search, $before);
                $result[$key] = self::fingerprint($search);
            }
        }
        return $result;
    }

    private static function fingerprint(SavedSearch $search, ?array $assignments = null): string
    {
        return hash('sha256', serialize([$search->fields, ...($assignments ?? self::assignments())]));
    }

    public static function remove(int $id, string $expected): bool
    {
        global $DB;
        if (!$DB->getLock('superpowers.settings')) {
            return false;
        }
        try {
            return self::removeLocked($id, $expected);
        } finally {
            $DB->releaseLock('superpowers.settings');
        }
    }

    private static function removeLocked(int $id, string $expected): bool
    {
        global $DB;
        $DB->beginTransaction();
        try {
            $DB->doQuery("SELECT id FROM glpi_configs WHERE context = 'plugin:superpowers' AND name = 'workspace' FOR UPDATE");
            $DB->doQuery('SELECT id FROM glpi_savedsearches WHERE id = ' . $id . ' FOR UPDATE');
            $workspace = Config::getConfigurationValues(WorkspaceSettings::CONTEXT, ['workspace']);
            WorkspaceSettings::loadSnapshot($workspace);
            $search = new SavedSearch();
            if (!isset(WorkspaceSettings::sharedSearches()[$id]) || !$search->can($id, PURGE)
                || in_array($id, StandardFilters::protectedSearchIds(), true) || !hash_equals(self::fingerprint($search), $expected)) {
                $DB->rollBack();
                return false;
            }
            $values = json_decode($workspace['workspace'] ?? '{}', true, 512, JSON_THROW_ON_ERROR);
            $config = json_decode($values['searches'] ?? '{}', true, 512, JSON_THROW_ON_ERROR);
            $standards = json_decode(($values['standards'] ?? '') ?: '{}', true, 512, JSON_THROW_ON_ERROR);
            $without = static fn(array $ids): array => array_values(array_diff($ids, [$id]));
            if (($config['landing'] ?? 0) === $id) {
                $config['landing'] = 0;
            }
            if (isset($config['groups'])) {
                foreach ($config['groups'] as $index => $group) {
                    $ids = $without($group['ids']);
                    if ($ids) {
                        $config['groups'][$index]['ids'] = $ids;
                    } else {
                        unset($config['groups'][$index]);
                    }
                }
                $config['groups'] = array_values($config['groups']);
            }
            foreach ($standards['_groups'] ?? [] as $key => $group) {
                $standards['_groups'][$key]['ids'] = $without($group['ids']);
            }
            if (isset($standards['_hidden'])) {
                $standards['_hidden'] = $without($standards['_hidden']);
            }
            if ($config) {
                $values['searches'] = json_encode($config, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
            }
            if ($standards) {
                $values['standards'] = json_encode($standards, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
            }
            if (!$search->delete(['id' => $id], true)) {
                $DB->rollBack();
                return false;
            }
            if ($values !== json_decode($workspace['workspace'] ?? '{}', true)) {
                $json = json_encode($values, JSON_THROW_ON_ERROR);
                Config::setConfigurationValues(WorkspaceSettings::CONTEXT, ['workspace' => $json]);
                if (Config::getConfigurationValues(WorkspaceSettings::CONTEXT, ['workspace'])['workspace'] !== $json) {
                    throw new \RuntimeException('Search assignments not saved');
                }
            }
            $DB->commit();
            return true;
        } catch (Throwable $e) {
            $DB->rollBack();
            throw $e;
        }
    }
}
