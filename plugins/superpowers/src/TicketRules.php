<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use CommonITILActor;
use CommonITILObject_CommonITILObject;
use CommonITILValidation;
use Group_User;
use ITILFollowup;
use ITILSolution;
use Session;
use Ticket;
use WeakMap;

final class TicketRules
{
    /** @var WeakMap<ITILFollowup, int>|null Explicit refusals, not user-supplied _reopen flags. */
    private static ?WeakMap $refusals = null;

    /** @var WeakMap<Ticket, array{int, int|null}>|null Ticket ID and refused solution ID (null on acceptance). */
    private static ?WeakMap $closing = null;

    private static function selected(string $key, int $id): bool
    {
        return $id > 0 && in_array((string) $id, explode(',', TicketRuleSettings::get($key)), true);
    }

    public static function dateProtected(): bool
    {
        return TicketRuleSettings::get('protect_date') === '1'
            && !self::selected('date_profiles', (int) ($_SESSION['glpiactiveprofile']['id'] ?? 0));
    }

    // Before SLA computation and again after business rules, never during ticket creation.
    public static function protectDate(Ticket $ticket): void
    {
        if (is_array($ticket->input) && array_key_exists('date', $ticket->input) && self::dateProtected()) {
            unset($ticket->input['date']);
        }
    }

    public static function beforeFollowup(ITILFollowup $followup): void
    {
        unset(self::$refusals[$followup]);
        $input = $followup->input;
        // GLPI 12's approval form sends a valueless Refuse button. Both the normal
        // reply form and MailCollector can send add_reopen=1 instead. Preparation
        // discards that distinction, so remember only the original object.
        if (($input['itemtype'] ?? null) === Ticket::class && ($input['add_reopen'] ?? null) === ''
            && in_array($input['requesttypes_id'] ?? null, [0, '0'], true)
            && !isset($input['_add']) && !isset($input['add_close']) && !isset($input['_mailgate'])
            && empty($input['id']) && empty($input['_auto_import']) && !Session::isCron()) {
            self::$refusals ??= new WeakMap();
            self::$refusals[$followup] = (int) ($input['items_id'] ?? 0);
        }
    }

    public static function prepareFollowup(ITILFollowup $followup): void
    {
        $input = $followup->input;
        $ticket = $input['_job'] ?? null;
        if (!$ticket instanceof Ticket || !empty($ticket->fields['is_deleted'])
            || (int) $ticket->fields['status'] !== Ticket::WAITING || !empty($input['is_private'])
            || !empty($input['_close']) || !empty($input['_do_not_compute_status']) || !empty($input['_no_reopen'])
            || !empty($input['_disablenotif']) || isset($input['last_bump_date'])
            || (int) ($input['_status'] ?? Ticket::WAITING) !== Ticket::WAITING) {
            return;
        }
        $mode = TicketRuleSettings::get('observer');
        $author = (int) ($input['users_id'] ?? 0);
        $mail = !empty($input['_mailgate']) && !empty($input['_auto_import']);
        if (!in_array($mode, ['wait', 'reopen'], true) || $author <= 0
            || (!$mail && (Session::isCron() || $author !== (int) Session::getLoginUserID()))
            || !self::onlyObserver($ticket, $author)) {
            return;
        }

        // Let ParentStatus update the ticket once, with its normal permission,
        // assignment, pending reason and notification handling.
        if ($mode === 'wait') {
            unset($followup->input['_reopen']);
            if (empty($input['pending'])) {
                unset($followup->input['pending']);
            }
            $followup->input['_no_reopen'] = 1;
            return;
        }
        $target = self::assigned($ticket) ? Ticket::ASSIGNED : Ticket::INCOMING;
        if (!Session::isCron() && !Ticket::isAllowedStatus(Ticket::WAITING, $target)) {
            return;
        }
        unset($followup->input['pending']);
        $followup->input['_reopen'] = 1;
    }

    private static function onlyObserver(Ticket $ticket, int $author): bool
    {
        $groups = array_column(Group_User::getUserGroups($author), 'id');
        $hasRole = static fn (int $role): bool => $ticket->isUser($role, $author)
            || $ticket->haveAGroup($role, $groups);
        return $hasRole(CommonITILActor::OBSERVER) && !$hasRole(CommonITILActor::REQUESTER)
            && !$hasRole(CommonITILActor::ASSIGN);
    }

