<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use ITILFollowup;
use Session;
use Ticket;
use User;

/** Public conversation only. GLPI owns the outer ticket query, ACLs and pagination. */
final class TicketActivity
{
    private const TABLE = 'glpi_plugin_superpowers_readmarks';
    // Native followup IDs are unsigned INT. Each manual unread action needs its
    // own event ID so a delayed tab cannot undo a second unread on the same message.
    private const FIRST_MANUAL = 4294967296;
    public const MAX_EVENT = 9007199254740991; // JavaScript Number.MAX_SAFE_INTEGER

    public static function enabled(string $view): bool
    {
        global $DB;
        return Session::getLoginUserID() > 0 && Session::getCurrentInterface() === 'central'
            && WorkspaceSettings::enabled($view) && Ticket::canView()
            && (Session::haveRight(ITILFollowup::$rightname, ITILFollowup::SEEPUBLIC)
                || Session::haveRight(ITILFollowup::$rightname, ITILFollowup::SEEPRIVATE))
            && $DB->tableExists(self::TABLE);
    }

    /** A personal filter needs a permitted way to acknowledge the ticket. */
    public static function filters(): array
    {
        if (!self::enabled('overview')) {
            return [];
        }
        return self::enabled('details') ? StandardFilters::ACTIVITY
            : array_diff_key(StandardFilters::ACTIVITY, ['unread' => true, 'customer' => true]);
    }

    public static function purge(Ticket|User $item): void
    {
        global $DB;
        if ($DB->tableExists(self::TABLE)) {
            $DB->delete(self::TABLE, [$item instanceof Ticket ? 'tickets_id' : 'users_id' => (int) $item->getID()]);
        }
    }

    /** Column names and expressions are fixed, never supplied by a search request. */
    private static function expressions(int $user): array
    {
        $cursor = '(SELECT m.event_id FROM ' . self::TABLE . " m WHERE m.users_id=$user AND m.tickets_id=TABLE.id)";
        $public = "f.itemtype='Ticket' AND f.items_id=TABLE.id AND f.is_private=0";
        $requester = 'EXISTS (SELECT 1 FROM glpi_tickets_users r WHERE r.tickets_id=TABLE.id AND r.type=1 AND r.users_id=f.users_id)';
        $assigned = 'EXISTS (SELECT 1 FROM glpi_tickets_users a WHERE a.tickets_id=TABLE.id AND a.type=2 AND a.users_id=f.users_id)';
        $sent = "EXISTS (SELECT 1 FROM glpi_plugin_superpowers_logs l WHERE l.tickets_id=TABLE.id AND l.followups_id=f.id AND l.status='sent')";
        $customer = "f.users_id>0 AND $requester AND NOT $assigned AND NOT $sent";
        $agent = "($sent OR (f.users_id>0 AND $assigned AND NOT $requester))";
        $relevant = "$public AND f.users_id<>$user AND ($agent OR ($customer))";
        // Ignore anonymous automation before selecting the last author. A named but
        // ambiguous author is not evidence that the customer is still waiting.
        // Walk GLPI's (itemtype, items_id) index backwards and stop at the first qualifying ID.
        $latest = "(SELECT f.id FROM glpi_itilfollowups f WHERE $public AND (f.users_id>0 OR $sent) ORDER BY f.id DESC LIMIT 1)";
        $lastFrom = static fn(string $role): string => "EXISTS (SELECT 1 FROM glpi_itilfollowups f WHERE f.id=$latest AND $role)";
        $open = 'TABLE.status IN (1,2,3,4)';
        $initial = 'EXISTS (SELECT 1 FROM glpi_tickets_users r WHERE r.tickets_id=TABLE.id AND r.type=1 AND r.users_id>0 AND r.users_id=TABLE.users_id_recipient)';
        $first = "($initial AND $latest IS NULL)";
        $needsReply = "($open AND ($first OR " . $lastFrom($customer) . '))';
        $teamReply = "EXISTS (SELECT 1 FROM glpi_itilfollowups f WHERE $public AND $agent)";
        // A task assigned to the current user is visible under CommonITILTask::canViewItem.
        $task = "s.tickets_id=TABLE.id AND s.users_id_tech=$user AND s.state=1 AND s.begin IS NOT NULL";
        $manual = self::FIRST_MANUAL;
        $after = "(COALESCE($cursor,0)=0 OR $cursor>=$manual OR f.id>$cursor)";
        return [
            'unread' => "(COALESCE($cursor,0)>=$manual OR ($cursor IS NULL AND TABLE.users_id_recipient<>$user AND $initial) OR EXISTS (SELECT 1 FROM glpi_itilfollowups f WHERE $relevant AND $after))",
            'reply' => $needsReply,
            'unanswered' => "($needsReply AND NOT $teamReply)",
            'awaiting' => '(TABLE.status=4 AND ' . $lastFrom($agent) . ')',
            'customer' => "($open AND EXISTS (SELECT 1 FROM glpi_itilfollowups f WHERE $public AND $customer AND f.users_id<>$user AND $after))",
            'due' => "($open AND TABLE.time_to_resolve>=CURRENT_DATE AND TABLE.time_to_resolve<CURRENT_DATE + INTERVAL 1 DAY)",
            'scheduled' => "($open AND EXISTS (SELECT 1 FROM glpi_tickettasks s WHERE $task AND s.begin>=CURRENT_DATE AND s.begin<CURRENT_DATE + INTERVAL 1 DAY))",
            'pastdue' => "($open AND EXISTS (SELECT 1 FROM glpi_tickettasks s WHERE $task AND s.begin<CURRENT_TIMESTAMP))",
            'answered' => "($open AND EXISTS (SELECT 1 FROM glpi_tickettasks s WHERE $task AND EXISTS (SELECT 1 FROM glpi_itilfollowups f WHERE $public AND $customer AND f.users_id<>$user AND f.date_creation>s.date_mod)))",
            'cursor' => $cursor,
            'event' => "COALESCE((SELECT MAX(f.id) FROM glpi_itilfollowups f WHERE $relevant),0)",
        ];
    }

