<?php
/** Isolated hook contracts. Run with php plugins/superpowers/tests/ticket-rules.php. */
declare(strict_types=1);

namespace GlpiPlugin\Superpowers {
    final class TicketRuleSettings
    {
        public static array $values = [];
        public static function get(string $key): string { return self::$values[$key] ?? ''; }
    }
}

namespace {
    use GlpiPlugin\Superpowers\TicketRuleSettings as Settings;
    use GlpiPlugin\Superpowers\TicketRules as Rules;

    require __DIR__ . '/../src/TicketRules.php';

    class Session
    {
        public static bool $cron = false;
        public static function isCron(): bool { return self::$cron; }
        public static function getLoginUserID(): int { return self::$cron ? 0 : 7; }
    }
    class CommonITILActor { public const REQUESTER = 1, ASSIGN = 2, OBSERVER = 3; }
    class CommonITILValidation { public const WAITING = 2, REFUSED = 4; }
    class Group_User
    {
        public static function getUserGroups(int $id): array { return [['id' => $id + 10]]; }
    }
    class CommonITILObject_CommonITILObject
    {
        public static array $changes = [];
        public static function manageLinksOnChange($type, $id, $changes): void
        {
            self::$changes[] = [$type, $id, $changes];
        }
    }
    class Ticket
    {
        public const INCOMING = 1, ASSIGNED = 2, WAITING = 4, SOLVED = 5, CLOSED = 6;
        public static array $denied = [];
        public array $fields = ['status' => self::WAITING];
        public array $input = [], $updates = [], $users = [3 => 7], $groups = [];
        public bool $approve = true, $solve = true;
        public function getID(): int { return 11; }
        public function canApprove(): bool { return $this->approve; }
        public function canSolve(): bool { return $this->solve; }
        public function countUsers(int $role): int { return (int) isset($this->users[$role]); }
        public function countGroups(int $role): int { return (int) isset($this->groups[$role]); }
        public function countSuppliers(int $role): int { return 0; }
        public function isUser(int $role, int $id): bool { return ($this->users[$role] ?? 0) === $id; }
        public function haveAGroup(int $role, array $ids): bool { return in_array($this->groups[$role] ?? 0, $ids, true); }
        public static function isAllowedStatus(int $from, int $to): bool { return !in_array($to, self::$denied, true); }
    }
    class ITILFollowup
    {
        public array $fields = ['itemtype' => Ticket::class, 'items_id' => 11, 'users_id' => 7];
        public function __construct(public array $input = []) {}
    }
    class ITILSolution
    {
        public array $input = [];
        public array $fields = ['itemtype' => Ticket::class, 'items_id' => 11, 'status' => 2, 'solutiontypes_id' => 4];
        public static array $last = ['id' => 42, 'status' => 2, 'solutiontypes_id' => 4];
        public static function getTable(): string { return 'glpi_itilsolutions'; }
        public function find(array $where, array $order, int $limit): array
        {
            check($where === ['itemtype' => Ticket::class, 'items_id' => 11]
                && $order === ['date_creation DESC', 'id DESC'] && $limit === 1, 'latest solution only');
            return [self::$last];
        }
    }
    $DB = new class {
        public array $writes = [];
        public function update(string $table, array $values, array $where): void { $this->writes[] = [$values, $where]; }
    };
    function check(bool $ok, string $message): void
    {
        if (!$ok) {
            throw new RuntimeException($message);
        }
    }

    $_SESSION = ['glpiactiveprofile' => ['id' => 2], 'glpi_currenttime' => '2026-03-01 10:00:00'];
    Settings::$values = ['protect_date' => '1', 'date_profiles' => '12,3', 'close_types' => '4,7',
        'observer' => 'wait', 'rejection' => 'close', 'reject_types' => '4,5'];
    $ticket = new Ticket();
    $ticket->input = ['date' => null, 'name' => 'test'];
    Rules::beforeUpdate($ticket);
    check($ticket->input === ['name' => 'test'], 'date only, exact profile');
    $ticket->input['date'] = '2025-01-01';
    $_SESSION['glpiactiveprofile']['id'] = 3;
    Rules::protectDate($ticket);
    check(isset($ticket->input['date']), 'active exception');
    unset($_SESSION['glpiactiveprofile']);
    Rules::protectDate($ticket);
    check(!isset($ticket->input['date']), 'no profile is not exempt');

