<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use GlpiPlugin\Superpowers\Core\Settings\SettingsSnapshot;
use Session;

final class Performance
{
    public const IDLE_INTERVALS = ['15', '30', '60', '120'];

    public static function options(?array $submission = null): array
    {
        $stored = SettingsSnapshot::values()['performance'] ?? [];
        $idle = $submission === null ? ($stored['idle'] ?? '15') : ($submission['idle'] ?? '15');
        return [
            'idle' => in_array($idle, self::IDLE_INTERVALS, true) ? $idle : '15',
            'refresh' => $submission === null ? ($stored['refresh'] ?? true) === true : ($submission['refresh'] ?? '') === '1',
            'measure' => $submission === null ? ($stored['measure'] ?? false) === true : ($submission['measure'] ?? '') === '1',
        ];
    }

    public static function register(string $path): void
    {
        global $PLUGIN_HOOKS;
        if (!Session::getLoginUserID() || isset($_GET['embed'])
            || !preg_match('~/front/(central|ticket|ticket\.form|search|knowbaseitem|knowbaseitem\.form)\.php$~D', $path, $route)) {
            return;
        }
        $options = self::options();
        if ($options['refresh'] && in_array($route[1], ['central', 'ticket'], true)) {
            $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/performance-dashboard.js';
        }
        if ($options['measure']) {
            $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/performance-timing.js';
            if (Session::haveRight('config', UPDATE) && Session::haveRight('config', READ)) {
                $PLUGIN_HOOKS['add_header_tag']['superpowers'][] = [
                    'tag' => 'meta',
                    'properties' => [
                        'name' => 'superpowers-timing',
                        'content' => json_encode([
                            __('Page load', 'superpowers'),
                            __('First byte (including network and server):', 'superpowers'),
                            __('Load event finished:', 'superpowers'),
                            __('Resources recorded by the browser:', 'superpowers'),
                            __('Both times start at navigation. Do not add them. The resource count includes cached files and may be incomplete. These values do not show when the page became usable.', 'superpowers'),
                        ], JSON_THROW_ON_ERROR),
                    ],
                ];
            }
        }
    }
}
