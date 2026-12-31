<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Core\Integration;

use GlpiPlugin\Superpowers\Language;
use Session;

final class PageAssets
{
    public static function administration(string $path): bool
    {
        global $PLUGIN_HOOKS;
        $layoutEditor = false;
        if (Session::haveRight('config', UPDATE)) {
            $PLUGIN_HOOKS['config_page']['superpowers'] = 'front/config.php';
            if (str_ends_with($path, '/front/marketplace.php')) {
                $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/marketplace.js';
            }
            if (str_ends_with($path, '/superpowers/front/config.php')) {
                $PLUGIN_HOOKS['add_css']['superpowers'][] = 'css/tiles.css';
                $layoutEditor = ($_GET['section'] ?? '') === 'navigation' && ($_GET['tab'] ?? 'layout') === 'layout';
                if (($_GET['tab'] ?? '') === 'branding') {
                    $PLUGIN_HOOKS['add_css']['superpowers'][] = 'css/brand-editor.css';
                    $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/brand-editor.js';
                }
                $PLUGIN_HOOKS['add_css']['superpowers'][] = 'css/modules.css';
                $section = $_GET['section'] ?? '';
                $legacySearches = $section === 'searches' && ($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST';
                if (($section === 'workspace' || $legacySearches) && ($_GET['tab'] ?? 'overview') === 'overview') {
                    $PLUGIN_HOOKS['add_css']['superpowers'][] = 'css/search-groups.css';
                    $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/search-groups.js';
                }
                $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/modules.js';
                $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/autosave.js';
            }
        }
        return $layoutEditor;
    }

    // The controller resolves legacy links to the same tab before rendering.
    public static function detailSettings(): void
    {
        global $PLUGIN_HOOKS;
        $PLUGIN_HOOKS['add_css']['superpowers'][] = 'css/detail-settings.css?rev='
            . hash_file('sha256', dirname(__DIR__, 3) . '/public/css/detail-settings.css');
        $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/detail-settings.js';
    }

    public static function preloadWorkspace(): void
    {
        global $PLUGIN_HOOKS;
        $scripts = $PLUGIN_HOOKS['add_javascript']['superpowers'] ?? [];
        foreach (['js/workspace/search.js', 'js/workspace/fields.js'] as $script) {
            if (in_array($script, $scripts, true)) {
                self::preload($script, '');
            }
        }
    }

    private static function preload(string $script, string $suffix): void
    {
        global $PLUGIN_HOOKS;
        $root = rtrim($GLOBALS['CFG_GLPI']['root_doc'] ?? '', '/');
        $version = \Glpi\Toolbox\FrontEnd::getVersionCacheKey(PLUGIN_SUPERPOWERS_VERSION);
        $PLUGIN_HOOKS['add_header_tag' . $suffix]['superpowers'][] = [
            'tag' => 'link',
            'properties' => ['rel' => 'preload', 'as' => 'script', 'href' => "$root/plugins/superpowers/$script?v=$version"],
        ];
    }

    public static function finish(bool $layoutEditor): void
    {
        global $PLUGIN_HOOKS;
        // GLPI's version key stays constant between releases. Keep clients in
        // sync with server contracts, including confirmations and reply tokens.
        foreach ($PLUGIN_HOOKS['add_javascript']['superpowers'] ?? [] as $index => $script) {
            if (in_array($script, ['js/modules.js', 'js/brand-editor.js', 'js/autosave.js', 'public/js/autosave.js', 'public/js/settings.js', 'public/js/compose-attachments.js', 'public/js/ticket-timeline.js', 'js/workspace/editor.js'], true)) {
                $revision = hash_file('sha256', dirname(__DIR__, 3) . '/public/' . preg_replace('~^public/~', '', $script));
                $PLUGIN_HOOKS['add_javascript']['superpowers'][$index] = $script . '?rev=' . $revision;
            }
        }
        // GLPI emits plugin scripts at the end of the body. Start fetching only
        // the registered visual enhancements with the page's stylesheets.
        foreach (['', '_anonymous_page'] as $suffix) {
            foreach ($PLUGIN_HOOKS['add_javascript' . $suffix]['superpowers'] ?? [] as $script) {
                if (!in_array($script, ['js/navigation.js', 'js/header.js', 'js/overview.js', 'js/details.js', 'js/branding.js'], true)) {
                    continue;
                }
                self::preload($script, $suffix);
            }
        }
        // The editor also needs the native menu when the module or the current profile is disabled.
        if ($layoutEditor) {
            if (!in_array('js/navigation.js', $PLUGIN_HOOKS['add_javascript']['superpowers'] ?? [], true)) {
                $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/navigation.js';
            }
            $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/menu-editor.js';
        }
        // GLPI fetches its own JS dictionaries asynchronously. Our scripts also
        // render before DOM ready, so load the selected compiled subset first.
        $language = Language::current();
        if ($language === 'en') {
            return;
        }
        $scripts = $PLUGIN_HOOKS['add_javascript']['superpowers'] ?? [];
        if (array_diff($scripts, [
            'js/performance-dashboard.js', 'js/performance-timing.js',
            'js/logo.js', 'js/branding.js', 'js/knowledge.js',
        ])) {
            $file = "js/locales/$language.js";
            $revision = hash_file('sha256', dirname(__DIR__, 3) . '/public/' . $file);
            array_unshift($PLUGIN_HOOKS['add_javascript']['superpowers'], "$file?rev=$revision");
        } elseif (($index = array_search('js/knowledge.js', $scripts, true)) !== false) {
            // Older cached readers rely on the dictionary for locale-aware sorting.
            $PLUGIN_HOOKS['add_javascript']['superpowers'][$index] .= '?rev='
                . hash_file('sha256', dirname(__DIR__, 3) . '/public/js/knowledge.js');
        }
    }
}
