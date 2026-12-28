<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Ticketmailer\Delivery;

use InvalidArgumentException;
use PluginSuperpowersActionstate;
use PluginSuperpowersAuditException;
use PluginSuperpowersComposer;
use PluginSuperpowersConfig;
use PluginSuperpowersDeliveryresult;
use PluginSuperpowersHistory;
use PluginSuperpowersProactive;
use PluginSuperpowersSendservice;
use PluginSuperpowersTimelineAction;
use Session;
use Ticket;
use Throwable;

/** One instance per request. Keep it alive through rendering or redirect. */
final class SendEmail
{
    /** @var resource|null */
    private mixed $lock = null;

    /**
     * @return PluginSuperpowersDeliveryresult
     *     |array{reason: 'denied'|'creation_failed'|'ticket_changed'}
     *     |array{reason: 'duplicate', tickets_id: int}
     *     |array{reason: 'invalid', ticket: Ticket, proactive_context: ?array, token: string, prepared: array}
     *     |array{reason: 'failed', tickets_id: int, error: InvalidArgumentException|PluginSuperpowersAuditException}
     */
    public function execute(array $post): PluginSuperpowersDeliveryresult|array
    {
        if (isset($this->lock)) {
            throw new \LogicException('The send action is already locked by this request.');
        }
        $tickets_id = (int) ($post['tickets_id'] ?? 0);
        $ticket = new Ticket();
        $user_id = (int) Session::getLoginUserID();
        $proactive_context = null;
        if (!empty($post['compose_token'])) {
            $proactive_context = PluginSuperpowersProactive::context((string) $post['compose_token'], $user_id);
            if ($proactive_context === null || !PluginSuperpowersProactive::canUse((int) $proactive_context['entities_id'])) {
                return ['reason' => 'denied'];
            }
            $tickets_id = 0;
        } elseif ($tickets_id <= 0 || !$ticket->getFromDB($tickets_id) || !PluginSuperpowersTimelineAction::canUse($ticket)) {
            return ['reason' => 'denied'];
        }
        $action = $proactive_context ?? PluginSuperpowersActionstate::replyContext(
            (string) ($post['reply_token'] ?? ''), $tickets_id, $user_id,
        );
        if (!$action) {
            return ['reason' => 'denied'];
        }
        // Keep the lock through validation, audit, SMTP and timeline documentation.
        $this->lock = PluginSuperpowersActionstate::lock($action);
        $state = PluginSuperpowersActionstate::state($action);
        if ($state['phase'] !== 'open' || $action['expires'] <= time()) {
            return ['reason' => 'duplicate', 'tickets_id' => (int) $state['tickets_id']];
        }
        if ($proactive_context !== null) {
            $entity = filter_var($post['sender_entity'] ?? $proactive_context['entities_id'], FILTER_VALIDATE_INT);
            if ($entity === false || !PluginSuperpowersProactive::canUse($entity)) {
                return ['reason' => 'denied'];
            }
            $proactive_context = PluginSuperpowersProactive::selectEntity($action, $entity);
            PluginSuperpowersProactive::enterEntity($proactive_context);
        }
        $prepared = PluginSuperpowersComposer::prepareSubmission(
            $post, $ticket, $tickets_id, $proactive_context, PluginSuperpowersActionstate::uploads($action),
        );
        [
            'submission' => $submission,
            'message' => $message,
            'mailbox' => $mailbox,
            'uploaded_attachments' => $uploaded_attachments,
            'uploaded_images' => $uploaded_images,
            'details' => $details,
            'errors' => $errors,
        ] = $prepared;
        $selected_history_attachments = $message['selected_history_attachments'];
        if ($errors !== [] || $submission === null) {
            return [
                'reason' => 'invalid', 'ticket' => $ticket, 'proactive_context' => $proactive_context,
                'token' => $action['token'], 'prepared' => $prepared,
            ];
        }

        $published = [];
        if ($proactive_context !== null) {
            $tickets_id = PluginSuperpowersProactive::createTicket(
                $ticket, $proactive_context, $message['normalized_human_subject'],
                $message['recipients_to'], $message['recipients_cc'], $details,
            );
            if ($tickets_id <= 0) {
                return ['reason' => 'creation_failed'];
            }
            if (!$ticket->getFromDB($tickets_id) || !PluginSuperpowersConfig::canSendOnTicket($ticket)
                || (int) $ticket->getField('entities_id') !== (int) $proactive_context['entities_id']) {
                return ['reason' => 'ticket_changed'];
            }
            try {
                $published = PluginSuperpowersProactive::adoptUploads(
                    $proactive_context, $tickets_id, array_merge($uploaded_attachments, $uploaded_images),
                );
            } catch (InvalidArgumentException $error) {
                return ['reason' => 'failed', 'tickets_id' => $tickets_id, 'error' => $error];
            }
        }

        try {
            $payload = PluginSuperpowersComposer::prepareDelivery(
                $ticket, $submission, $message, $uploaded_attachments, $uploaded_images,
            );
            if ($proactive_context === null && $selected_history_attachments !== []) {
                $copies = PluginSuperpowersHistory::copySelectedAttachments($ticket, $selected_history_attachments);
                $published = array_column($copies, 'path');
                $payload['attachments'] = array_merge($payload['attachments'], $copies);
            }
        } catch (Throwable $error) {
            foreach ($published as $path) {
                unlink($path);
            }
            if (!$error instanceof InvalidArgumentException) {
                throw $error;
            }
            return ['reason' => 'failed', 'tickets_id' => $tickets_id, 'error' => $error];
        }

        try {
            return PluginSuperpowersSendservice::deliver(
                $ticket, $submission, $action, $payload, $mailbox['mailbox_override'], $mailbox['mailbox_matches'], $published,
            );
        } catch (PluginSuperpowersAuditException | InvalidArgumentException $error) {
            return ['reason' => 'failed', 'tickets_id' => $tickets_id, 'error' => $error];
        }
    }
}
