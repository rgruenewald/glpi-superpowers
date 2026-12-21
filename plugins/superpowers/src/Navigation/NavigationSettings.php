<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Navigation;

use GlpiPlugin\Superpowers\Branding;
use GlpiPlugin\Superpowers\Navigation;
use GlpiPlugin\Superpowers\WorkspaceSettings;
use InvalidArgumentException;

final class NavigationSettings
{
    public static function issue(array $config, callable $missing): ?string
    {
        $features = array_filter([
            'navigation' => WorkspaceSettings::effective('navigation') === '1',
            'landing' => WorkspaceSettings::effective('landing') === '1',
            'logo' => WorkspaceSettings::effective('logo') === 'tickets',
        ]);
        if (!$features && !Branding::configured($config)) {
            return 'features';
        } elseif (array_filter(array_keys($features), $missing)) {
            return 'profiles';
        }
        return null;
    }

    private const SHORTCUTS = ['tickets', 'knowledge', 'overview', 'help'];

    public static function headerMode(): string
    {
        if (WorkspaceSettings::effective('navigation') !== '1') {
            return 'standard';
        }
        return WorkspaceSettings::get('compact_header') === '0' ? 'expanded' : 'compact';
    }

    public static function shortcuts(): array
    {
        return match ($stored = WorkspaceSettings::get('shortcuts')) {
            '' => self::SHORTCUTS,
            'none' => [],
            default => explode(',', $stored),
        };
    }

    /** Match only menu destinations from the current session, never persist URLs or user-specific labels. */
    private static function saveMenu(array &$values, array $input): void
    {
        $source = $input['menu_source'];
        $mode = $input['header_mode'] ?? '';
        if (!in_array($source, ['custom', 'standard'], true) || !in_array($mode, ['compact', 'expanded'], true)) {
            throw new InvalidArgumentException();
        }
        $values['navigation'] = $source === 'custom' ? '1' : '0';
        if ($source === 'standard') {
            return;
        }
        $values['compact_header'] = $mode === 'compact' ? '1' : '0';
        if (!array_key_exists('menu_items', $input)) {
            return;
        }
        $raw = $input['menu_items'];
        if (!is_string($raw) || strlen($raw) > 12000) {
            throw new InvalidArgumentException();
        }
        $items = $raw === '' ? [] : explode(',', $raw);
        $allowed = self::SHORTCUTS;
        // Modules::save invalidates glpimenu after each write, even on consecutive inline saves.
        foreach (\Html::generateMenuSession() as $group) {
            $pages = [$group['default_dashboard'] ?? '', $group['default'] ?? ''];
            foreach ($group['content'] ?? [] as $item) {
                $pages[] = $item['page'] ?? '';
            }
            foreach ($pages as $page) {
                if (is_string($page) && $page !== '' && !in_array($page, ['/front/ticket.php', '/front/knowbaseitem.php'], true)) {
                    $allowed[] = 'm' . hash('fnv1a64', '/' . ltrim($page, '/'));
                }
            }
        }
        $unavailable = array_diff(self::shortcuts(), $allowed);
        if ($items !== array_unique($items) || array_diff($items, $allowed, $unavailable)
            || array_diff($unavailable, $items)) {
            throw new InvalidArgumentException();
        }
        $values['shortcuts'] = $raw === '' ? 'none' : $raw;
    }

    public static function apply(string $section, array &$values, array $input): void
    {
        $checked = static fn(string $key): string => ($input[$key] ?? '') === '1' ? '1' : '0';
        if ($section === 'layout') {
            // Keep the existing keys so older layouts and the saved profile selection survive.
            if (array_key_exists('menu_source', $input)) {
                self::saveMenu($values, $input);
            } elseif (array_key_exists('header_mode', $input)) {
                [$values['navigation'], $values['compact_header']] = match ($input['header_mode']) {
                    'compact' => ['1', '1'],
                    'expanded' => ['1', '0'],
                    'standard' => ['0', '0'],
                    default => throw new InvalidArgumentException(),
                };
            } else {
                $values['navigation'] = $checked('navigation');
                if (isset($input['compact_header'])) {
                    if (!in_array($input['compact_header'], ['0', '1'], true)) {
                        throw new InvalidArgumentException();
                    }
                    $values['compact_header'] = $input['compact_header'];
                }
            }
            $values['layout_saved'] = '1';
            if (!isset($input['menu_source']) && ($input['header_mode'] ?? '') !== 'standard' && ($input['edit_shortcuts'] ?? '') === '1') {
                $links = $input['shortcuts'] ?? [];
                if (!is_array($links) || !array_is_list($links) || count($links) > count(self::SHORTCUTS)) {
                    throw new InvalidArgumentException();
                }
                foreach ($links as $link) {
                    if (!in_array($link, self::SHORTCUTS, true)) {
                        throw new InvalidArgumentException();
                    }
                }
                $values['shortcuts'] = $links ? implode(',', array_unique($links)) : 'none';
            }
        } elseif ($section === 'start') {
            $values['logo'] = ($input['logo'] ?? '') === 'tickets' ? 'tickets' : 'default';
            $values['landing'] = $checked('landing');
            $values['start_saved'] = '1';
            if ($values['landing'] === '1' && isset($input['landing_id'])) {
                $choice = $input['landing_id'];
                if (!is_string($choice) && !is_int($choice)) {
                    throw new InvalidArgumentException('ids');
                }
                $choice = (string) $choice;
                if ($choice !== '0' && $choice !== Navigation::landingChoice()) {
                    $groups = Navigation::landingGroups(WorkspaceSettings::sharedSearches(), '');
                    if (!array_filter($groups, static fn($group) => isset($group['options'][$choice]))) {
                        throw new InvalidArgumentException('ids');
                    }
                }
                $values['landing_preset'] = str_starts_with($choice, 'preset:') ? substr($choice, 7) : '';
                $searches = WorkspaceSettings::storedSearches();
                $searches['landing'] = (int) $choice;
                $values['searches'] = WorkspaceSettings::searches(json_encode($searches, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE));
            }
        }
    }
}
