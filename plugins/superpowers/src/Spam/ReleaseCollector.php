<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Spam;

use ITILFollowup;
use DomainException;
use Laminas\Mail\Storage\Message;
use MailCollector;
use Profile;
use Ticket;

/** Single-message import. Never run collect(), which clears unrelated rejections,
 * advances the receiver clock and may immediately send refusal responses. */
final class ReleaseCollector extends MailCollector
{
    public static function getTable($classname = null)
    {
        return parent::getTable(MailCollector::class);
    }

    /** @return array{int, ?int} GLPI ticket and optional followup */
    public function import(Receiver $receiver, Message $mail, Origin $origin): array
    {
        global $CFG_GLPI;
        $uid = 'release-' . bin2hex(random_bytes(16));
        // GLPI initializes this only in getAttached(), skipped when downloads are disabled.
        $this->addtobody = '';
        // A release can run in a long-lived process with a stale mail-rule cache.
        \SingletonRuleList::getInstance(\RuleMailCollector::class, 0)->load = 0;
        (new \RuleMailCollectorCollection())->getCollectionDatas(1, 1);
        $input = $this->buildTicket($uid, $mail, ['mailgates_id' => $receiver->id, 'play_rules' => true]);
        if (!empty($input['_blacklisted']) || isset($input['_refuse_email_with_response'])
            || isset($input['_refuse_email_no_response']) || isset($input['_linkedto'])) {
            throw new DomainException('import');
        }
        $reply = isset($input['tickets_id']);
        if (!$reply && ($origin->ticket !== null
            || (int) ($input['entities_id'] ?? -1) !== $receiver->entity
            || (!$CFG_GLPI['use_anonymous_helpdesk'] && !Profile::haveUserRight(
                $input['_users_id_requester'], 'ticket', CREATE, $receiver->entity
            )))) {
            throw new DomainException('import');
        }
        $previous = $_SESSION['mailcollector_user'] ?? null;
        $_SESSION['mailcollector_user'] = $input['users_id'] ?: $origin->sender;
        Quarantine::remember($receiver, $uid, $origin);
        try {
            if ($reply) {
                global $DB;
                $id = (int) $input['tickets_id'];
                $ticket = new Ticket();
                $locked = $DB->doQuery("SELECT * FROM glpi_tickets WHERE id = $id FOR UPDATE");
                $row = $DB->fetchAssoc($locked);
                if (!$row || $id !== (int) $origin->ticket?->getID() || !$ticket->can($id, READ)
                    || $row != $ticket->fields || !(new Origin($origin->sender, $origin->direct, $ticket))->participant($receiver->entity)
                    || (!$CFG_GLPI['use_anonymous_followups'] && !$input['_supplier_email']
                        && (!$input['_users_id_requester'] || !$ticket->canUserAddFollowups($input['_users_id_requester'])))) {
                    throw new DomainException('import');
                }
                $input['itemtype'] = Ticket::class;
                $input['items_id'] = $id;
                unset($input['tickets_id']);
                if ($input['_supplier_email'] && \Entity::getUsedConfig('suppliers_as_private', $receiver->entity)) {
                    $input['is_private'] = true;
                }
                $followup = (int) (new ITILFollowup())->add($input);
                if (!$followup || !countElementsInTable('glpi_itilfollowups', [
                    'id' => $followup, 'itemtype' => Ticket::class, 'items_id' => $id,
                ])) {
                    throw new DomainException('import');
                }
                return [$id, $followup];
            }
            $ticket = new Ticket();
            $id = (int) $ticket->add($input);
            if (!$id || !$ticket->getFromDB($id) || (int) $ticket->fields['entities_id'] !== $receiver->entity
                || !countElementsInTable(Quarantine::SOURCES, ['id' => $id, 'mailcollectors_id' => $receiver->id])) {
                throw new DomainException('import');
            }
            return [$id, null];
        } finally {
            Quarantine::clear($receiver->id);
            unset($_SESSION['mailcollector_user']);
            if ($previous !== null) {
                $_SESSION['mailcollector_user'] = $previous;
            }
        }
    }
}
