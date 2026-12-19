<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Config;
use InvalidArgumentException;
use Plugin;
use Throwable;

final class Modules
{
    // Keep the six legacy feature flags for lossless upgrades. The UI has one master for navigation and appearance.
    public const KEYS = ['appearance', 'navigation', 'workspace', 'mailer', 'notifications', 'knowledge'];
    public const CONTEXT = 'plugin:superpowers';
    private const PREDECESSORS = ['ticketmailer', 'ticketboard', 'agentnotifications', 'ticketworkspace', 'knowledgebase'];

    private static ?array $registration = null;
    private static ?bool $formLegacyNavigation = null;

    public static function register(callable $register): void
    {
        $active = self::registrationConflict() ? [] : self::checked();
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
            $register($active);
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
        return self::active($key) && ($key !== 'mailer' || WorkspaceSettings::allows('mailer'));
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
        $selected = self::checked($key);
        return $selected[$key] ?? false;
    }

    // Validate the module as a whole, not the current user's access to it.
    private static function issues(array $config, array $keys): array
    {
        if (isset($keys['interface']) || isset($keys['workspace']) || isset($keys['knowledge']) || isset($keys['mailer'])) {
            WorkspaceSettings::loadSnapshot($config);
        }
        if (isset($keys['notifications'])) {
            NotificationSettings::loadSnapshot($config);
        }
        self::$formLegacyNavigation = self::selected($config)['navigation'];
        $issues = [];
        $central = null;
        $missing = static function (string $feature) use (&$central): bool {
            $selection = WorkspaceSettings::audience($feature);
            if ($selection === null) {
                return false; // Unrestricted, not an empty allow-list.
            }
            $profiles = $feature === 'knowledge' ? WorkspaceSettings::profiles('knowledge')
                : ($central ??= WorkspaceSettings::profiles());
            return !array_intersect_key($profiles, array_flip($selection));
        };
        if (isset($keys['interface'])) {
            $features = array_filter([
                'navigation' => WorkspaceSettings::effective('navigation') === '1',
                'landing' => WorkspaceSettings::effective('landing') === '1',
                'logo' => WorkspaceSettings::effective('logo') === 'tickets',
            ]);
            if (!$features && !Branding::configured($config)) {
                $issues['interface'] = 'features';
            } elseif (array_filter(array_keys($features), $missing)) {
                $issues['interface'] = 'profiles';
            }
        }
        if (isset($keys['workspace'])) {
            $views = array_filter(['overview', 'details'], static fn($view) => WorkspaceSettings::get($view) === '1');
            if (!$views) {
                $issues['workspace'] = 'views';
            } elseif (array_filter($views, $missing)) {
                $issues['workspace'] = 'profiles';
            }
        }
        if (isset($keys['mailer']) && $missing('mailer')) {
            $issues['mailer'] = 'profiles';
        }
        if (isset($keys['knowledge'])) {
            if (WorkspaceSettings::get('article_view') === '0') {
                $issues['knowledge'] = 'features';
            } elseif ($missing('knowledge')) {
                $issues['knowledge'] = 'profiles';
            }
        }
        if (isset($keys['notifications'])) {
            $central ??= WorkspaceSettings::profiles();
            if (!array_intersect(explode(',', NotificationSettings::get('agent_profiles')), array_keys($central))) {
                $issues['notifications'] = 'recipients';
            } elseif (!AgentTemplates::configured()) {
                $issues['notifications'] = 'templates';
            }
        }
        return $issues;
    }

    // External profile/template changes bypass the settings form. Fail closed even
    // during a concurrent edit; only persist after rechecking under the writer lock.
    private static function checked(?string $only = null): array
    {
        global $DB;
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
            return $selected;
        }
        if (!$DB->getLock('superpowers.settings')) {
            return array_fill_keys(array_keys($issues), false) + $selected;
        }
        try {
            return self::disableIncomplete(self::configuration());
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

    public static function save(string $section, array $input): array
    {
        global $DB;
        if (($input['complete'] ?? '') !== '1' || self::conflict()) {
            throw new InvalidArgumentException();
        }
        // Serialize even first-time writes, when no config row exists to lock yet.
        if (!$DB->getLock('superpowers.settings')) {
            throw new InvalidArgumentException('stale');
        }
        try {
            return self::saveLocked($section, $input);
        } finally {
            $DB->releaseLock('superpowers.settings');
        }
    }

    private static function saveLocked(string $section, array $input): array
    {
        global $DB;
        $DB->beginTransaction();
        try {
            $config = self::configuration();
            $original = null;
            if (($input['revision'] ?? null) !== self::revision($config)) {
                throw new InvalidArgumentException('stale');
            }
            NotificationSettings::loadSnapshot($config);
            $selected = self::disableIncomplete($config);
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
                $original = WorkspaceSettings::save($section, $input, $guard);
            }
            self::disableIncomplete(self::configuration());
            $revision = self::revision();
            $DB->commit();
            unset($_SESSION['glpimenu']);
            return ['revision' => $revision, 'original' => $original];
        } catch (Throwable $error) {
            $DB->rollBack();
            if (isset($config)) {
                WorkspaceSettings::loadSnapshot($config);
                NotificationSettings::loadSnapshot($config);
            }
            throw $error;
        }
    }

    private static function toggle(mixed $key, mixed $enabled): void
    {
        if (!in_array($key, ['interface', 'workspace', 'mailer', 'notifications', 'knowledge'], true) || !in_array($enabled, ['0', '1'], true)) {
            throw new InvalidArgumentException();
        }
        $selected = self::selected();
        if ($enabled === '1' && self::issues(self::configuration(), [$key => true])) {
            throw new InvalidArgumentException('incomplete');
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
