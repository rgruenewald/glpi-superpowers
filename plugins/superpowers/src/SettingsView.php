<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Session;

final class SettingsView
{
    private Audience $audience;
    private string $locale;

    /** A null submission shows saved values, including after a stale or profile-only POST. */
    public function __construct(private readonly ?array $submission)
    {
        $this->audience = new Audience();
        $this->locale = Language::current();
    }

    public static function hiddenFields(array $values, string $prefix = ''): array
    {
        $fields = [];
        foreach ($values as $key => $value) {
            $name = $prefix === '' ? (string) $key : $prefix . '[' . $key . ']';
            if (is_array($value)) {
                array_push($fields, ...self::hiddenFields($value, $name));
            } else {
                $fields[] = ['name' => $name, 'value' => $value];
            }
        }
        return $fields;
    }

    public function detail(string $page, string $action, string $revision, array $brand): array
    {
        $data = match ($page) {
            'overview', 'details' => $this->workspace($page),
            'layout' => $this->layout(),
            'branding' => $this->branding($brand),
            'start' => $this->start(),
            'notifications' => $this->notifications(),
            'knowledge' => [
                'reader' => KnowledgeSettings::options($this->submission),
                'articleView' => $this->value('article_view') === '0' ? '0' : '1',
                'panels' => ['knowledge' => $this->panel('knowledge', __('Knowledge base', 'superpowers'), 'article_view')],
            ],
            'performance' => [
                'options' => Performance::options($this->submission),
                'checks' => PerformanceCheck::read(),
            ],
            'rules' => TicketRuleSettings::form($this->submission),
            'mailer' => [],
        };
        // Render external form owners only after all panels have registered their features.
        return $data + [
            'imageBase' => $GLOBALS['CFG_GLPI']['root_doc'] . '/plugins/superpowers/img/',
            'locale' => $this->locale,
            'standard' => __('GLPI standard', 'superpowers'),
            'autosave' => $page !== 'mailer',
            'csrf' => $page !== 'mailer' ? Session::getNewCSRFToken() : null,
            'audienceForms' => self::capture(function () use ($action, $revision): void {
                $this->audience->forms($action, $revision);
            }),
        ];
    }

    /** Only the existing, self-escaping PHP renderers supply raw HTML to Twig. */
    private static function capture(callable $render): string
    {
        ob_start();
        try {
            $render();
            return (string) ob_get_contents();
        } finally {
            ob_end_clean();
        }
    }

    private function panel(string $feature, string $title, string $depends): string
    {
        return self::capture(function () use ($feature, $title, $depends): void {
            $this->audience->panel($feature, $title, $depends, true);
        });
    }

    private function value(string $key): string
    {
        if ($this->submission !== null) {
            return is_string($this->submission[$key] ?? null) ? $this->submission[$key] : '';
        }
        return in_array($key, ['logo', 'landing'], true) ? WorkspaceSettings::effective($key) : WorkspaceSettings::get($key);
    }

    private function workspace(string $page): array
    {
        $data = [
            'enhanced' => $this->value($page) === '1',
            'panels' => [$page => $this->panel($page, 'Ticket Workspace', $page)],
        ];
        if ($page === 'overview') {
            return $data + $this->overview();
        }
        $profiles = WorkspaceSettings::profiles();
        $transfer = isset($this->submission['transfer_present'])
            ? (array) ($this->submission['transfer_profiles'] ?? []) : explode(',', WorkspaceSettings::get('transfer_profiles'));
        return $data + [
            'profiles' => $profiles,
            'forwardedRequester' => $this->value('forwarded_requester') === '1',
            'transfer' => self::checkedProfiles($profiles, $transfer),
            'guides' => array_map(fn(string $locale) => $this->value('guide_' . substr($locale, 0, 2)), Language::CATALOGS),
            'detailSettings' => self::capture(function (): void {
                $posted = $this->submission !== null;
                $escape = static fn(string $text): string => htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
                require __DIR__ . '/../inc/detailsettings.php';
            }),
        ];
    }

