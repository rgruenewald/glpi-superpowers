<?php
declare(strict_types=1);

/** @return array<int, int> */
function getAncestorsOf(string $table, int $id): array
{
    return SignatureTestState::$ancestors;
}

final class SignatureTestState
{
    /** @var array<int, int> */
    public static array $ancestors = [];
}

class Entity
{
    public static function getTable(): string
    {
        return 'glpi_entities';
    }

    public function getFromDB(int $id): bool
    {
        return $id >= 0;
    }

    public function getField(string $field): string
    {
        return '';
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
