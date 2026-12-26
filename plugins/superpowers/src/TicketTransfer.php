<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Group;
use Profile;
use Profile_User;
use User;
use DomainException;
use Item_Ticket;
use Ticket_Contract;
use SLA;
use Location;
use RuntimeException;
use Throwable;

use CommonITILActor;
use Entity;
use Glpi\Exception\Http\AccessDeniedHttpException;
use Group_Ticket;
use ITILFollowup;
use Session;
use Ticket;
use Ticket_User;

/** A one-way handoff, never a change of the agent's active entities. */
final class TicketTransfer
{
    public static function source(int $id): Ticket
    {
        $ticket = new Ticket();
        $profile = (string) ($_SESSION['glpiactiveprofile']['id'] ?? 0);
        if ($id < 1 || !Board::canUseDetails() || !in_array($profile, explode(',', WorkspaceSettings::get('transfer_profiles')), true)
            || !Session::haveRight(Ticket::$rightname, UPDATE) || !$ticket->can($id, READ)
            || !$ticket->can($id, UPDATE) || $ticket->isDeleted() || $ticket->isSolved(true)) {
            throw new AccessDeniedHttpException();
        }
        return $ticket;
    }

    // Match CommonDBTM::find(): keep complete rows keyed by relation ID.
    private static function assignedRows(array $rows, int $type): array
    {
        $assigned = [];
        foreach ($rows as $row) {
            if ((int) $row['type'] === $type) {
                $assigned[$row['id']] = $row;
            }
        }
        return $assigned;
    }

    public static function assignments(int $id, ?array $relations = null): array
    {
        $where = ['tickets_id' => $id, 'type' => CommonITILActor::ASSIGN];
        return [
            Ticket_User::class => $relations === null
                ? (new Ticket_User())->find($where, 'id')
                : self::assignedRows($relations['glpi_tickets_users'], $where['type']),
            Group_Ticket::class => $relations === null
                ? (new Group_Ticket())->find($where, 'id')
                : self::assignedRows($relations['glpi_groups_tickets'], $where['type']),
        ];
    }

    public static function revision(Ticket $ticket, ?array $actors = null): string
    {
        $actors ??= self::assignments((int) $ticket->getID());
        return hash('sha256', serialize([$ticket->fields, $actors]));
    }

    private static function noteInput(int $id, string $note): array
    {
        return [
            'itemtype' => Ticket::class, 'items_id' => $id, 'users_id' => Session::getLoginUserID(),
            '_no_reopen' => 1, '_do_not_compute_status' => 1,
            'is_private' => 1, 'content' => '<p>' . nl2br(htmlescape($note)) . '</p>',
        ];
    }

    /** Caller holds the ticket lock and checked access before any change of entity. */
    public static function addPrivateNote(int $id, string $note): void
    {
        $entry = new ITILFollowup();
        $noteId = $entry->add(self::noteInput($id, $note));
        if (!$noteId || !$entry->getFromDB($noteId) || !$entry->fields['is_private']
            || (int) $entry->fields['items_id'] !== $id || $entry->fields['itemtype'] !== Ticket::class) {
            throw new DomainException('note');
        }
    }

    public static function canNote(Ticket $ticket, string $note = ''): bool
    {
        $id = (int) $ticket->getID();
        $input = self::noteInput($id, $note);
        return Session::haveRight(ITILFollowup::$rightname, ITILFollowup::SEEPRIVATE)
            && (new ITILFollowup())->can(-1, CREATE, $input) && !Ticket::getMergedTickets($id);
    }

    public static function choices(Ticket $ticket, ?array $actors = null): array
    {
        global $DB;
        $from = (int) $ticket->getEntityID();
        $accessible = array_fill_keys(array_map('intval', Profile_User::getEntitiesForProfileByUser(
            (int) Session::getLoginUserID(), (int) ($_SESSION['glpiactiveprofile']['id'] ?? 0), true,
        )), true);
        // Entity access alone cannot guarantee ticket visibility after a move.
        $readsAll = Session::haveRight(Ticket::$rightname, Ticket::READALL);
        $targets = [];
        $source = null;
        foreach ($DB->request(['SELECT' => ['id', 'completename', 'name', 'entities_id'], 'FROM' => Entity::getTable(), 'ORDERBY' => 'completename']) as $row) {
            $id = (int) $row['id'];
            if ($id === $from) {
                $source = $row['completename'];
            } else {
                $outside = !isset($accessible[$id]);
                $targets[] = [
                    'id' => $id, 'name' => $row['completename'], 'label' => $row['name'],
                    'parent' => $row['entities_id'], 'outside' => $outside,
                    'mayLoseAccess' => $outside || !$readsAll,
                ];
            }
        }
        return [
            'source' => $source, 'targets' => $targets, 'note' => self::canNote($ticket),
            'revision' => self::revision($ticket, $actors),
        ];
    }

