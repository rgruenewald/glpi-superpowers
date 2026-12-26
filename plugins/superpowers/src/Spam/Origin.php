<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Spam;

use DomainException;
use Laminas\Mail\Storage\Message;
use MailCollector;
use Ticket;

final readonly class Origin
{
    public function __construct(public string $sender, public bool $direct, public ?Ticket $ticket) {}

    public static function inspect(Receiver $receiver, Message $message, string $raw): self
    {
        $collector = new MailCollector();
        $collector->getFromDB($receiver->id);
        $fields = $collector->getHeaders($message);
        $sender = Entries::normalize((string) $fields['from']);
        if (!str_contains($sender, '@')) {
            throw new DomainException('sender');
        }
        $head = explode("\r\n\r\n", $raw, 2)[0];
        // A single From address, not proof of identity. Never infer a
        // mailbox from Reply-To, a display name or forwarded text.
        if (preg_match('/(?<!\r)\n|\r(?!\n)/', $head)
            || preg_match_all('/^From\h*:/im', $head) !== 1
            || count($message->getHeader('from')->getAddressList()) !== 1) {
            throw new DomainException('sender');
        }
        $direct = !preg_match('/^(?:Resent-[^:]+|Sender|X-Forwarded-[^:]+|List-Id)\h*:/im', $head)
            && !preg_match('/^\s*(?:fw|fwd|wg|tr|rv)\s*:/i', $fields['subject']);
        $item = $collector->getItemFromHeaders($message);
        return new self($sender, $direct, $item instanceof Ticket ? $item : null);
    }

    public function participant(int $entity): bool
    {
        global $DB, $CFG_GLPI;
        if (!$this->direct || !$this->ticket || !empty($this->ticket->fields['is_deleted'])
            || (int) $this->ticket->fields['status'] === Ticket::CLOSED
            || (int) $this->ticket->fields['entities_id'] !== $entity) {
            return false;
        }
        $users = [];
        foreach ($DB->request(['FROM' => 'glpi_useremails', 'WHERE' => ['email' => $this->sender]]) as $row) {
            if (strtolower($row['email']) === $this->sender) {
                $users[(int) $row['users_id']] = true;
            }
        }
        if (count($users) > 1) {
            return false;
        }
        $id = (int) array_key_first($users);
        if ($id && !countElementsInTable('glpi_users', ['id' => $id, 'is_active' => 1, 'is_deleted' => 0])) {
            return false;
        }
        $ticket = $this->ticket->getID();
        if ((new \Supplier_Ticket())->isSupplierEmail($ticket, $this->sender)) {
            foreach ($DB->request(['FROM' => 'glpi_suppliers', 'WHERE' => ['email' => $this->sender, 'is_deleted' => 0]]) as $supplier) {
                if (strtolower($supplier['email']) === $this->sender && countElementsInTable('glpi_suppliers_tickets', [
                    'tickets_id' => $ticket, 'suppliers_id' => $supplier['id'], 'type' => \CommonITILActor::ASSIGN,
                ])) {
                    return true;
                }
            }
        }
        if (empty($CFG_GLPI['use_anonymous_followups']) && (!$id || !$this->ticket->canUserAddFollowups($id))) {
            return false;
        }
        if ($id) {
            // Match GLPI's validation participation, not general ADDALLITEM permission.
            if (countElementsInTable('glpi_ticketvalidations', [
                'tickets_id' => $ticket, \TicketValidation::getTargetCriteriaForUser($id, true),
            ])) {
                return true;
            }
            $groups = array_column(\Group_User::getUserGroups($id, ['entities_id' => $entity]), 'id');
            if ((int) ($this->ticket->fields['users_id_recipient'] ?? 0) === $id || ($groups && countElementsInTable(
                'glpi_groups_tickets', ['tickets_id' => $ticket, 'groups_id' => $groups]
            ))) {
                return true;
            }
        }
        foreach ($DB->request(['FROM' => 'glpi_tickets_users', 'WHERE' => [
            'tickets_id' => $this->ticket->getID(), 'users_id' => $id,
        ]]) as $actor) {
            if ($id > 0 || strtolower((string) $actor['alternative_email']) === $this->sender) {
                return true;
            }
        }
        return false;
    }
}
