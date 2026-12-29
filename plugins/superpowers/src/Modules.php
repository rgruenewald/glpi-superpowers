<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Config;
use GlpiPlugin\Superpowers\Spam\Ledger;
use Session;
use GlpiPlugin\Superpowers\Core\Access\ProfileSelection;
use GlpiPlugin\Superpowers\Core\Settings\SettingsSnapshot;
use GlpiPlugin\Superpowers\Core\Settings\SettingsSections;
use InvalidArgumentException;
use Plugin;
use GlpiPlugin\Superpowers\Navigation\NavigationSettings;
use GlpiPlugin\Superpowers\Core\Settings\SettingsWriter;

final class Modules
{
    // Keep the six legacy feature flags for lossless upgrades. The UI has one master for navigation and appearance.
    public const KEYS = ['appearance', 'navigation', 'workspace', 'mailer', 'notifications', 'knowledge', 'rules', 'spam', 'performance'];
    public const CONTEXT = 'plugin:superpowers';
    private const PREDECESSORS = ['ticketmailer', 'ticketboard', 'agentnotifications', 'ticketworkspace', 'knowledgebase'];

    private static ?array $registration = null;
    private static ?bool $formLegacyNavigation = null;

    public static function register(callable $register): void
    {
        [$active, $config] = self::registrationConflict() ? [[], []] : self::checked();
        if ($active) {
            $active['appearance'] = false;
            $active['legacy_navigation'] = $active['navigation'];
            $active['navigation'] = $active['interface'];
        }
        // Share one consistent decision only while installing hooks. Endpoints,
        // queue callbacks and later config changes must recheck the live state.
        $previous = self::$registration;
        self::$registration = ['modules' => $active];
        try {
            $register($active, $config);
        } finally {
            self::$registration = $previous;
        }
    }

    private static function registrationConflict(): bool
    {
        // During init GLPI queries the database for every isPluginActive call.
        // Screen out the common empty case, but let GLPI decide loadability.
        $candidates = (new Plugin())->find([
            'directory' => self::PREDECESSORS,
            'state' => Plugin::ACTIVATED,
        ]);
        return $candidates !== [] && self::conflict();
    }

    public static function conflict(): bool
    {
        foreach (self::PREDECESSORS as $key) {
            if (Plugin::isPluginActive($key)) {
                return true;
            }
        }
        return false;
    }

    public static function selected(?array $config = null): array
    {
        $config ??= Config::getConfigurationValues(self::CONTEXT, ['modules']);
        $values = json_decode($config['modules'] ?? '{}', true);
        $selected = [];
        foreach (self::KEYS as $key) {
            $selected[$key] = ($values[$key] ?? false) === true;
        }
        $selected['interface'] = isset($values['interface']) ? $values['interface'] === true
            : $selected['navigation'] || $selected['appearance'];
        return $selected;
    }

    public static function legacyNavigation(): bool
    {
        return self::$registration['modules']['legacy_navigation'] ?? self::$formLegacyNavigation ?? self::selected()['navigation'];
    }

    public static function enabled(string $key): bool
    {
        return self::active($key) && ($key !== 'mailer' || ProfileSelection::allows('mailer'));
    }

    // Administration and ticket-readable audit history are not compose actions.
    public static function active(string $key): bool
    {
        if (self::$registration !== null) {
            return (self::$registration['modules'][$key] ?? false)
                && (self::$registration['active'] ??= Plugin::isPluginActive('superpowers'));
        }
        if ($key === 'appearance' || !Plugin::isPluginActive('superpowers') || self::conflict()) {
            return false;
        }
        $key = $key === 'navigation' ? 'interface' : $key;
        [$selected] = self::checked($key);
        return $selected[$key] ?? false;
    }

