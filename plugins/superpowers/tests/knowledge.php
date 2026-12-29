<?php

// Run directly without a GLPI installation.
declare(strict_types=1);

namespace Glpi\Plugin {
    final class Hooks
    {
        public const ADD_CSS = 'add_css';
        public const CONFIG_PAGE = 'config_page';
    }
}

namespace {
    require __DIR__ . '/../src/Language.php';
    require __DIR__ . '/../src/Core/Settings/SettingsSnapshot.php';
    require __DIR__ . '/../src/Core/Settings/SettingsSections.php';
    require __DIR__ . '/../src/Core/Integration/PageAssets.php';
    require __DIR__ . '/../src/Core/Access/ProfileSelection.php';
    require __DIR__ . '/../src/Core/Settings/SettingsWriter.php';
    require __DIR__ . '/../src/Navigation/NavigationSettings.php';
    use GlpiPlugin\Superpowers\KnowledgeSettings;

    require __DIR__ . '/../src/WorkspaceSettings.php';
    require __DIR__ . '/../src/KnowledgeSettings.php';
    require __DIR__ . '/../src/Modules.php';
    require __DIR__ . '/../setup.php';
    require __DIR__ . '/../hook.php';

    const UPDATE = 2;

    function __(string $text, string $domain): string { return $text; }

    final class Profile
    {
        public function find(array $criteria): array { return [['id' => 4, 'name' => 'Super-Admin']]; }
    }

    final class Session
    {
        public static bool $admin = false;
        public static function getLoginUserID(): int { return $_SESSION['glpiID'] ?? 0; }
        public static function haveRight(string $key, int $right): bool
        {
            return self::$admin && $key === 'config' && $right === UPDATE;
        }
    }

    final class Plugin
    {
        public const ACTIVATED = 1;
        public function find(array $criteria): array { return []; }
        public static bool $active = true;
        public static function isPluginActive(string $name): bool
        {
            if ($name !== 'superpowers') return false;
            return self::$active;
        }
    }

    final class Config
    {
        public static array $data = [];
        public static function getConfigurationValues(string $context, array $keys = []): array
        {
            $values = self::$data[$context] ?? [];
            return $keys ? array_intersect_key($values, array_flip($keys)) : $values;
        }
        public static function setConfigurationValues(string $context, array $values): void
        {
            self::$data[$context] = $values + (self::$data[$context] ?? []);
        }
        public static function deleteConfigurationValues(string $context, array $keys): void
        {
            foreach ($keys as $key) {
                unset(self::$data[$context][$key]);
            }
        }
    }

    function check(bool $ok, string $label): void
    {
        if (!$ok) {
            throw new RuntimeException($label);
        }
    }

    function page(string $path): array
    {
        global $PLUGIN_HOOKS;
        $PLUGIN_HOOKS = [];
        $_SERVER['REQUEST_URI'] = '/glpi/front/' . $path;
        plugin_init_superpowers();
        return $PLUGIN_HOOKS;
    }

    $DB = new class {
        public function getLock(string $name): bool { return true; }
        public function releaseLock(string $name): void {}
    };
    $article = 'knowbaseitem.form.php?id=42';
    $before = ['plugin:superpowers' => ['other' => 'keep'], 'plugin:other' => ['knowledge' => 'keep']];
    Config::$data = $before;