    private static function assigned(Ticket $ticket): bool
    {
        return $ticket->countUsers(CommonITILActor::ASSIGN) > 0
            || $ticket->countGroups(CommonITILActor::ASSIGN) > 0
            || $ticket->countSuppliers(CommonITILActor::ASSIGN) > 0;
    }

    public static function beforeUpdate(Ticket $ticket): void
    {
        unset(self::$closing[$ticket]);
        self::protectDate($ticket);
        $trigger = $ticket->input['_trigger'] ?? null;
        if (!$trigger instanceof ITILSolution && !$trigger instanceof ITILFollowup) {
            return;
        }
        if (($trigger->fields['itemtype'] ?? null) !== Ticket::class
            || (int) ($trigger->fields['items_id'] ?? 0) !== $ticket->getID()
            || !empty($ticket->fields['is_deleted']) || Session::isCron()) {
            return;
        }
        $from = (int) $ticket->fields['status'];
        $to = (int) ($ticket->input['status'] ?? 0);
        if ($trigger instanceof ITILSolution) {
            if ($to === Ticket::SOLVED && (int) $trigger->fields['status'] === CommonITILValidation::WAITING
                && empty($trigger->input['_do_not_compute_status'])
                && self::selected('close_types', (int) ($trigger->fields['solutiontypes_id'] ?? 0))
                && $ticket->canSolve() && Ticket::isAllowedStatus($from, Ticket::CLOSED)) {
                $ticket->input['status'] = Ticket::CLOSED;
                $ticket->input['_accepted'] = true;
                self::$closing ??= new WeakMap();
                self::$closing[$ticket] = [$ticket->getID(), null];
            }
            return;
        }
        if ((self::$refusals[$trigger] ?? null) !== $ticket->getID() || $from !== Ticket::SOLVED
            || !in_array($to, [Ticket::INCOMING, Ticket::ASSIGNED], true)
            || !empty($trigger->fields['is_private']) || empty($trigger->input['_reopen'])
            || (int) $trigger->fields['users_id'] !== (int) Session::getLoginUserID()
            || !$ticket->canApprove()) {
            return;
        }
        unset(self::$refusals[$trigger]);
        $target = match (TicketRuleSettings::get('rejection')) {
            'reopen' => Ticket::INCOMING,
            // This is an explicit status choice, not a request to assign a technician.
            'assign' => Ticket::ASSIGNED,
            'close' => Ticket::CLOSED,
            default => null,
        };
        if ($target === null || $target === $to || !Ticket::isAllowedStatus($from, $target)) {
            return;
        }
        // Same order as CommonITILObject::pre_updateInDB. Never search backwards
        // for a matching type when a newer solution exists.
        $rows = (new ITILSolution())->find([
            'itemtype' => Ticket::class,
            'items_id' => $ticket->getID(),
        ], ['date_creation DESC', 'id DESC'], 1);
        $last = reset($rows);
        if (!$last || (int) $last['status'] !== CommonITILValidation::WAITING
            || !self::selected('reject_types', (int) $last['solutiontypes_id'])) {
            return;
        }
        $ticket->input['status'] = $target;
        if ($target === Ticket::CLOSED) {
            self::$closing ??= new WeakMap();
            self::$closing[$ticket] = [$ticket->getID(), (int) $last['id']];
        }
    }

    public static function afterUpdate(Ticket $ticket): void
    {
        $pending = self::$closing[$ticket] ?? null;
        unset(self::$closing[$ticket]);
        if (!$pending || $pending[0] !== $ticket->getID() || !in_array('status', $ticket->updates, true)
            || (int) $ticket->fields['status'] !== Ticket::CLOSED) {
            return;
        }
        if ($pending[1] === null) {
            // GLPI already copied the solution, but only SOLVED propagates to
            // editable open duplicates. Let core apply its usual link checks.
            CommonITILObject_CommonITILObject::manageLinksOnChange(Ticket::class, $ticket->getID(), [
                'status' => Ticket::SOLVED,
            ]);
            return;
        }
        // Core marks a solution refused only on transitions to an open state.
        global $DB;
        $DB->update(ITILSolution::getTable(), [
            'status' => CommonITILValidation::REFUSED,
            'users_id_approval' => Session::getLoginUserID(),
            'date_approval' => $_SESSION['glpi_currenttime'],
        ], [
            'id' => $pending[1],
            'itemtype' => Ticket::class,
            'items_id' => $ticket->getID(),
            'status' => CommonITILValidation::WAITING,
        ]);
    }
}