    // Validate the module as a whole, not the current user's access to it.
    private static function issues(array $config, array $keys): array
    {
        if (isset($keys['interface']) || isset($keys['workspace']) || isset($keys['knowledge']) || isset($keys['mailer']) || isset($keys['rules']) || isset($keys['performance'])) {
            SettingsSnapshot::load($config);
        }
        if (isset($keys['notifications'])) {
            NotificationSettings::loadSnapshot($config);
        }
        self::$formLegacyNavigation = self::selected($config)['navigation'];
        $issues = [];
        $central = null;
        $missing = static function (string $feature) use (&$central): bool {
            $selection = ProfileSelection::audience($feature);
            if ($selection === null) {
                return false; // Unrestricted, not an empty allow-list.
            }
            $profiles = $feature === 'knowledge' ? ProfileSelection::profiles('knowledge')
                : ($central ??= ProfileSelection::profiles());
            return !array_intersect_key($profiles, array_flip($selection));
        };
        if (isset($keys['interface']) && ($issue = NavigationSettings::issue($config, $missing)) !== null) {
            $issues['interface'] = $issue;
        }
        if (isset($keys['workspace']) && ($issue = WorkspaceSettings::issue($missing, $config['default_dashboard_mini_ticket'] ?? null)) !== null) {
            $issues['workspace'] = $issue;
        }
        if (isset($keys['mailer']) && $missing('mailer')) {
            $issues['mailer'] = 'profiles';
        }
        if (isset($keys['knowledge']) && ($issue = KnowledgeSettings::issue($missing)) !== null) {
            $issues['knowledge'] = $issue;
        }
        if (isset($keys['notifications'])) {
            $central ??= ProfileSelection::profiles();
            if (($issue = NotificationSettings::issue($central)) !== null) {
                $issues['notifications'] = $issue;
            }
        }
        return $issues;
    }

    // External profile/template changes bypass the settings form. Fail closed even
    // during a concurrent edit; only persist after rechecking under the writer lock.
    /** @return array{array, array} Selected modules and the settings used to validate them. */
    private static function checked(?string $only = null): array
    {
        // Avoid loading the branding image for individual access checks.
        $config = $only === null || $only === 'interface' ? self::configuration()
            : Config::getConfigurationValues(self::CONTEXT, ['modules', $only === 'notifications' ? 'notifications' : 'workspace']);
        $selected = self::selected($config);
        $keys = array_filter($selected);
        if ($only !== null) {
            $keys = array_intersect_key($keys, [$only => true]);
        }
        $issues = $keys ? self::issues($config, $keys) : [];
        if (!$issues) {
            return [$selected, $config];
        }
        global $DB;
        if (!$DB->getLock('superpowers.settings')) {
            return [array_fill_keys(array_keys($issues), false) + $selected, $config];
        }
        try {
            $config = self::configuration();
            return [self::disableIncomplete($config), $config];
        } finally {
            $DB->releaseLock('superpowers.settings');
        }
    }

    private static function disableIncomplete(array $config): array
    {
        $selected = self::selected($config);
        $issues = self::issues($config, array_filter($selected));
        if ($issues) {
            $selected = array_replace($selected, array_fill_keys(array_keys($issues), false));
            self::store($selected);
        }
        return $selected;
    }

    // Refuse stale forms, including edits made in another tab to the same JSON document.
    public static function revision(?array $config = null): string
    {
        $config ??= self::configuration();
        return hash('sha256', serialize([$config['modules'] ?? '', $config['workspace'] ?? '', $config['notifications'] ?? '', $config['branding'] ?? '']));
    }

    private static function configuration(): array
    {
        return Config::getConfigurationValues(self::CONTEXT, ['modules', 'workspace', 'notifications', 'branding']);
    }

    // Read the revision and form data in one SELECT, replacing any earlier hook caches.
    public static function formSnapshot(): array
    {
        $config = self::configuration();
        $settings = self::selected($config);
        $issues = self::issues($config, $settings);
        $settings = array_replace($settings, array_fill_keys(array_keys($issues), false));
        return ['revision' => self::revision($config), 'settings' => $settings, 'issues' => $issues, 'branding' => Branding::read($config)];
    }

    // Only a switch from GLPI standard to a module feature signals activation.
    // Profile repairs, secondary options and delivery settings never do.
    private static function features(string $section, array $config): array
    {
        SettingsSnapshot::load($config);
        return array_filter(match ($section) {
            'overview' => [
                'overview' => WorkspaceSettings::get('overview') === '1',
                'mini' => WorkspaceSettings::miniEnabled(),
            ],
            'details' => ['details' => WorkspaceSettings::get('details') === '1'],
            'layout' => ['navigation' => WorkspaceSettings::effective('navigation') === '1'],
            'start' => [
                'landing' => WorkspaceSettings::effective('landing') === '1',
                'logo' => WorkspaceSettings::effective('logo') === 'tickets',
            ],
            'branding' => ['branding' => Branding::configured($config)],
            'knowledge' => ['article_view' => WorkspaceSettings::get(KnowledgeSettings::VIEW) !== '0'],
            default => [],
        });
    }

