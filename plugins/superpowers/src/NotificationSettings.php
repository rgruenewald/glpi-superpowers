<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Config;
use InvalidArgumentException;
use Profile;

final class NotificationSettings
{
    public const CONTEXT = 'plugin:superpowers';
    private static ?array $values = null;

    public static function loadSnapshot(array $config): void
    {
        $values = json_decode($config['notifications'] ?? '{}', true);
        self::$values = is_array($values) ? $values : [];
    }

    public static function get(string $key): string
    {
        if (self::$values === null) {
            self::loadSnapshot(Config::getConfigurationValues(self::CONTEXT, ['notifications']));
        }
        return is_string(self::$values[$key] ?? null) ? self::$values[$key] : '';
    }

    public static function enabled(string $module): bool
    {
        return $module === 'notifications' && self::get($module) === '1'
            && Modules::enabled('notifications');
    }

    public static function issue(array $profiles): ?string
    {
        if (!array_intersect(explode(',', self::get('agent_profiles')), array_keys($profiles))) {
            return 'recipients';
        }
        return AgentTemplates::configured() ? null : 'templates';
    }

    public static function profiles(): array
    {
        return array_column((new Profile())->find(['interface' => 'central'], 'name'), 'name', 'id');
    }

    // Persist one snapshot, never a partial mix of old recipients and new switches.
    public static function save(array $input, ?callable $guard = null): void
    {
        $values = ['notifications' => ($input['notifications'] ?? '') === '1' ? '1' : '0'];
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
        $alreadySelected = Modules::enabled('notifications') && self::get('notifications') === '1';
        $saved = array_filter(explode(',', self::get('agent_profiles')), 'ctype_digit');
        $unavailable = array_diff($saved, array_keys($allowed));
        if ($values['notifications'] === '1' && !$profiles
            && (!$alreadySelected || !$unavailable || $unavailable !== $saved)) {
            throw new InvalidArgumentException('recipients');
        }
        // Missing profiles cannot submit a checkbox. Preferences::profiles() filters them at runtime.
        $values['agent_profiles'] = implode(',', array_unique(array_merge($profiles, $unavailable)));
        $templates = $input['templates'] ?? null;
        if ($templates !== null && !is_array($templates)) {
            throw new InvalidArgumentException('templates');
        }
        $choices = $templates === null ? [] : AgentTemplates::choices();
        foreach (AgentTemplates::SUBJECTS as $key => $_) {
            $field = 'template_' . $key;
            $id = self::get($field);
            if ($templates !== null) {
                $id = $templates[$key] ?? null;
                if (!is_string($id) || !isset($choices[$id])) {
                    throw new InvalidArgumentException('templates');
                }
            }
            if ($id !== '') {
                $values[$field] = $id;
            }
        }
        $json = json_encode($values, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        if ($guard) {
            $guard(['notifications' => $json]);
        }
        Config::setConfigurationValues(self::CONTEXT, ['notifications' => $json]);
        self::$values = null;
        if (Config::getConfigurationValues(self::CONTEXT, ['notifications'])['notifications'] !== $json) {
            throw new \RuntimeException('Agent Notifications settings not saved');
        }
    }
}
