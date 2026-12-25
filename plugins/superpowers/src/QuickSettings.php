<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use GlpiPlugin\Superpowers\Core\Settings\SettingsSnapshot;
use InvalidArgumentException;

final class QuickSettings
{
    private const DEFAULTS = [
        'claim' => 'primary', 'assign' => 'primary', 'status' => 'primary', 'note' => 'more',
        'priority' => 'more', 'category' => 'more', 'observer' => 'more', 'transfer' => 'primary',
        'link' => 'more', 'merge' => 'more', 'trash' => 'primary', 'spam' => 'off',
    ];
    private const SWITCHES = ['bulk', 'row', 'inline'];

    public static function context(): array
    {
        $values = SettingsSnapshot::values();
        $context = [];
        foreach (self::SWITCHES as $name) {
            $context[$name] = ($values['quick_' . $name] ?? '') === '1';
        }
        if (!in_array(true, $context, true) || !WorkspaceSettings::enabled('overview')) {
            return [];
        }
        if (array_key_exists('quick_profiles', $values)) {
            $id = $_SESSION['glpiactiveprofile']['id'] ?? null;
            if ((!is_int($id) && !is_string($id)) || !in_array((string) $id, self::profiles($values), true)) {
                return [];
            }
        }
        $actions = self::actions($values);
        $context['primary'] = array_keys($actions, 'primary', true);
        $context['more'] = array_keys($actions, 'more', true);
        return $context['primary'] || $context['more'] ? $context : [];
    }

    private static function profiles(array $values): array
    {
        $ids = $values['quick_profiles'] ?? null;
        return is_string($ids) && $ids !== '' ? explode(',', $ids) : [];
    }

    private static function actions(array $values): array
    {
        if (!array_key_exists('quick_actions', $values)) {
            return self::DEFAULTS;
        }
        $raw = $values['quick_actions'];
        $actions = is_string($raw) ? json_decode($raw, true) : null;
        return is_array($actions) ? array_intersect_key($actions, self::DEFAULTS) : [];
    }

    public static function apply(array &$values, array $input): void
    {
        $actions = $input['quick_actions'] ?? null;
        $order = $input['quick_order'] ?? null;
        if (!is_array($actions) || !is_array($order) || count($actions) !== count(self::DEFAULTS)
            || count($order) !== count(self::DEFAULTS)) {
            throw new InvalidArgumentException();
        }
        foreach (self::DEFAULTS as $key => $_) {
            if (!in_array($actions[$key] ?? null, ['primary', 'more', 'off'], true)
                || !is_string($order[$key] ?? null) || !preg_match('/^[1-9][0-9]{0,2}$/D', $order[$key])) {
                throw new InvalidArgumentException();
            }
        }
        asort($order, SORT_NUMERIC);
        $values['quick_actions'] = json_encode(array_replace($order, $actions), JSON_THROW_ON_ERROR);
        $values['quick_order'] = json_encode($order, JSON_THROW_ON_ERROR);
        foreach (self::SWITCHES as $name) {
            $values['quick_' . $name] = ($input['quick_' . $name] ?? '') === '1' ? '1' : '0';
        }
        if (($input['quick_restrict'] ?? '0') === '0') {
            unset($values['quick_profiles']);
            return;
        }
        $selected = $input['quick_profiles'] ?? [];
        if ($input['quick_restrict'] !== '1' || !is_array($selected)) {
            throw new InvalidArgumentException('profiles');
        }
        $allowed = WorkspaceSettings::profiles();
        foreach ($selected as $id) {
            if (!is_string($id) || !isset($allowed[$id])) {
                throw new InvalidArgumentException('profiles');
            }
        }
        $hidden = array_diff(self::profiles($values), array_keys($allowed));
        $values['quick_profiles'] = implode(',', array_unique(array_merge($hidden, $selected)));
    }

    public static function form(?array $submission): array
    {
        $values = SettingsSnapshot::values();
        if (($submission['quick_present'] ?? '') === '1') {
            try {
                $posted = $values;
                self::apply($posted, $submission);
                $values = $posted;
            } catch (InvalidArgumentException) {
                // Redisplay stored choices rather than untrusted action names.
            }
        }
        $actions = self::actions($values);
        $order = json_decode(is_string($values['quick_order'] ?? null) ? $values['quick_order'] : '{}', true);
        $rows = [];
        foreach ($actions + self::DEFAULTS as $key => $_) {
            $rows[$key] = [
                'placement' => is_string($actions[$key] ?? null) ? $actions[$key] : 'off',
                'order' => is_string($order[$key] ?? null) ? $order[$key] : (count($rows) + 1) * 10,
            ];
        }
        $form = [
            'rows' => $rows,
            'restricted' => array_key_exists('quick_profiles', $values),
            'selected' => self::profiles($values),
            'profiles' => WorkspaceSettings::profiles(),
        ];
        foreach (self::SWITCHES as $name) {
            $form[$name] = ($values['quick_' . $name] ?? '') === '1';
        }
        return $form;
    }
}