    private static function checkedProfiles(array $profiles, array $selected): array
    {
        $checked = [];
        foreach (array_keys($profiles) as $id) {
            $checked[$id] = in_array((string) $id, $selected, true);
        }
        return $checked;
    }

    private function overview(): array
    {
        $dashboard = WorkspaceSettings::systemDefault('default_dashboard_mini_ticket');
        $groups = ['groups' => WorkspaceSettings::storedSearches()['groups'] ?? []];
        $sharedNames = WorkspaceSettings::sharedSearches();
        $matchingIds = StandardFilters::matchingIds();
        $editor = StandardFilters::editor() + [
            'matches' => StandardFilters::matches($matchingIds),
            'deletable' => SharedSearchRemoval::choices(names: $sharedNames, matchingIds: $matchingIds),
        ];
        $sidebar = [];
        foreach (['sidebar_compact', 'sidebar_tabs', 'sidebar_counts', 'sidebar_width', 'sidebar_visibility'] as $key) {
            $sidebar[$key] = $this->value($key) === '1';
        }
        return [
            'quick' => QuickSettings::form($this->submission),
            'sidebar' => $sidebar,
            'filter' => $this->value('sidebar_filter'),
            'dashboard' => $dashboard,
            'showMini' => $this->submission !== null ? $this->value('show_mini') : (WorkspaceSettings::miniEnabled($dashboard) ? '1' : '0'),
            'standards' => isset($this->submission['standards']) ? $this->value('standards') : WorkspaceSettings::get('standards'),
            'editor' => json_encode($editor, JSON_THROW_ON_ERROR),
            'searches' => json_encode((object) $sharedNames, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE),
            'groups' => $this->submission !== null ? $this->value('searches') : json_encode($groups, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE),
        ];
    }

    private function layout(): array
    {
        $layout = WorkspaceSettings::systemDefault('page_layout');
        $posted = $this->submission !== null;
        return [
            'layout' => $layout,
            'pageLayout' => $posted ? $this->value('page_layout') : $layout,
            'mode' => $posted ? $this->value('header_mode') : (WorkspaceSettings::get('compact_header') === '0' ? 'expanded' : 'compact'),
            'source' => $posted ? $this->value('menu_source') : (WorkspaceSettings::effective('navigation') === '1' ? 'custom' : 'standard'),
            'shortcuts' => implode(',', WorkspaceSettings::shortcuts()),
            'panels' => ['navigation' => $this->panel('navigation', __('Header & navigation', 'superpowers'), 'menu_source')],
        ];
    }

    private function branding(array $brand): array
    {
        $demoTickets = [
            [1084, __('Set up VPN access', 'superpowers'), 'Mia Berger', 'new', '09:42'],
            [1083, __('Reception printer offline', 'superpowers'), 'Alex Roth', 'active', '09:28'],
            [1082, __('Project folder access', 'superpowers'), 'Kim Weber', 'waiting', '09:15'],
            [1081, __('Laptop for new workstation', 'superpowers'), 'Sam Koch', 'active', '08:53'],
            [1080, __('Calendar not syncing', 'superpowers'), 'Robin Wolf', 'new', '08:36'],
        ];
        $demoStatus = [
            'new' => __('New', 'superpowers'),
            'active' => __('In progress', 'superpowers'),
            'waiting' => __('Pending', 'superpowers'),
        ];
        $defaults = [
            'light' => ['#2f3f64', '#f4f6fa', '#fec95c', '#fec95c', '#f5f7fb'],
            'dark' => ['#162236', '#f4f6fa', '#fec95c', '#fec95c', '#111827'],
        ];
        $colorNames = [
            __('Menu', 'superpowers'),
            __('Text and icons', 'superpowers'),
            __('Buttons', 'superpowers'),
            __('Active items', 'superpowers'),
            __('Workspace background', 'superpowers'),
        ];
        $palettes = $colors = $presets = [];
        foreach (Branding::palettes() as $mode => $themes) {
            $colors[$mode] = $brand[$mode . '_colors'] ?? array_combine(Branding::COLORS, $defaults[$mode]);
            $palettes[$mode] = ['default' => 'GLPI', 'custom' => __('Custom colors', 'superpowers')] + $themes;
            foreach (array_keys($palettes[$mode]) as $key) {
                if ($preset = Branding::preset($mode, $key)) {
                    $presets[$mode][$key] = json_encode($preset, JSON_THROW_ON_ERROR);
                }
            }
        }
        return compact('brand', 'demoTickets', 'demoStatus', 'colorNames', 'colors', 'palettes', 'presets') + [
            'shapes' => Branding::SHAPES,
            'colorKeys' => Branding::COLORS,
            'standardLogo' => $GLOBALS['CFG_GLPI']['root_doc'] . '/pics/logos/logo-GLPI-100-white.png',
        ];
    }