    $solution = new ITILSolution();
    $solve = static function () use ($ticket, $solution): int {
        $ticket->input = ['_trigger' => $solution, 'status' => Ticket::SOLVED];
        Rules::beforeUpdate($ticket);
        return $ticket->input['status'];
    };
    check($solve() === Ticket::CLOSED && $ticket->input['_accepted'], 'single native close');
    Rules::afterUpdate($ticket);
    check(!CommonITILObject_CommonITILObject::$changes, 'no propagation without successful close');
    $solve();
    $ticket->fields['status'] = Ticket::CLOSED;
    $ticket->updates = ['status'];
    Rules::afterUpdate($ticket);
    Rules::afterUpdate($ticket);
    check(CommonITILObject_CommonITILObject::$changes === [[Ticket::class, 11, ['status' => Ticket::SOLVED]]],
        'preserve native solved propagation to duplicates exactly once');
    $ticket->fields['status'] = Ticket::WAITING;
    $ticket->updates = [];
    Ticket::$denied = [Ticket::CLOSED];
    check($solve() === Ticket::SOLVED, 'denied close');
    Ticket::$denied = [];
    $solution->fields['solutiontypes_id'] = 0;
    check($solve() === Ticket::SOLVED, 'no type');
    $solution->fields['solutiontypes_id'] = 4;
    Session::$cron = true;
    check($solve() === Ticket::SOLVED, 'cron solution unchanged');

    $mail = ['_job' => $ticket, 'users_id' => 7, '_mailgate' => 2, '_auto_import' => 1, '_reopen' => 1];
    $reply = new ITILFollowup($mail);
    Rules::prepareFollowup($reply);
    check(!isset($reply->input['_reopen']) && isset($reply->input['_no_reopen']), 'mail observer waits');
    Session::$cron = false;
    Settings::$values['observer'] = 'reopen';
    $public = ['_job' => $ticket, 'users_id' => 7];
    $reply->input = ['pending' => 1] + $public;
    Rules::prepareFollowup($reply);
    check(isset($reply->input['_reopen']) && !isset($reply->input['pending']), 'observer reopens');
    foreach (['is_private', '_do_not_compute_status', '_no_reopen', '_disablenotif', 'last_bump_date'] as $guard) {
        $reply->input = [$guard => 1] + $public;
        Rules::prepareFollowup($reply);
        check(!isset($reply->input['_reopen']), $guard);
    }
    foreach ([CommonITILActor::ASSIGN, CommonITILActor::REQUESTER] as $role) {
        $ticket->groups = [$role => 17];
        $reply->input = $public;
        Rules::prepareFollowup($reply);
        check($reply->input === $public, 'mixed role');
    }
    $ticket->groups = [];
    $ticket->fields['status'] = Ticket::SOLVED;
    $ticket->users = [CommonITILActor::ASSIGN => 8, CommonITILActor::REQUESTER => 7];
    $reject = static function (array $extra = [], int $native = Ticket::ASSIGNED) use ($ticket, $reply): int {
        $reply->input = $extra + ['itemtype' => Ticket::class, 'items_id' => 11, 'requesttypes_id' => '0', 'add_reopen' => ''];
        Rules::beforeFollowup($reply);
        unset($reply->input['add_reopen']);
        $reply->input['_reopen'] = 1;
        $ticket->input = ['_trigger' => $reply, 'status' => $native];
        Rules::beforeUpdate($ticket);
        return $ticket->input['status'];
    };
    foreach ([['add_reopen' => 1], ['_mailgate' => 1], ['_add' => ''], ['requesttypes_id' => 3], ['add_close' => '']] as $other) {
        check($reject($other) === Ticket::ASSIGNED, 'not a refusal');
    }
    $ticket->approve = false;
    check($reject() === Ticket::ASSIGNED, 'approval rights');
    $ticket->approve = true;
    ITILSolution::$last['solutiontypes_id'] = 7;
    check($reject() === Ticket::ASSIGNED, 'wrong rejection type');
    ITILSolution::$last['solutiontypes_id'] = 4;
    Settings::$values['rejection'] = 'reopen';
    check($reject() === Ticket::INCOMING, 'back to new');
    Settings::$values['rejection'] = 'assign';
    check($reject([], Ticket::INCOMING) === Ticket::ASSIGNED, 'processing');
    unset($ticket->users[CommonITILActor::ASSIGN]);
    check($reject([], Ticket::INCOMING) === Ticket::ASSIGNED && !$ticket->countUsers(CommonITILActor::ASSIGN), 'resume without inventing an assignee');
    Ticket::$denied = [Ticket::ASSIGNED];
    check($reject([], Ticket::INCOMING) === Ticket::INCOMING, 'no forbidden processing transition');
    Ticket::$denied = [];
    $ticket->users[CommonITILActor::ASSIGN] = 8;
    Settings::$values['rejection'] = 'close';
    check($reject() === Ticket::CLOSED && !isset($ticket->input['_accepted']), 'refusal is not approval');
    Rules::afterUpdate($ticket);
    check(!$DB->writes, 'no write without status change');
    $reject();
    $ticket->fields['status'] = Ticket::CLOSED;
    $ticket->updates = ['status'];
    Rules::afterUpdate($ticket);
    Rules::afterUpdate($ticket);
    check(count($DB->writes) === 1 && $DB->writes[0][0]['status'] === CommonITILValidation::REFUSED
        && $DB->writes[0][1] === ['id' => 42, 'itemtype' => Ticket::class, 'items_id' => 11, 'status' => 2], 'refused once');
    check(count(CommonITILObject_CommonITILObject::$changes) === 1, 'no propagation on refusal');
    echo "Ticket rules OK\n";
}
