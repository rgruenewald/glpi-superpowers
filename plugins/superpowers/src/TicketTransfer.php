<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Profile_User;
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

    private static function assignments(int $id): array
    {
        $where = ['tickets_id' => $id, 'type' => CommonITILActor::ASSIGN];
        return [
            Ticket_User::class => (new Ticket_User())->find($where, 'id'),
            Group_Ticket::class => (new Group_Ticket())->find($where, 'id'),
        ];
    }

    private static function revision(Ticket $ticket, array $actors): string
    {
        return hash('sha256', serialize([$ticket->fields, $actors]));
    }

    private static function canNote(Ticket $ticket): bool
    {
        return Session::haveRight(ITILFollowup::$rightname, ITILFollowup::SEEPRIVATE)
            && $ticket->canAddFollowups() && !Ticket::getMergedTickets((int) $ticket->getID());
    }

    public static function choices(Ticket $ticket): array
    {
        global $DB;
        $from = (int) $ticket->getEntityID();
        $accessible = array_map('intval', Profile_User::getEntitiesForProfileByUser(
            (int) Session::getLoginUserID(), (int) ($_SESSION['glpiactiveprofile']['id'] ?? 0), true,
        ));
        // A transfer clears assignments, so entity access alone cannot guarantee ticket visibility.
        $readsAll = Session::haveRight(Ticket::$rightname, Ticket::READALL);
        $targets = [];
        $source = null;
        foreach ($DB->request(['SELECT' => ['id', 'completename', 'name', 'entities_id'], 'FROM' => Entity::getTable(), 'ORDERBY' => 'completename']) as $row) {
            $id = (int) $row['id'];
            if ($id === $from) {
                $source = $row['completename'];
            } else {
                $outside = !in_array($id, $accessible, true);
                $targets[] = [
                    'id' => $id, 'name' => $row['completename'], 'label' => $row['name'],
                    'parent' => $row['entities_id'], 'outside' => $outside,
                    'mayLoseAccess' => $outside || !$readsAll,
                ];
            }
        }
        return [
            'source' => $source, 'targets' => $targets, 'note' => self::canNote($ticket),
            'revision' => self::revision($ticket, self::assignments((int) $ticket->getID())),
        ];
    }

    public static function move(int $id, int $to, string $revision, string $note): void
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
            $status = Ticket::INCOMING;
            if ($to === (int) $ticket->getEntityID() || !(new Entity())->getFromDB($to)) {
                throw new AccessDeniedHttpException();
            }
            if (!hash_equals(self::revision($ticket, $actors), $revision)
                || ((int) $ticket->fields['status'] !== $status && !Ticket::isAllowedStatus($ticket->fields['status'], $status))
                || mb_strlen($note) > 4000 || ($note !== '' && !self::canNote($ticket))) {
                throw new AccessDeniedHttpException();
            }
            $category = Ticket::isCategoryValid(['entities_id' => $to] + $ticket->fields)
                ? (int) $ticket->fields['itilcategories_id'] : 0;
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
                foreach ($rows as $row) {
                    if (!(new $class())->delete(['id' => $row['id'], '_do_not_compute_status' => true, '_disablenotif' => true], true)) {
                        throw new RuntimeException('assignment');
                    }
                }
            }
            if (!$ticket->update(['id' => $id, 'entities_id' => $to, 'status' => $status, 'itilcategories_id' => $category])) {
                throw new DomainException('update');
            }
            if ($note !== '') {
                $entry = new ITILFollowup();
                $noteId = $entry->add([
                    'itemtype' => Ticket::class, 'items_id' => $id, 'users_id' => Session::getLoginUserID(),
                    'is_private' => 1, 'content' => '<p>' . nl2br(htmlescape($note)) . '</p>',
                ]);
                if (!$noteId || !$entry->getFromDB($noteId) || !$entry->fields['is_private']
                    || (int) $entry->fields['items_id'] !== $id || $entry->fields['itemtype'] !== Ticket::class) {
                    throw new DomainException('note');
                }
            }
            // Business rules and timeline hooks may have changed the requested outcome.
            $after = self::assignments($id);
            if (!$ticket->getFromDB($id) || (int) $ticket->getEntityID() !== $to || (int) $ticket->fields['status'] !== $status
                || $after[Ticket_User::class] || $after[Group_Ticket::class]) {
                throw new DomainException('update');
            }
            $DB->commit();
        } catch (Throwable $e) {
            $DB->rollBack();
            throw $e;
        }
    }
}
