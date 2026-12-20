<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Ticketmailer;

use Config;
use GlpiPlugin\Superpowers\Core\Settings\SettingsWriter;
use InvalidArgumentException;
use PluginSuperpowersConfig as MailConfig;
use PluginSuperpowersCreation as Creation;

/** Each independently editable form compares only the values it can overwrite. */
final class TicketmailerSettings
{
    public static function switches(array $settings): array
    {
        return array_intersect_key($settings, ['set_waiting' => true, 'timeline_newest_first' => true] + MailConfig::interfaceOptions());
    }

    public static function policies(int $entity, array $profiles, array $stored): array
    {
        $values = [];
        foreach ($profiles as $id => $name) {
            $values[$id] = $stored[Creation::key($entity, $id)] ?? 'inherit';
        }
        return $values;
    }

    public static function revision(string $scope, int $entity, array $values): string
    {
        ksort($values);
        return hash('sha256', serialize([$scope, $entity, $values]));
    }

    public static function save(string $scope, int $entity, array $input): array
    {
        $read = static fn(): array => match ($scope) {
            'global' => self::switches(MailConfig::forEntity(0)),
            'template' => [MailConfig::notificationTemplateAssignmentForEntity($entity)['direct']],
            'creation_default' => [Config::getConfigurationValues('plugin:superpowers', [Creation::GLOBAL_DEFAULT])[Creation::GLOBAL_DEFAULT] ?? 'standard'],
            'creation' => self::policies($entity, Creation::profiles(), Config::getConfigurationValues('plugin:superpowers')),
            default => throw new InvalidArgumentException(),
        };
        $revision = static fn(array $values): string => self::revision($scope, $entity, $values);
        return SettingsWriter::write($input, $read, $revision, static function (array $before) use ($scope, $entity, $input, $read, $revision): array {
            if ($scope === 'global') {
                $expected = [];
                foreach ($before as $key => $value) {
                    $expected[$key] = !empty($input[$key]);
                }
                MailConfig::saveGlobalPreferences($input);
            } elseif ($scope === 'creation_default') {
                $mode = $input['creation_default'] ?? null;
                if (!in_array($mode, ['standard', 'exclusive'], true)) {
                    throw new InvalidArgumentException('creation_default');
                }
                Config::setConfigurationValues('plugin:superpowers', [Creation::GLOBAL_DEFAULT => $mode]);
                $expected = [$mode];
            } elseif ($scope === 'creation') {
                $expected = $input['creation'] + $before;
                Creation::save($entity, $input['creation']);
            } else {
                $template = filter_var($input['notificationtemplates_id'] ?? null, FILTER_VALIDATE_INT);
                if (!is_int($template) || !MailConfig::saveNotificationTemplateAssignment($entity, $template)) {
                    throw new InvalidArgumentException('template');
                }
                $expected = [$template];
            }
            $stored = $revision($read());
            if ($stored !== $revision($expected)) {
                throw new InvalidArgumentException('write');
            }
            return ['formRevision' => $stored];
        });
    }
}