    public static function options(): array
    {
        $filters = self::filters();
        if (!$filters) {
            return [];
        }
        $labels = StandardFilters::editor()['labels'];
        $expressions = self::expressions((int) Session::getLoginUserID());
        $options = [];
        foreach ($filters as $key => $id) {
            $options[] = [
                'id' => $id, 'table' => 'glpi_tickets', 'field' => 'sp_' . $key,
                'name' => $labels[$key], 'datatype' => 'bool', 'computation' => $expressions[$key],
                'nosearch' => false, 'nosort' => true, 'nometa' => true,
            ];
        }
        return $options;
    }

    /** Only for a ticket already checked with Ticket::can(READ). */
    public static function answered(int $id): bool
    {
        global $DB;
        $answered = str_replace('TABLE.', 't.', self::expressions((int) Session::getLoginUserID())['answered']);
        $result = $DB->doQuery("SELECT $answered AS answered FROM glpi_tickets t WHERE t.id=$id");
        return (bool) $DB->fetchAssoc($result)['answered'];
    }

    /** Only for a ticket already checked with Ticket::can(READ). */
    public static function state(Ticket $ticket): array
    {
        global $DB;
        $id = (int) $ticket->getID();
        $sql = self::expressions((int) Session::getLoginUserID());
        $columns = str_replace('TABLE.', 't.', $sql['event'] . ' AS latest, ' . $sql['unread'] . ' AS unread, ' . $sql['answered'] . ' AS answered, ' . $sql['cursor'] . ' AS read_cursor');
        $result = $DB->doQuery("SELECT $columns FROM glpi_tickets t WHERE t.id=$id");
        $row = $DB->fetchAssoc($result);
        return ['event' => (int) $row['latest'], 'unread' => (bool) $row['unread'], 'answered' => (bool) $row['answered'],
            'cursor' => isset($row['read_cursor']) ? (int) $row['read_cursor'] : null];
    }

    /** All tabs must still be acting on the read cursor they actually displayed. */
    public static function mark(Ticket $ticket, int $seen, bool $read, ?int $expected): array
    {
        global $DB;
        $state = self::state($ticket);
        if ($state['event'] !== $seen || $state['cursor'] !== $expected || $state['unread'] !== $read) {
            return $state + ['changed' => true];
        }
        $user = (int) Session::getLoginUserID();
        $id = (int) $ticket->getID();
        $next = $read ? $seen : random_int(self::FIRST_MANUAL, self::MAX_EVENT);
        // Compare and write in one statement, even if another tab acts after state().
        if ($expected === null) {
            $DB->doQuery('INSERT INTO ' . self::TABLE . " (users_id,tickets_id,event_id) VALUES ($user,$id,$next)
                ON DUPLICATE KEY UPDATE event_id=event_id");
        } else {
            $DB->update(self::TABLE, ['event_id' => $next], [
                'users_id' => $user, 'tickets_id' => $id, 'event_id' => $expected,
            ]);
        }
        $result = self::state($ticket);
        return $result['cursor'] === $next ? $result : $result + ['changed' => true];
    }
}
