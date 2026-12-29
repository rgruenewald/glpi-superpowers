<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Core\Settings;

use Config;
use GlpiPlugin\Superpowers\Core\Access\ProfileSelection;
use GlpiPlugin\Superpowers\KnowledgeSettings;
use GlpiPlugin\Superpowers\Navigation\NavigationSettings;
use GlpiPlugin\Superpowers\Performance;
use GlpiPlugin\Superpowers\TicketRuleSettings;
use GlpiPlugin\Superpowers\WorkspaceSettings;
use InvalidArgumentException;

/** Dispatch changes to owners; validate and save the complete legacy document once. */
final class SettingsSections
{
    public static function save(string|array $section, array $input = [], ?callable $guard = null): ?string
    {
        // Registration may have cached an older snapshot before the writer acquired the lock.
        SettingsSnapshot::load(Config::getConfigurationValues('plugin:superpowers', ['workspace']));
        // Only fields owned by this page may replace stored values.
        $values = SettingsSnapshot::values();
        $default = null;
        if (is_array($section) || $section === 'overview' || $section === 'details') {
            WorkspaceSettings::apply($section, $values, $input);
            $default = $section === 'overview' ? 'default_dashboard_mini_ticket' : null;
        } elseif ($section === 'layout' || $section === 'start') {
            NavigationSettings::apply($section, $values, $input);
            $default = $section === 'layout' ? 'page_layout' : null;
        } elseif ($section === 'performance') {
            $idle = $input['idle'] ?? '15';
            if (!in_array($idle, Performance::IDLE_INTERVALS, true)) {
                throw new InvalidArgumentException();
            }
            $values['performance']['idle'] = $idle;
            foreach (['refresh', 'measure'] as $key) {
                if (array_key_exists($key, $input) && $input[$key] !== '1') {
                    throw new InvalidArgumentException();
                }
                $values['performance'][$key] = isset($input[$key]);
            }
        } elseif ($section === 'rules') {
            TicketRuleSettings::apply($values, $input);
        } elseif ($section === 'knowledge') {
            KnowledgeSettings::apply($values, $input);
        } elseif ($section === 'audience') {
            $feature = $input['feature'] ?? '';
            $profiles = $input['profiles'] ?? [];
            ProfileSelection::setAudience($values, $feature, $profiles);
            // setAudience preserves unavailable IDs, but only validated selections grant access.
            if ($guard && $profiles === [] && $feature !== 'mailer') {
                $reset = 'feature:' . $feature;
                $setting = $feature === 'knowledge' ? KnowledgeSettings::VIEW : $feature;
                $values[$setting] = $feature === 'logo' ? 'default' : '0';
            }
        } else {
            throw new InvalidArgumentException();
        }
        // A newly selected feature and its first profiles must become valid in one write.
        if (isset($input['setup_profiles'])) {
            $features = match ($section) {
                'start' => ['landing', 'logo'],
                'layout' => ['navigation'],
                'overview', 'details', 'knowledge' => [$section],
                default => [],
            };
            if (!is_array($input['setup_profiles'])) {
                throw new InvalidArgumentException();
            }
            foreach ($input['setup_profiles'] as $feature => $profiles) {
                if (!in_array($feature, $features, true) || !$profiles) {
                    throw new InvalidArgumentException();
                }
                ProfileSelection::setAudience($values, $feature, $profiles);
            }
        }
        $json = json_encode($values, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        $original = $default === null ? null : WorkspaceSettings::proposedDefault($default, $input);
        if ($guard) {
            $changes = ['workspace' => $json];
            if ($section === 'overview' && $original !== null) {
                $changes['default_dashboard_mini_ticket'] = $original;
            }
            $guard($changes, $reset ?? null);
        }
        if ($default !== null && $original !== null) {
            WorkspaceSettings::saveDefault($default, $original);
        }
        SettingsSnapshot::save($json);
        return $original;
    }
}
