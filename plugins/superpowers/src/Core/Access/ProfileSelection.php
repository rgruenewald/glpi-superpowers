<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Core\Access;

use GlpiPlugin\Superpowers\Core\Settings\SettingsSnapshot;
use InvalidArgumentException;
use Profile;

final class ProfileSelection
{
    public const AUDIENCES = ['overview', 'details', 'navigation', 'landing', 'logo', 'knowledge', 'mailer'];

    // Null means unrestricted by this plugin. An explicit empty selection means nobody.
    public static function audience(string $feature): ?array
    {
        if (!in_array($feature, self::AUDIENCES, true)) {
            throw new InvalidArgumentException();
        }
        $values = SettingsSnapshot::values();
        $key = 'profiles_' . $feature;
        if (!array_key_exists($key, $values)) {
            if (!in_array($feature, ['details', 'navigation', 'landing'], true)) {
                return null;
            }
            $selection = $values['agent_profiles'] ?? '';
        } else {
            $selection = $values[$key] ?? '';
        }
        if (!is_string($selection)) {
            return [];
        }
        return array_values(array_filter(array_map('trim', explode(',', $selection)), 'strlen'));
    }

    public static function allows(string $feature): bool
    {
        $selection = self::audience($feature);
        if ($selection === null) {
            return true;
        }
        $id = $_SESSION['glpiactiveprofile']['id'] ?? null;
        return (is_int($id) || is_string($id)) && in_array((string) $id, $selection, true);
    }

    public static function profiles(string $feature = ''): array
    {
        return array_column((new Profile())->find($feature === 'knowledge' ? [] : ['interface' => 'central'], 'name'), 'name', 'id');
    }

    public static function setAudience(array &$values, mixed $feature, mixed $profiles): void
    {
        if (!in_array($feature, self::AUDIENCES, true) || !is_array($profiles)) {
            throw new InvalidArgumentException();
        }
        $allowed = self::profiles($feature);
        foreach ($profiles as $id) {
            if (!is_string($id) || !isset($allowed[$id])) {
                throw new InvalidArgumentException();
            }
        }
        // An edit may only change the profiles present in this administrator's list.
        $hidden = array_diff(self::audience($feature) ?? [], array_keys($allowed));
        $values['profiles_' . $feature] = implode(',', array_unique(array_merge($hidden, $profiles)));
    }
}
