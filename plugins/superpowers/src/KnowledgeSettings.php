<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Config;
use GlpiPlugin\Superpowers\Core\Settings\SettingsSnapshot;
use GlpiPlugin\Superpowers\Core\Access\ProfileSelection;
use InvalidArgumentException;
use RuntimeException;

final class KnowledgeSettings
{
    public const CONTEXT = 'plugin:superpowers';

    public const VIEW = 'article_view';

    public static function apply(array &$values, array $input): void
    {
        if (!in_array($input[self::VIEW] ?? null, ['0', '1'], true)) {
            throw new InvalidArgumentException();
        }
        $values[self::VIEW] = $input[self::VIEW];
    }

    public static function issue(callable $missing): ?string
    {
        if ((SettingsSnapshot::values()[self::VIEW] ?? '1') === '0') {
            return 'features';
        }
        return $missing('knowledge') ? 'profiles' : null;
    }

    public static function register(string $path): void
    {
        global $PLUGIN_HOOKS;
        if (in_array(basename($path), ['knowbaseitem.form.php', 'helpdesk.faq.php'], true)
            && self::enabled('knowledge') && ProfileSelection::allows('knowledge')) {
            $PLUGIN_HOOKS['add_css']['superpowers'][] = 'css/knowledge.css';
            $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/knowledge.js';
            $labels = [
                'help' => __('What do you need help with?', 'superpowers'),
                'placeholder' => __('Search for a problem, term or error message', 'superpowers'),
                'favorites' => __('My favorites', 'superpowers'),
                'recent' => __('Recently opened', 'superpowers'),
                'browse' => __('Browse articles', 'superpowers'),
                'tree' => __('Article tree', 'superpowers'),
                'back' => __('Back to results', 'superpowers'),
                'preview' => __('Article preview', 'superpowers'),
                'open' => __('Open article', 'superpowers'),
                'more' => __('Show more', 'superpowers'),
                'empty' => __('No results. Try a shorter search term.', 'superpowers'),
                'error' => __('Search unavailable. Try again.', 'superpowers'),
                'close' => __('Close', 'superpowers'),
                'zoom' => __('Enlarge image', 'superpowers'),
                'files' => __('Documents and linked items', 'superpowers'),
                'results' => __('Search results', 'superpowers'),
                'search' => __('Search', 'superpowers'),
            ];
            // Separate tab-local navigation across logins, profiles and entity switches.
            $scope = hash('sha256', serialize([
                session_id(), $_SESSION['glpiID'] ?? null, $_SESSION['glpiactiveprofile']['id'] ?? null,
                $_SESSION['glpiactiveentities'] ?? [],
            ]));
            $PLUGIN_HOOKS['add_header_tag']['superpowers'][] = [
                'tag' => 'meta',
                'properties' => [
                    'name' => 'superpowers-knowledge',
                    'content' => json_encode(compact('labels', 'scope'), JSON_THROW_ON_ERROR),
                ],
            ];
        }
    }

    public static function get(string $key): string
    {
        $config = Config::getConfigurationValues(self::CONTEXT, ['knowledge']);
        $values = json_decode($config['knowledge'] ?? '{}', true);
        return is_string($values[$key] ?? null) ? $values[$key] : '';
    }

    public static function enabled(string $module): bool
    {
        return $module === 'knowledge' && self::get($module) === '1'
            && Modules::enabled('knowledge') && (SettingsSnapshot::values()[self::VIEW] ?? '1') !== '0';
    }

    public static function save(array $input): void
    {
        $knowledge = ($input['knowledge'] ?? '') === '1' ? '1' : '0';
        $json = json_encode(['knowledge' => $knowledge], JSON_THROW_ON_ERROR);
        Config::setConfigurationValues(self::CONTEXT, ['knowledge' => $json]);
        if (self::get('knowledge') !== $knowledge) {
            throw new RuntimeException('Knowledge Base settings not saved');
        }
    }
}