    /** Compute the same outcome for confirmation and for the locked write. */
    private static function plan(Ticket $ticket, array $actors, int $to, string $revision): array
    {
        $from = (int) $ticket->getEntityID();
        if ($to === $from || !(new Entity())->getFromDB($to)
            || !hash_equals(self::revision($ticket, $actors), $revision)) {
            throw new AccessDeniedHttpException();
        }
        $users = array_filter($actors[Ticket_User::class], static function (array $row) use ($from, $to): bool {
            $user = (int) $row['users_id'];
            return $user > 0 && User::isValidUserForEntity($user, $to)
                && Profile::haveUserRight($user, Ticket::$rightname, Ticket::OWN, $from)
                && Profile::haveUserRight($user, Ticket::$rightname, Ticket::OWN, $to);
        });
        $groups = array_filter($actors[Group_Ticket::class], static function (array $row) use ($to): bool {
            return (new Group())->getFromDBByCrit(['id' => (int) $row['groups_id'], 'is_assign' => 1]
                + getEntitiesRestrictCriteria(Group::getTable(), '', $to, true));
        });
        $kept = [Ticket_User::class => $users, Group_Ticket::class => $groups];
        $current = (int) $ticket->fields['status'];
        $status = $users || $groups ? $current : Ticket::INCOMING;
        if ($current !== $status && !Ticket::isAllowedStatus($current, $status)) {
            throw new AccessDeniedHttpException();
        }
        $category = Ticket::isCategoryValid(['entities_id' => $to] + $ticket->fields)
            ? (int) $ticket->fields['itilcategories_id'] : 0;
        return [
            'kept' => $kept, 'status' => $status, 'category' => $category,
            'confirmation' => hash('sha256', serialize([$revision, $to, $kept, $status, $category])),
        ];
    }

    public static function preview(Ticket $ticket, int $to, string $revision): array
    {
        $actors = self::assignments((int) $ticket->getID());
        $plan = self::plan($ticket, $actors, $to, $revision);
        return [
            'confirmation' => $plan['confirmation'], 'status' => Ticket::getStatus($plan['status']),
            'losesCategory' => !$plan['category'] && !empty($ticket->fields['itilcategories_id']),
            'users' => count($plan['kept'][Ticket_User::class]), 'totalUsers' => count($actors[Ticket_User::class]),
            'groups' => count($plan['kept'][Group_Ticket::class]), 'totalGroups' => count($actors[Group_Ticket::class]),
        ];
    }

    public static function move(int $id, int $to, string $revision, string $note, string $confirmation): void
    {
        global $DB;
        self::source($id);
        $DB->beginTransaction();
        try {
            $DB->doQuery('SELECT id FROM glpi_tickets WHERE id = ' . $id . ' FOR UPDATE');
            $DB->doQuery('SELECT id FROM glpi_tickets_users WHERE tickets_id = ' . $id . ' FOR UPDATE');
            $DB->doQuery('SELECT id FROM glpi_groups_tickets WHERE tickets_id = ' . $id . ' FOR UPDATE');
            $ticket = self::source($id);
            $actors = self::assignments($id);
            $plan = self::plan($ticket, $actors, $to, $revision);
            $status = $plan['status'];
            if (!hash_equals($plan['confirmation'], $confirmation)
                || mb_strlen($note) > 4000 || ($note !== '' && !self::canNote($ticket, $note))) {
                throw new AccessDeniedHttpException();
            }
            $category = $plan['category'];
            $template = $ticket->getITILTemplateToUse(0, $ticket->fields['type'], $category, $to);
            if (!$category && $template->isMandatoryField('itilcategories_id')) {
                throw new DomainException('category');
            }
            // Do not silently detach or move assets, contracts or a linked supplier.
            if ($ticket->countSuppliers(CommonITILActor::ASSIGN) || (new Item_Ticket())->find(['tickets_id' => $id])
                || (new Ticket_Contract())->find(['tickets_id' => $id]) || $ticket->getOlasData()) {
                throw new DomainException('links');
            }
            foreach (['slas_id_tto' => SLA::class, 'slas_id_ttr' => SLA::class,
                'locations_id' => Location::class] as $field => $class) {
                $linked = (int) $ticket->fields[$field];
                if ($linked && !(new $class())->getFromDBByCrit(['id' => $linked]
                    + getEntitiesRestrictCriteria($class::getTable(), '', $to, true))) {
                    throw new DomainException('links');
                }
            }
            foreach ($actors as $class => $rows) {
                foreach (array_diff_key($rows, $plan['kept'][$class]) as $row) {
                    if (!(new $class())->delete(['id' => $row['id'], '_do_not_compute_status' => true, '_disablenotif' => true], true)) {
                        throw new RuntimeException('assignment');
                    }
                }
            }
            if (!$ticket->update(['id' => $id, 'entities_id' => $to, 'status' => $status, 'itilcategories_id' => $category])) {
                throw new DomainException('update');
            }
            if ($note !== '') {
                self::addPrivateNote($id, $note);
            }
            // Business rules and timeline hooks may have changed the requested outcome.
            $after = self::assignments($id);
            if (!$ticket->getFromDB($id) || (int) $ticket->getEntityID() !== $to || (int) $ticket->fields['status'] !== $status
                || (int) $ticket->fields['itilcategories_id'] !== $category || $after !== $plan['kept']) {
                throw new DomainException('update');
            }
            $DB->commit();
        } catch (Throwable $e) {
            $DB->rollBack();
            throw $e;
        }
    }
}