    private function start(): array
    {
        $searches = WorkspaceSettings::sharedSearches();
        $landing = is_string($this->submission['landing_id'] ?? null) ? $this->submission['landing_id'] : Navigation::landingChoice();
        $groups = Navigation::landingGroups($searches, __('Other searches', 'superpowers'));
        $base = [0 => __('Ticket overview', 'superpowers')];
        $selection = $base[$landing] ?? null;
        foreach ($groups as $group) {
            if (isset($group['options'][$landing])) {
                $selection = $group['label'] . ' · ' . $group['options'][$landing];
            }
        }
        if ($selection === null) {
            $selection = $base[$landing] = __('Keep current selection', 'superpowers');
        }
        array_unshift($groups, ['label' => '', 'options' => $base]);
        return compact('groups', 'landing', 'selection') + [
            'logo' => $this->value('logo') === 'tickets' ? 'tickets' : 'default',
            'landingEnabled' => $this->value('landing') === '1' ? '1' : '0',
            'compact' => WorkspaceSettings::get('sidebar_compact') === '1',
            'panels' => [
                'logo' => $this->panel('logo', __('Logo destination', 'superpowers'), 'logo'),
                'landing' => $this->panel('landing', __('Start page', 'superpowers'), 'landing'),
            ],
        ];
    }

    private function notifications(): array
    {
        $profiles = WorkspaceSettings::profiles();
        $recipients = $this->submission !== null ? (array) ($this->submission['recipients'] ?? [])
            : explode(',', NotificationSettings::get('agent_profiles'));
        $selected = self::checkedProfiles($profiles, $recipients);
        $events = [
            'notify_new' => ['ticket', __('New tickets', 'superpowers'), __('Someone else creates a ticket in your entity.', 'superpowers')],
            'notify_unassigned' => ['messages', __('Replies to unassigned tickets', 'superpowers'), __('Someone outside the support team posts a public reply before the ticket is assigned to a user.', 'superpowers')],
            'notify_assigned' => ['message-reply', __('Replies to my tickets', 'superpowers'), __('Someone outside the support team posts a public reply to a ticket assigned to you.', 'superpowers')],
            'notify_assignment' => ['user-check', __('Assignments to me', 'superpowers'), __('Someone else assigns a ticket to you.', 'superpowers')],
        ];
        $templates = AgentTemplates::choices();
        $defaults = null;
        $selections = [];
        foreach (array_keys($events) as $key) {
            $id = $this->submission['templates'][$key] ?? null;
            $selections[$key] = is_string($id) && isset($templates[$id]) ? (int) $id : AgentTemplates::selected($key, $defaults);
        }
        return compact('profiles', 'events', 'selections', 'templates') + [
            'recipientCount' => count(array_filter($selected)),
            'selected' => $selected,
            'editUrl' => $GLOBALS['CFG_GLPI']['root_doc'] . '/front/notificationtemplate.form.php?forcetab=NotificationTemplateTranslation%241&id=',
        ];
    }
}
