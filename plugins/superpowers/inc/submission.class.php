<?php
/** One validated choice of action and target status, independent of the form's checkboxes. */
final readonly class PluginSuperpowersSubmission
{
    public const REPLY = 'reply';
    public const CREATE = 'create';
    public const PUBLIC_REPLY = 'public_reply';

    private function __construct(
        public string $action,
        public ?int $expectedStatus,
        public ?int $target,
        public ?string $solution,
        public int $requestType,
        public bool $newConversation,
    ) {}

    public static function fromPost(array $post, bool $creating): self
    {
        // Never reinterpret a stale public-save form as permission to send.
        if (($post['reply_action'] ?? 'send') !== 'send') {
            throw new InvalidArgumentException(__('Not allowed.', 'superpowers'));
        }
        return self::parse($post, $creating ? self::CREATE : self::REPLY);
    }

    public static function publicReply(array $post): self
    {
        if (($post['delivery_mode'] ?? null) !== self::PUBLIC_REPLY || isset($post['compose_token'])
            || isset($post['reply_action']) || !empty($post['include_history']) || !empty($post['history_attachments'])
            || !empty($post['new_conversation']) || !empty($post['inline_images'])
            || ($post['recipients_to'] ?? null) !== '' || ($post['recipients_cc'] ?? null) !== ''
            || ($post['recipients_bcc'] ?? null) !== '' || !is_string($post['body_html'] ?? null)
            || preg_match('/<(?:img|picture|svg|image)\b/i', $post['body_html'])) {
            throw new InvalidArgumentException(__('Before posting publicly, remove all recipients and embedded images, deselect all files under “Ticket files” and turn off “Include history” and “Send without the ticket ID”.', 'superpowers'));
        }
        return self::parse($post, self::PUBLIC_REPLY);
    }

    private static function parse(array $post, string $action): self
    {
        $source = (int) ($post['requesttypes_id'] ?? 0);
        if ($action === self::CREATE) {
            return new self(self::CREATE, null, null, null, $source, false);
        }
        $waiting = !empty($post['set_waiting']);
        $solved = !empty($post['set_solved']);
        $assigned = !empty($post['set_assigned']);
        if ($waiting && $solved) {
            throw new InvalidArgumentException(__('Choose either waiting or solved, not both.', 'superpowers'));
        }
        if ($assigned && ($waiting || $solved)) {
            throw new InvalidArgumentException(__('GLPI does not allow the selected ticket status change.', 'superpowers'));
        }
        $expected = filter_var($post['expected_status'] ?? null, FILTER_VALIDATE_INT);
        return new self(
            $action,
            $expected === false ? -1 : $expected,
            match (true) {
                $waiting => Ticket::WAITING,
                $solved => Ticket::SOLVED,
                $assigned => Ticket::ASSIGNED,
                default => null,
            },
            $solved && is_string($post['body_html'] ?? null) ? $post['body_html'] : null,
            $source,
            !empty($post['new_conversation']),
        );
    }

    public function validate(Ticket $ticket): void
    {
        PluginSuperpowersTimeline::validateSubmission(
            $ticket, $this->expectedStatus ?? (int) $ticket->getField('status'),
            $this->target === Ticket::WAITING, $this->target === Ticket::SOLVED,
        );
        if (($this->target === Ticket::ASSIGNED && !PluginSuperpowersTimeline::canChangeStatus($ticket, $this->target))
            || ($this->solution !== null && !PluginSuperpowersTicketupdate::canAddSolution($ticket, $this->solution))) {
            throw new InvalidArgumentException(__('GLPI does not allow the selected ticket status change.', 'superpowers'));
        }
    }
}
