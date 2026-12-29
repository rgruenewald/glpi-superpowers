<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Config;
use GlpiPlugin\Superpowers\Core\Settings\SettingsSnapshot;
use GlpiPlugin\Superpowers\Core\Access\ProfileSelection;
use InvalidArgumentException;
use RuntimeException;
use Session;

final class KnowledgeSettings
{
    public const CONTEXT = 'plugin:superpowers';

    public const VIEW = 'article_view';

    private const OPTIONS = ['favorites', 'recent', 'browse', 'search', 'remember', 'tree', 'files', 'zoom'];

    /** Missing options retain the original reader behaviour on upgrade. */
    public static function options(?array $submission = null): array
    {
        $options = [];
        $stored = SettingsSnapshot::values();
        $posted = ($submission['kb_present'] ?? null) === '1' && ($submission[self::VIEW] ?? null) === '1';
        foreach (self::OPTIONS as $name) {
            $key = 'kb_' . $name;
            $options[$name] = $posted ? ($submission[$key] ?? null) === '1' : ($stored[$key] ?? '1') === '1';
        }
        return $options;
    }

    public static function apply(array &$values, array $input): void
    {
        if (!in_array($input[self::VIEW] ?? null, ['0', '1'], true)) {
            throw new InvalidArgumentException();
        }
        // Older forms and the standard view do not submit reader options.
        if ($input[self::VIEW] === '1' && array_key_exists('kb_present', $input)) {
            if ($input['kb_present'] !== '1') {
                throw new InvalidArgumentException();
            }
            foreach (self::OPTIONS as $name) {
                $key = 'kb_' . $name;
                if (array_key_exists($key, $input) && $input[$key] !== '1') {
                    throw new InvalidArgumentException();
                }
                $values[$key] = $input[$key] ?? '0';
            }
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
            // The enhanced reader relies on authenticated endpoints. Keep GLPI's public FAQ native.
            && Session::getLoginUserID() > 0
            && self::enabled('knowledge') && ProfileSelection::allows('knowledge')) {
            $PLUGIN_HOOKS['add_css']['superpowers'][] = 'css/knowledge.css';
            $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/knowledge.js';
            $options = self::options();
            $labels = [
                'help' => __('What do you need help with?', 'superpowers'),
                'manage' => __('Article management', 'superpowers'),
                'filter' => __('Article filters', 'superpowers'),
                'kind' => __('Article type', 'superpowers'),
                'internal' => __('Internal', 'superpowers'),
                'faq' => __('FAQ', 'superpowers'),
                'all' => __('All', 'superpowers'),
                'entity' => __('Entity', 'superpowers'),
                'findEntity' => __('Find entity', 'superpowers'),
                'noResults' => __('No results', 'superpowers'),
                'anyEntity' => __('All entities', 'superpowers'),
                'children' => __('Include sub-entities', 'superpowers'),
                'onlyFavorites' => __('Favorites only', 'superpowers'),
                'reset' => __('Reset filters', 'superpowers'),
                'noMatch' => __('No articles match these filters.', 'superpowers'),
                'filterError' => __('Filters unavailable. Try again.', 'superpowers'),
                'remove' => __('Remove filter', 'superpowers'),
                'placeholder' => __('Search for a problem, term or error message', 'superpowers'),
                'favorites' => __('My favorites', 'superpowers'),
                'recent' => __('Recently opened', 'superpowers'),
                'browse' => __('Browse articles', 'superpowers'),
                'tree' => __('Article tree', 'superpowers'),
                'allArticles' => __('All articles', 'superpowers'),
                'actions' => __('Article options', 'superpowers'),
                'actionGroup' => __('Actions', 'superpowers'),
                'activity' => __('Activity', 'superpowers'),
                'publishing' => __('Access and publishing', 'superpowers'),
                'management' => __('Management', 'superpowers'),
                'favorite' => __('Favorite article', 'superpowers'),
                'visibility' => __('Visibility', 'superpowers'),
                'homeDetails' => __('Show home article', 'superpowers'),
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
            $language = Language::current();
            $PLUGIN_HOOKS['add_header_tag']['superpowers'][] = [
                'tag' => 'meta',
                'properties' => [
                    'name' => 'superpowers-knowledge',
                    'data-locale' => $language === 'en' ? 'en' : str_replace('_', '-', Language::CATALOGS[$language]),
                    'content' => json_encode(compact('labels', 'scope', 'options'), JSON_THROW_ON_ERROR),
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
        // The standalone plugin's stored flag is not a second module switch.
        return $module === 'knowledge' && Modules::enabled('knowledge')
            && (SettingsSnapshot::values()[self::VIEW] ?? '1') !== '0';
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
