<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use GlpiPlugin\Superpowers\Core\Settings\SettingsSnapshot;
use InvalidArgumentException;
use Profile;
use SolutionType;

final class TicketRuleSettings
{
    private const MODES = [
        'observer' => ['native', 'wait', 'reopen'],
        'rejection' => ['native', 'reopen', 'assign', 'close'],
    ];

    public static function get(string $key): string
    {
        $value = SettingsSnapshot::values()['rules'][$key] ?? null;
        return is_string($value) ? $value : (self::MODES[$key][0] ?? '');
    }

    private static function choices(): array
    {
        $types = array_column((new SolutionType())->find([], 'name'), 'name', 'id');
        return [
            'date_profiles' => array_column((new Profile())->find([], 'name'), 'name', 'id'),
            'close_types' => $types,
            'reject_types' => $types,
        ];
    }

    public static function apply(array &$values, array $input): void
    {
        $rules = ['protect_date' => $input['protect_date'] ?? '0'];
        if (!in_array($rules['protect_date'], ['0', '1'], true)) {
            throw new InvalidArgumentException();
        }
        foreach (self::MODES as $key => $allowed) {
            if (!in_array($input[$key] ?? null, $allowed, true)) {
                throw new InvalidArgumentException();
            }
            $rules[$key] = $input[$key];
        }
        foreach (self::choices() as $key => $options) {
            $ids = $input[$key] ?? [];
            if (!is_array($ids) || !array_is_list($ids)) {
                throw new InvalidArgumentException();
            }
            foreach ($ids as $id) {
                if (!is_string($id) || !isset($options[$id]) || (int) $id <= 0) {
                    throw new InvalidArgumentException();
                }
            }
            $rules[$key] = implode(',', array_unique($ids));
        }
        $values['rules'] = $rules;
    }

    public static function form(?array $input): array
    {
        $choices = self::choices();
        $rules = [];
        foreach (array_keys($choices) as $key) {
            $rules[$key] = $input === null ? explode(',', self::get($key)) : (array) ($input[$key] ?? []);
        }
        foreach (['protect_date', 'observer', 'rejection'] as $key) {
            $rules[$key] = $input === null ? self::get($key) : ($input[$key] ?? '');
        }
        return compact('choices', 'rules');
    }
}
