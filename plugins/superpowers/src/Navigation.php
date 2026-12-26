<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Glpi\Plugin\Hooks;
use SavedSearch;
use SavedSearch_User;
use Session;
use Ticket;

final class Navigation
{
    private static function mailAction(): array
    {
        $page = basename((string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH));
        if (!in_array($page, ['ticket.php', 'ticket.form.php'], true)
            || !Ticket::canCreate() || !Modules::enabled('mailer')
            || !\PluginSuperpowersProactive::canUse((int) ($_SESSION['glpiactive_entity'] ?? 0))) {
            return [];
        }
        return [
            'data-mail' => \PluginSuperpowersConfig::getWebDir() . '/front/new.php',
            'data-exclusive' => \PluginSuperpowersCreation::exclusive() ? '1' : '0',
        ];
    }

    public static function register(): void
    {
        global $CFG_GLPI, $PLUGIN_HOOKS;

        if (!Session::getLoginUserID() || Session::getCurrentInterface() !== 'central' || !Ticket::canView()) {
            return;
        }

        $path = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
        $front = rtrim($CFG_GLPI['root_doc'], '/') . '/front/';
        if (WorkspaceSettings::effective('logo') === 'tickets' && WorkspaceSettings::allows('logo')) {
            $PLUGIN_HOOKS[Hooks::ADD_JAVASCRIPT]['superpowers'][] = 'js/logo.js';
        }
        if (WorkspaceSettings::enabled('navigation')) {
            $PLUGIN_HOOKS[Hooks::ADD_HEADER_TAG]['superpowers'][] = [
                'tag' => 'meta',
                'properties' => ['name' => 'sp-shortcuts', 'content' => WorkspaceSettings::get('shortcuts')],
            ];
            $PLUGIN_HOOKS[Hooks::ADD_CSS]['superpowers'][] = 'css/navigation.css';
            $PLUGIN_HOOKS[Hooks::ADD_JAVASCRIPT]['superpowers'][] = 'js/navigation.js';
            $PLUGIN_HOOKS[Hooks::ADD_HEADER_TAG]['superpowers'][] = [
                'tag' => 'meta',
                'properties' => ['name' => 'superpowers-header', 'content' => Ticket::canCreate() ? 'create' : 'view']
                    + ['data-mode' => WorkspaceSettings::get('compact_header') === '0' ? 'expanded' : 'compact']
                    + self::mailAction(),
            ];
            $PLUGIN_HOOKS[Hooks::ADD_CSS]['superpowers'][] = 'css/header.css';
            $PLUGIN_HOOKS[Hooks::ADD_JAVASCRIPT]['superpowers'][] = 'js/header.js';
        }
        if ($path === $front . 'central.php' && WorkspaceSettings::effective('landing') === '1'
            && WorkspaceSettings::allows('landing')) {
            $PLUGIN_HOOKS[Hooks::POST_INIT]['superpowers'] = [self::class, 'land'];
        }
    }

    private static function positiveId(mixed $value): int
    {
        if (!is_int($value) && !is_string($value)) {
            return 0;
        }
        return (int) filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    }

    public static function searches(): array
    {
        return WorkspaceSettings::storedSearches();
    }

    public static function landingChoice(): string
    {
        $preset = WorkspaceSettings::get('landing_preset');
        return $preset !== '' ? 'preset:' . $preset : (string) (self::searches()['landing'] ?? 0);
    }

    // Only shared searches can be a module default. Match sidebar order, including
    // optional built-in filters, without exposing personal bookmarks.
    public static function landingGroups(array $shared, string $others): array
    {
        $catalog = StandardFilters::catalog(self::searches()['groups'] ?? []);
        foreach ($catalog['hiddenSearches'] as $id) {
            unset($shared[$id]);
        }
        $groups = [];
        foreach (array_merge($catalog['standardGroups'], $catalog['groups']) as $group) {
            $options = [];
            foreach ($group['presets'] ?? [] as $key) {
                $filter = $catalog['standards'][$key];
                $id = $filter['saved'];
                if ($id !== null && isset($shared[$id])) {
                    $options[$id] = $filter['label'];
                    unset($shared[$id]);
                } else {
                    $options['preset:' . $key] = $filter['label'];
                }
            }
            foreach ($group['ids'] as $id) {
                if (isset($shared[$id])) {
                    $options[$id] = $shared[$id];
                    unset($shared[$id]);
                }
            }
            $groups[] = ['label' => $group['label'], 'options' => $options];
        }
        $groups[] = ['label' => $others, 'options' => $shared];
        return array_values(array_filter($groups, static fn($group) => $group['options'] !== []));
    }

    // Registered only on the central landing page. Never intercept forms or deep links.
    public static function land(): void
    {
        if (Modules::enabled('mailer')) {
            plugin_superpowers_post_init();
        }
        $url = self::landingUrl();
        if ($url !== null) {
            // POST_INIT runs before the HTTP kernel can catch Html::redirect().
            header('Location: ' . $url, true, 302);
            exit;
        }
    }

    public static function landingUrl(): ?string
    {
        global $CFG_GLPI;

        if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET' || $_GET || !empty($_SESSION['ticketworkspace_landed'])) {
            return null;
        }
        $target = '/front/ticket.php';
        // GLPI returns the saved parameters without checking current access.
        $personal = SavedSearch_User::getDefault(Session::getLoginUserID(), Ticket::class);
        $personalId = self::positiveId($personal['savedsearches_id'] ?? null);
        $ids = [$personalId, self::positiveId(self::searches()['landing'] ?? null)];
        foreach (array_unique(array_filter($ids)) as $id) {
            $search = new SavedSearch();
            // A shared module default may have become private since configuration.
            if ($search->can($id, READ) && $search->fields['itemtype'] === Ticket::class
                && ($id === $personalId || (int) ($search->fields['is_private'] ?? 1) === 0)) {
                $target = '/front/savedsearch.php?action=load&id=' . $id;
                break;
            }
        }
        $preset = WorkspaceSettings::get('landing_preset');
        if ($target === '/front/ticket.php' && $preset !== '' && class_exists(StandardFilters::class)) {
            $filter = StandardFilters::available([])[$preset] ?? null;
            if ($filter) {
                $target .= '?reset=reset&' . http_build_query($filter['query']);
            }
        }
        if ($personal && str_starts_with($target, '/front/ticket.php')) {
            // GLPI merges the personal defaults even on reset. Supply explicit ticket
            // criteria and clear the saved-search marker when the default was denied.
            if ($target === '/front/ticket.php') {
                $target .= '?reset=reset&' . http_build_query(Ticket::getDefaultSearchRequest());
            }
            $target .= '&savedsearches_id=0&is_deleted=0&as_map=0&start=0';
        }
        $_SESSION['ticketworkspace_landed'] = true;
        return rtrim($CFG_GLPI['root_doc'], '/') . $target;
    }

}
