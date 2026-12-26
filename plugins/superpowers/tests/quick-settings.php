<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers {
    final class Modules
    {
        public static bool $workspace = true;

        public static function enabled(string $module): bool
        {
            return $module === 'workspace' && self::$workspace;
        }
    }
}

namespace {
    use GlpiPlugin\Superpowers\Modules;
    use GlpiPlugin\Superpowers\QuickSettings;
    use GlpiPlugin\Superpowers\WorkspaceSettings;

    require __DIR__ . '/../src/Core/Settings/SettingsSnapshot.php';
    require __DIR__ . '/../src/Core/Access/ProfileSelection.php';
    require __DIR__ . '/../src/WorkspaceSettings.php';
    require __DIR__ . '/../src/QuickSettings.php';

    final class Profile
    {
        public function find(array $criteria, string $order): array
        {
            return $criteria === ['interface' => 'central'] ? [['id' => 5, 'name' => 'Support']] : [];
        }
    }

    function check(bool $ok, string $message): void
    {
        if (!$ok) {
            throw new RuntimeException($message);
        }
    }

    function context(array $values): array
    {
        WorkspaceSettings::loadSnapshot(['workspace' => json_encode($values, JSON_THROW_ON_ERROR)]);
        return QuickSettings::context();
    }

    $_SESSION['glpiactiveprofile']['id'] = 5;
    $values = ['overview' => '1', 'profiles_overview' => '5,6', 'details' => '1'];
    check(context($values) === [], 'disabled on upgrade');
    $defaults = QuickSettings::form(null)['rows'];
    check($defaults['spam']['placement'] === 'off', 'spam requires explicit opt-in');
    $post = [
        'overview' => '1', 'quick_present' => '1', 'quick_row' => '1',
        'quick_actions' => array_map(static fn($row) => $row['placement'], $defaults),
        'quick_order' => array_map(static fn($row) => (string) $row['order'], $defaults),
    ];
    WorkspaceSettings::apply('overview', $values, $post);
    check(context($values) === [
        'bulk' => false, 'row' => true, 'inline' => false,
        'primary' => ['claim', 'assign', 'status', 'transfer', 'trash'],
        'more' => ['note', 'priority', 'category', 'observer', 'link', 'merge'],
    ], 'row only and default order');
    $post['quick_actions']['claim'] = 'off';
    $post['quick_actions']['priority'] = 'primary';
    $post['quick_actions']['note'] = 'more';
    $post['quick_actions']['transfer'] = $post['quick_actions']['trash'] = 'more';
    $post['quick_order']['priority'] = '2';
    $post['quick_restrict'] = '1';
    $post['quick_bulk'] = $post['quick_inline'] = '1';
    unset($post['quick_row']);
    WorkspaceSettings::apply('overview', $values, $post);
    check(context($values) === [], 'restricted without profiles means nobody');
    $post['quick_profiles'] = ['5'];
    WorkspaceSettings::apply('overview', $values, $post);
    $expected = [
        'bulk' => true, 'row' => false, 'inline' => true,
        'primary' => ['priority', 'assign', 'status'],
        'more' => ['note', 'category', 'observer', 'transfer', 'link', 'merge', 'trash'],
    ];
    check(context($values) === $expected, 'switches, placement, order');
    $rows = QuickSettings::form(null)['rows'];
    check(array_key_first($rows) === 'priority' && $rows['priority']['order'] === '2', 'form round trip');
    $_SESSION['glpiactiveprofile']['id'] = '6';
    check(context($values) === [], 'additional profile restriction');
    $_SESSION['glpiactiveprofile']['id'] = '5';
    check(context(['profiles_overview' => '6'] + $values) === [], 'cannot grant overview');
    Modules::$workspace = false;
    check(context($values) === [], 'cannot enable workspace');
    Modules::$workspace = true;
    WorkspaceSettings::apply('overview', $values, []);
    check(context($values) === [], 'overview off');
    WorkspaceSettings::apply('overview', $values, ['overview' => '1']);
    check(context($values) === $expected && $values['details'] === '1', 'old posts preserve preferences');
    check(context(['quick_actions' => '{'] + $values) === [], 'invalid saved layout');
    check(context(['quick_profiles' => [5]] + $values) === [], 'invalid saved restriction');
    foreach ([
        ['quick_profiles' => ['7']], ['quick_profiles' => '5'], ['quick_order' => []],
        ['quick_order' => ['note' => '0'] + $post['quick_order']],
        ['quick_actions' => ['unknown' => 'more'] + $post['quick_actions']],
        ['quick_actions' => ['merge' => 'enable'] + $post['quick_actions']],
    ] as $invalid) {
        $copy = $values;
        try {
            WorkspaceSettings::apply('overview', $copy, $invalid + $post);
            throw new RuntimeException('invalid post accepted');
        } catch (InvalidArgumentException) {
        }
    }
    unset($post['quick_restrict'], $post['quick_profiles']);
    WorkspaceSettings::apply('overview', $values, $post);
    $_SESSION['glpiactiveprofile']['id'] = '6';
    check(context($values) === $expected, 'unrestricted within overview');
    $post['quick_actions'] = array_fill_keys(array_keys($defaults), 'off');
    WorkspaceSettings::apply('overview', $values, $post);
    check(context($values) === [], 'all actions off');
    echo "Quick settings OK\n";
}
