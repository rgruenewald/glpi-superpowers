<?php
declare(strict_types=1);

/** @return array<int, int> */
function getAncestorsOf(string $table, int $id): array
{
    ++SignatureTestState::$ancestorCalls;
    return SignatureTestState::$ancestors;
}

final class SignatureTestState
{
    /** @var array<int, int> */
    public static array $ancestors = [];
    public static int $ancestorCalls = 0;
    public static int $templateLoads = 0;
    public static array $loads = ['entity' => 0, 'email' => 0];

    public static function loads(): array
    {
        return ['user' => User::$loads] + self::$loads;
    }
}

class Entity
{
    public static function getTable(): string
    {
        return 'glpi_entities';
    }

    public function getFromDB(int $id): bool
    {
        ++SignatureTestState::$loads['entity'];
        return $id >= 0;
    }

    public function getField(string $field): string
    {
        return $field === 'name' ? 'R&D' : '';
    }
}

class PluginSuperpowersTimeline
{
    public static function canAddFollowup(Ticket $ticket): bool
    {
        return Session::haveAccessToEntity((int) $ticket->getField('entities_id')) && $ticket->canViewItem();
    }
    public static function sanitizeHtml(string $html): string
    {
        return preg_replace('/<script\b[^>]*>.*?<\/script>/is', '', $html) ?? $html;
    }
}
