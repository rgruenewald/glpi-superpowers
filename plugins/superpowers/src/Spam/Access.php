<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Spam;

use DomainException;
use GlpiPlugin\Superpowers\Modules;
use Session;
use Ticket;

final class Access
{
    public static function agent(): int
    {
        $id = (int) Session::getLoginUserID();
        if ($id < 1 || Session::getCurrentInterface() !== 'central' || !Ticket::canView()
            || !(Session::haveRight('ticket', UPDATE) || Session::haveRight('ticket', Ticket::OWN)
                || Session::haveRight('ticket', Ticket::ASSIGN)) || !Modules::active('spam')) {
            throw new DomainException('denied');
        }
        return $id;
    }

    // GLPI's built-in Super-Admin profile, not a mutable display name or config access alone.
    public static function administrator(): bool
    {
        $profile = $_SESSION['glpiactiveprofile'] ?? [];
        if ((int) Session::getLoginUserID() < 1 || Session::getCurrentInterface() !== 'central'
            || (int) ($profile['id'] ?? 0) !== 4 || !Session::haveRight('config', UPDATE)
            || !Session::haveRight('profile', UPDATE)) {
            return false;
        }
        foreach ($profile['entities'] ?? [] as $grant) {
            if (isset($grant['id']) && (int) $grant['id'] === 0 && !empty($grant['is_recursive'])) {
                return true;
            }
        }
        return false;
    }
}
