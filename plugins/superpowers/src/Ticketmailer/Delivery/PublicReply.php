<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Ticketmailer\Delivery;

use InvalidArgumentException;
use ITILFollowup;
use PluginSuperpowersActionstate as Action;
use PluginSuperpowersComposer as Composer;
use PluginSuperpowersHistory as History;
use PluginSuperpowersSubmission as Submission;
use PluginSuperpowersTicketupdate as Update;
use PluginSuperpowersTimeline as Timeline;
use PluginSuperpowersTimelineAction as Policy;
use RuntimeException;
use Throwable;
use Ticket;

/** Local action only. Shares the email claim, never constructs a mail payload. */
final class PublicReply
{
    /** @var resource|null */
    private mixed $lock = null;

    public function save(array $post, int $user): int
    {
        global $DB;
        $id = (int) ($post['tickets_id'] ?? 0);
        $context = Action::replyContext((string) ($post['reply_token'] ?? ''), $id, $user);
        $ticket = new Ticket();
        if (!$context || !$ticket->getFromDB($id) || !Policy::canUse($ticket) || $ticket->isDeleted()) {
            throw new InvalidArgumentException(__('Not allowed.', 'superpowers'));
        }
        $this->lock = Action::lock($context);
        if (Action::state($context)['phase'] !== 'open' || $context['expires'] <= time()) {
            throw new InvalidArgumentException(__('This message has already been submitted. Check the ticket before sending again.', 'superpowers'));
        }
        $submission = Submission::publicReply($post);
        $message = Composer::readMessage($post, $id, $submission);
        $body = Timeline::sanitizeHtml($message['body_html']);
        $uploadRoot = Action::uploads($context);
        [$files, , $errors] = Composer::readUploads($post, $uploadRoot, $body);
        if ($message['errors'] || $errors) {
            throw new InvalidArgumentException($message['errors'][0] ?? $errors[0]);
        }
        if (!Composer::hasBodyText($body)) {
            throw new InvalidArgumentException(__('Body is required.', 'superpowers'));
        }
        // A crash or uncertain commit must block both resubmission and dispatch.
        $DB->beginTransaction();
        try {
            $DB->doQuery("SELECT id FROM glpi_tickets WHERE id = $id FOR UPDATE");
            $submission->validate($ticket);
            if ($ticket->isDeleted() || !Policy::canUse($ticket)) {
                throw new InvalidArgumentException(__('Not allowed.', 'superpowers'));
            }
            Action::saveState($context, ['phase' => 'saving', 'tickets_id' => $id]);
            if ($files) {
                History::attachOutboundDocuments($ticket, $files, true, $uploadRoot);
            }
            if ($submission->target !== Ticket::SOLVED) {
                $input = Timeline::preserveStatus([
                    'itemtype' => Ticket::class, 'items_id' => $id, 'users_id' => $user,
                    'content' => $body, 'is_private' => 0, 'requesttypes_id' => $submission->requestType,
                    '_disablenotif' => 1,
                ]);
                $followup = new ITILFollowup();
                if (!$followup->add($input) || !isset($followup->fields['is_private']) || $followup->fields['is_private']) {
                    throw new RuntimeException('Public followup rejected');
                }
            }
            if ($submission->target !== null && !Update::applyStatus(
                $ticket, $submission->expectedStatus, $submission->target, $submission->solution
            )) {
                throw new RuntimeException('Status change rejected');
            }
        } catch (Throwable $e) {
            $DB->rollBack();
            throw $e;
        }
        $DB->commit();
        Action::saveState($context, ['phase' => 'saved', 'tickets_id' => $id]);
        return $id;
    }
}
