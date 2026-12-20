<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Core\Settings;

use Config;

/** The historical workspace JSON contains several modules. Never replace another section's fields. */
final class SettingsSnapshot
{
    private static ?array $values = null;

    public static function load(array $config): void
    {
        $values = json_decode($config['workspace'] ?? '{}', true);
        self::$values = is_array($values) ? $values : [];
    }

    public static function values(): array
    {
        if (self::$values === null) {
            self::load(Config::getConfigurationValues('plugin:superpowers', ['workspace']));
        }
        return self::$values;
    }

    public static function save(string $json): void
    {
        Config::setConfigurationValues('plugin:superpowers', ['workspace' => $json]);
        $stored = Config::getConfigurationValues('plugin:superpowers', ['workspace']);
        self::load($stored);
        if (($stored['workspace'] ?? null) !== $json) {
            throw new \RuntimeException('Settings not saved');
        }
    }
}