    public static function save(string $section, array $input): array
    {
        if (($input['complete'] ?? '') !== '1' || self::conflict()) {
            throw new InvalidArgumentException();
        }
        return SettingsWriter::write($input, self::configuration(...), self::revision(...), static function (array $config) use ($section, $input): array {
            $original = null;
            NotificationSettings::loadSnapshot($config);
            $selected = self::disableIncomplete($config);
            $previous = self::features($section, $config);
            // Validate the proposed snapshot before writing plugin or GLPI defaults.
            $guard = static function (array $changes, ?string $reset = null) use ($config, $selected, $input): void {
                $issues = self::issues($changes + $config, array_filter($selected));
                // A shutdown takes priority over a feature-only reset in the dialog.
                $confirmation = array_key_first($issues) ?? $reset;
                if ($confirmation !== null && ($input['confirm_disable'] ?? '') !== $confirmation) {
                    throw new InvalidArgumentException('confirm:' . $confirmation);
                }
            };
            if ($section === 'toggle') {
                self::toggle($input['module'] ?? '', $input['enabled'] ?? '');
            } elseif ($section === 'branding') {
                Branding::save($input, $guard);
            } elseif ($section === 'notifications') {
                NotificationSettings::save([
                    'notifications' => $selected['notifications'] && !empty($input['recipients']) ? '1' : '0',
                    'agent_profiles' => $input['recipients'] ?? [],
                    'templates' => $input['templates'] ?? null,
                ], $guard);
            } else {
                $original = SettingsSections::save($section, $input, $guard);
            }
            $updated = self::configuration();
            self::disableIncomplete($updated);
            $module = match ($section) {
                'overview', 'details' => 'workspace',
                'layout', 'start', 'branding' => 'interface',
                'knowledge' => 'knowledge',
                default => null,
            };
            if ($module !== null && !$selected[$module]
                && array_diff_key(self::features($section, $updated), $previous)
                && !self::issues($updated, [$module => true])) {
                self::toggle($module, '1');
            }
            $revision = self::revision();
            return ['revision' => $revision, 'original' => $original];
        }, static function (array $config): void {
            SettingsSnapshot::load($config);
            NotificationSettings::loadSnapshot($config);
            self::$formLegacyNavigation = self::selected($config)['navigation'];
        });
    }

    private static function toggle(mixed $key, mixed $enabled): void
    {
        if (!in_array($key, ['interface', 'workspace', 'mailer', 'notifications', 'knowledge', 'rules', 'spam', 'performance'], true) || !in_array($enabled, ['0', '1'], true)) {
            throw new InvalidArgumentException();
        }
        $selected = self::selected();
        if ($key === 'spam' && !Spam\Access::administrator()) {
            throw new InvalidArgumentException();
        }
        if ($enabled === '1' && self::issues(self::configuration(), [$key => true])) {
            throw new InvalidArgumentException('incomplete');
        }
        if ($key === 'spam' && $selected[$key] !== ($enabled === '1')) {
            if ($enabled === '0' && Spam\Receiver::pending()) {
                throw new InvalidArgumentException('receivers');
            }
            // SettingsWriter owns the outer transaction, including the subsequent config write.
            Ledger::write(static function (Ledger $journal) use ($selected, $enabled): void {
                $journal->append('toggle', (int) Session::getLoginUserID(), (int) Session::getActiveEntity(), 0,
                    ['from' => $selected['spam'], 'to' => $enabled === '1']);
            });
        }
        $selected[$key] = $enabled === '1';
        if ($key === 'notifications') {
            $profiles = explode(',', NotificationSettings::get('agent_profiles'));
            NotificationSettings::save([
                'notifications' => $enabled,
                'agent_profiles' => array_intersect($profiles, array_keys(NotificationSettings::profiles())),
            ]);
        } elseif ($key === 'knowledge') {
            KnowledgeSettings::save(['knowledge' => $enabled]);
        }
        self::store($selected);
    }

    private static function store(array $selected): void
    {
        $json = json_encode($selected, JSON_THROW_ON_ERROR);
        Config::setConfigurationValues(self::CONTEXT, ['modules' => $json]);
        if (self::selected() !== $selected) {
            throw new \RuntimeException('Module settings not saved');
        }
    }
}