    $hooks = page($article);
    check(!isset($hooks['add_css']) && !isset($hooks['config_page']), 'off by default and no configuration for readers');
    Session::$admin = true;
    check(page($article)['config_page']['superpowers'] === 'front/config.php', 'configuration right');
    Session::$admin = false;
    Config::$data['plugin:superpowers']['modules'] = '{"knowledge":true}';
    $before = Config::$data;
    foreach ([$article, 'helpdesk.faq.php?id=42'] as $path) {
        $guest = page($path);
        check(!isset($guest['add_javascript']) && !isset($guest['add_css']) && !isset($guest['add_header_tag']),
            'anonymous readers keep the native GLPI view: ' . $path);
    }
    $_SESSION['glpiID'] = 7;
    foreach ([$article, 'helpdesk.faq.php'] as $path) {
        $reader = page($path);
        check(isset($reader['add_css'], $reader['add_javascript']), 'enabled module without legacy setting: ' . $path);
    }
    check(Config::$data === $before, 'reading an article must not backfill legacy settings');
    Config::$data['plugin:superpowers']['workspace'] = '{"profiles_knowledge":"4"}';
    $_SESSION['glpiactiveprofile']['id'] = 3;
    check(!isset(page($article)['add_javascript']), 'unselected profile excluded');
    $_SESSION['glpiactiveprofile']['id'] = 4;
    check(isset(page($article)['add_javascript']), 'selected profile included');
    Config::$data = $before;
    try {
        \GlpiPlugin\Superpowers\WorkspaceSettings::save('knowledge', ['article_view' => 'yes']);
        throw new RuntimeException('invalid article view accepted');
    } catch (InvalidArgumentException) {
        check(Config::$data === $before, 'invalid article view must not change any setting');
    }
    KnowledgeSettings::save(['knowledge' => '1', 'other' => 'ignore']);
    check(Config::$data['plugin:superpowers']['knowledge'] === '{"knowledge":"1"}', 'only knowledge persisted');
    check(is_file(__DIR__ . '/../public/css/knowledge.css'), 'stylesheet present');
    $defaults = KnowledgeSettings::options();
    check(count($defaults) === 8 && !in_array(false, $defaults, true), 'upgrade preserves reader features');
    $form = ['article_view' => '1', 'kb_present' => '1', 'kb_search' => '1', 'kb_zoom' => '1'];
    $before = Config::$data;
    try {
        \GlpiPlugin\Superpowers\WorkspaceSettings::save('knowledge', $form + ['kb_recent' => ['1']]);
        throw new RuntimeException('invalid reader option accepted');
    } catch (InvalidArgumentException) {
        check(Config::$data === $before, 'invalid reader options cannot overwrite settings');
    }
    \GlpiPlugin\Superpowers\WorkspaceSettings::save('knowledge', $form);
    check(array_filter(KnowledgeSettings::options()) === ['search' => true, 'zoom' => true], 'unchecked options off');
    foreach ([$article, 'helpdesk.faq.php'] as $path) {
        $tags = page($path)['add_header_tag']['superpowers'];
        $reader = array_values(array_filter($tags, static fn ($tag) => ($tag['properties']['name'] ?? '') === 'superpowers-knowledge'));
        $options = json_decode($reader[0]['properties']['content'], true, flags: JSON_THROW_ON_ERROR)['options'];
        check($options === KnowledgeSettings::options(), 'reader options on article and FAQ');
        check(page($path)['add_javascript']['superpowers'] === ['js/knowledge.js'], 'reader script');
        check(page($path)['add_css']['superpowers'] === ['css/knowledge.css'], $path);
    }
    foreach (['de_DE', 'es_ES', 'fr_FR', 'it_IT', 'pt_BR'] as $locale) {
        $_SESSION['glpilanguage'] = $locale;
        $hooks = page($article);
        $scripts = $hooks['add_javascript']['superpowers'];
        check(count($scripts) === 1 && str_starts_with($scripts[0], 'js/knowledge.js?rev='), 'localized reader without JS dictionary');
        $meta = $hooks['add_header_tag']['superpowers'][0]['properties'];
        check($meta['data-locale'] === str_replace('_', '-', $locale), 'reader sort locale');
    }
    unset($_SESSION['glpilanguage']);
    check(!isset(page('central.php?next=helpdesk.faq.php')['add_css']), 'no CSS outside article and FAQ');
    \GlpiPlugin\Superpowers\WorkspaceSettings::save('knowledge', ['article_view' => '0']);
    check(!isset(page($article)['add_css']) && KnowledgeSettings::get('knowledge') === '1', 'standard view retains settings');
    \GlpiPlugin\Superpowers\WorkspaceSettings::save('knowledge', ['article_view' => '1']);
    check(array_filter(KnowledgeSettings::options()) === ['search' => true, 'zoom' => true], 'view changes retain options');
    check(!isset(page($article)['add_css']), 'enhanced view requires manual reactivation');
    Config::$data['plugin:superpowers']['modules'] = '{"knowledge":true}';
    check(isset(page($article)['add_css']), 'enhanced view restored after reactivation');
    Plugin::$active = false;
    check(!isset(page($article)['add_css']) && KnowledgeSettings::get('knowledge') === '1', 'inactive but retained');
    Plugin::$active = true;
    KnowledgeSettings::save([]);
    check(KnowledgeSettings::get('knowledge') === '0' && isset(page($article)['add_css']), 'legacy flag cannot veto the module switch');
    KnowledgeSettings::save(['knowledge' => '1']);
    unset(Config::$data['plugin:superpowers']['modules']);
    check(!KnowledgeSettings::enabled('knowledge'), 'off after disabling module');
    echo "Knowledge Base checks passed.\n";
}
