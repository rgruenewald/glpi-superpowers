<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Spam;

use DomainException;
use GLPIKey;
use GlpiPlugin\Superpowers\Modules;
use ITILFollowup;
use Laminas\Mail\Storage\Message;
use Session;
use Ticket;

final class Quarantine
{
    public const TABLE = 'glpi_plugin_superpowers_spam_messages';
    public const SOURCES = 'glpi_plugin_superpowers_spam_sources';
    private static array $pending = [];

    public static function storage(array $params): Mailbox|RefusedMailbox
    {
        if (!Modules::active('spam')) {
            throw new DomainException('disabled');
        }
        $collector = null;
        foreach (debug_backtrace(DEBUG_BACKTRACE_PROVIDE_OBJECT | DEBUG_BACKTRACE_IGNORE_ARGS, 9) as $frame) {
            if ($frame['function'] === 'connect' && ($frame['object'] ?? null) instanceof \MailCollector) {
                $collector = $frame['object'];
            }
            if (($frame['class'] ?? '') === \MailCollector::class && $frame['function'] === 'deleteOrImportSeveralEmails') {
                // The inner collector is not the object running the bulk action.
                // GLPI reads this property even when getAttached() is disabled.
                if ($collector === null) {
                    throw new DomainException('collection');
                }
                $collector->addtobody = '';
                unset($params['novalidatecert']);
                return new RefusedMailbox($params);
            }
        }
        return new Mailbox($params);
    }

    /** Delivery markers, unlike held payloads, belong to one UID namespace. */
    public static function scope(Receiver $receiver, int $validity, ?string $refused = null): string
    {
        return hash('sha256', serialize([$receiver->binding, $validity, $refused]));
    }

    public static function fingerprint(Receiver $receiver, int $validity, int $uid, ?string $refused = null): string
    {
        return hash('sha256', $refused === null ? $receiver->binding . ':' . $validity . ':' . $uid
            : serialize(['refused', $receiver->binding, $refused, $validity, $uid]));
    }

    /** Read candidates BEFORE the complete UID inventory. A lost EXPUNGE reply
     * can leave a completed marker, but never discard imports or pending copies. */
    public static function snapshot(Receiver $receiver, int $validity, callable $search, ?string $refused = null): array
    {
        global $DB;
        $where = ['mailcollectors_id' => $receiver->id, 'binding' => self::scope($receiver, $validity, $refused),
            'state' => $refused === null ? ['delete', 'copied'] : ['refused_done', 'refused_copied']];
        $pending = [];
        foreach ($DB->request(['SELECT' => ['id', 'fingerprint'], 'FROM' => self::TABLE, 'WHERE' => $where]) as $row) {
            $pending[$row['fingerprint']] = $row['id'];
        }
        $response = $search();
        $ids = null;
        foreach (is_array($response) ? $response : [] as $line) {
            if (($line[0] ?? '') !== 'SEARCH') {
                continue;
            }
            if ($ids !== null) {
                throw new DomainException('snapshot');
            }
            $ids = [];
            foreach (array_slice($line, 1) as $value) {
                if (!is_scalar($value) || (string) (int) $value !== (string) $value || (int) $value < 1 || (int) $value > 4294967295) {
                    throw new DomainException('snapshot');
                }
                $ids[] = (int) $value;
                if ($pending) {
                    unset($pending[self::fingerprint($receiver, $validity, (int) $value, $refused)]);
                }
            }
        }
        if ($ids === null) {
            throw new DomainException('snapshot');
        }
        foreach (array_chunk($pending, 500) as $batch) {
            if (!$DB->delete(self::TABLE, $where + ['id' => $batch])) {
                throw new DomainException('storage');
            }
            \Toolbox::logInFile('mailgate', sprintf("Superpowers: receiver %d, UIDVALIDITY %d: reconciled %d absent deliveries\n",
                $receiver->id, $validity, $DB->affectedRows()));
        }
        sort($ids, SORT_NUMERIC);
        return $ids;
    }

    /** Finish the frozen round before admitting new arrivals. Spend any remaining
     * budget from the beginning of the full snapshot, skipping UIDs already planned.
     * @param list<int> $ids Sorted UID SEARCH result
     * @return array<int, int> UID => round maximum, in FETCH order
     */
    public static function fetchWindow(array $ids, int $last, int $limit, int $cycleMax): array
    {
        if (!$ids || $limit < 1) {
            return [];
        }
        $maximum = $ids[count($ids) - 1];
        // Pre-migration cursors have a position but no frozen maximum yet.
        $cycleMax = $cycleMax ?: $maximum;
        $offset = 0;
        $end = count($ids);
        while ($offset < $end) {
            $mid = intdiv($offset + $end, 2);
            if ($ids[$mid] <= $last) {
                $offset = $mid + 1;
            } else {
                $end = $mid;
            }
        }
        $window = [];
        for ($i = $offset; isset($ids[$i]) && $ids[$i] <= $cycleMax; ++$i) {
            $window[$ids[$i]] = $cycleMax;
            if (count($window) === $limit) {
                return $window;
            }
        }
        foreach ($ids as $uid) {
            $window[$uid] ??= $maximum;
            if (count($window) === $limit) {
                break;
            }
        }
        return $window;
    }

    public static function remember(Receiver $receiver, string $uid, ?Origin $origin, ?array $delivery = null, ?string $reply = null): void
    {
        self::$pending[$receiver->id][$uid] = [$origin, $delivery, $receiver, $reply];
    }

    public static function clear(int $receiver): void
    {
        unset(self::$pending[$receiver]);
    }

    /** GLPI treats exceptions during add() as refusals, even before a durable claim. */
    public static function claimFailed(int $receiver, int $uid): bool
    {
        return self::$pending[$receiver][$uid]['claiming'] ?? false;
    }

    /** Persist intent before GLPI writes. An interrupted insert is never safe to replay blindly. */
    public static function claim(Ticket|ITILFollowup $item): void
    {
        global $DB;
        $id = (int) ($item->input['_mailgate'] ?? 0);
        $uid = (string) ($item->input['_uid'] ?? '');
        [$origin, $delivery, $receiver, $reply] = self::$pending[$id][$uid] ?? [null, null, null, null];
        if (!$delivery) {
            return;
        }
        self::$pending[$id][$uid]['claiming'] = true;
        $receiver->assertCurrent();
        if ($delivery['state'] === 'refused_done') {
            $existing = $DB->request(['FROM' => self::TABLE, 'WHERE' => ['fingerprint' => $delivery['fingerprint']]])->current();
            if ($existing) {
                if (!hash_equals($existing['checksum'], $delivery['checksum']) || !in_array($existing['state'], ['refused_done', 'refused_copied'], true)) {
                    throw new DomainException('uncertain');
                }
                // GLPI retries add() before asking the storage to finish its move.
                $item->input = false;
                return;
            }
        }
        if ($reply !== null) {
            $ticket = new Ticket();
            $target = (int) ($item->input['items_id'] ?? 0);
            if (!$item instanceof ITILFollowup || ($item->input['itemtype'] ?? '') !== Ticket::class
                || $target !== (int) $origin->ticket->getID() || !$ticket->getFromDB($target)
                || !(new Origin($origin->sender, $origin->direct, $ticket))->participant($receiver->entity)) {
                unset(self::$pending[$id][$uid]['claiming']);
                $item->input = false;
                return;
            }
        }
        if (!$DB->insert(self::TABLE, ['state' => 'importing'] + $delivery)) {
            throw new DomainException('delivery');
        }
        unset(self::$pending[$id][$uid]['claiming']);
    }

    /** Native refusal or changed ticket: keep the original instead of archiving a failed exception. */
    public static function retainReply(Receiver $receiver, int $uid, int $validity): bool
    {
        [$origin, , , $raw] = self::$pending[$receiver->id][$uid] ?? [null, null, null, null];
        if ($raw === null) {
            return false;
        }
        if (!self::hold($receiver, new Origin($origin->sender, $origin->direct, null), $raw, $validity, $uid)) {
            throw new DomainException('stale');
        }
        unset(self::$pending[$receiver->id][$uid]);
        return true;
    }

    /** Only an insertion correlated with this collection, never a request-supplied header. */
    public static function imported(Ticket|ITILFollowup $item): void
    {
        global $DB;
        $receiver = (int) ($item->input['_mailgate'] ?? 0);
        $uid = (string) ($item->input['_uid'] ?? '');
        [$origin, $delivery] = self::$pending[$receiver][$uid] ?? [null, null];
        if (!$origin && !$delivery) {
            return;
        }
        if ($origin && $item instanceof Ticket) {
            $ticket = (int) $item->getID();
            $entity = (int) $item->fields['entities_id'];
            if (!$DB->insert(self::SOURCES, ['id' => $ticket, 'mailcollectors_id' => $receiver, 'entities_id' => $entity,
                'sender' => $origin->sender])) {
                throw new DomainException('source');
            }
        }
        if ($delivery !== null && (!$DB->update(self::TABLE, [
            'state' => $delivery['state'],
            'tickets_id' => $item instanceof Ticket ? $item->getID() : $item->fields['items_id'],
            'followups_id' => $item instanceof ITILFollowup ? $item->getID() : null,
        ], ['fingerprint' => $delivery['fingerprint'], 'state' => 'importing']) || $DB->affectedRows() !== 1)) {
            throw new DomainException('delivery');
        }
        unset(self::$pending[$receiver][$uid]);
    }

    /** A true result authorizes removal only after durable, byte-checked storage. */
    public static function hold(Receiver $receiver, Origin $origin, string $raw, int $validity, int $uid): bool
    {
        $decision = self::prepare($receiver, $origin, $raw, $validity, $uid);
        return is_bool($decision) ? $decision : Ledger::write($decision);
    }

    /** A pending decision must run under Ledger::write before acknowledging any UID. */
    public static function prepare(Receiver $receiver, Origin $origin, string $raw, int $validity, int $uid): bool|\Closure
    {
        global $DB;
        $fingerprint = self::fingerprint($receiver, $validity, $uid);
        $checksum = hash('sha256', $raw);
        $existing = $DB->request(['FROM' => self::TABLE, 'WHERE' => ['fingerprint' => $fingerprint]])->current();
        if ($existing && $existing['state'] === 'importing') {
            throw new DomainException('uncertain');
        }
        if ($existing) {
            if (!hash_equals($existing['checksum'], $checksum) || ($existing['state'] === 'held' && self::read($existing) !== $raw)) {
                throw new DomainException('mismatch');
            }
            return true;
        }
        $entry = $receiver->excluded ? null : Entries::matchSender($origin->sender);
        if (!$entry) {
            return false;
        }
        return static function (Ledger $journal) use ($DB, $receiver, $origin, $entry, $fingerprint, $checksum, $raw): bool {
            $receiver->assertCurrent();
            if (Entries::matchSender($origin->sender) !== $entry) {
                throw new DomainException('stale');
            }
            if ($origin->participant($receiver->entity)) {
                $journal->append('participant', 0, $receiver->entity, (int) $origin->ticket->getID(), compact('entry', 'checksum'));
                return false;
            }
            $payload = (new GLPIKey())->encrypt($raw);
            $now = time();
            if ($payload === '' || !$DB->insert(self::TABLE, [
                'fingerprint' => $fingerprint, 'binding' => $receiver->binding, 'mailcollectors_id' => $receiver->id,
                'entities_id' => $receiver->entity, 'sender' => $origin->sender, 'received_at' => $now,
                'state' => 'held', 'payload' => $payload, 'checksum' => $checksum,
            ])) {
                throw new DomainException('storage');
            }
            $message = (int) $DB->insertId();
            $stored = $DB->request(['FROM' => self::TABLE, 'WHERE' => ['id' => $message]])->current();
            $row = $DB->request(['FROM' => Entries::TABLE, 'WHERE' => ['id' => $entry]])->current();
            if (self::read($stored) !== $raw || !$DB->update(Entries::TABLE, [
                'hits' => (int) $row['hits'] + 1, 'last_hit' => $now,
            ], ['id' => $entry])) {
                throw new DomainException('storage');
            }
            $journal->append('hold', 0, $receiver->entity, 0, compact('entry', 'message', 'checksum'));
            return true;
        };
    }

    private static function read(array $row): string
    {
        $raw = (new GLPIKey())->decrypt($row['payload']);
        if (!$raw || !hash_equals($row['checksum'], hash('sha256', $raw))) {
            throw new DomainException('storage');
        }
        return $raw;
    }

    /** Read-only: never run the collector, import attachments or expose raw MIME. */
    public static function preview(int $id, bool $body): array
    {
        global $DB;
        Access::agent();
        if (!Session::haveRight('ticket', Ticket::READALL)) {
            throw new DomainException('denied');
        }
        $days = Receiver::settings()['days'] ?? 30;
        $where = ['id' => $id, 'state' => 'held', 'entities_id' => Session::getActiveEntities(),
            'received_at' => ['>=', time() - 86400 * $days]];
        // Bound memory before loading a potentially large encrypted attachment.
        $where[] = new \Glpi\DBAL\QueryExpression('OCTET_LENGTH(payload) <= 4194304');
        $row = $DB->request(['SELECT' => ['payload', 'checksum'], 'FROM' => self::TABLE, 'WHERE' => $where])->current();
        if (!$row) {
            return [];
        }
        $result = [];
        try {
            $raw = self::read($row);
            $mail = new Message(['raw' => $raw]);
            $result['subject'] = mb_substr(self::header($mail, 'subject'), 0, 240);
            if ($body) {
                $budget = 32;
                $result['body'] = self::text($mail, $budget);
            }
        } catch (\Throwable) {
            // A malformed message must not break the list or leak parser diagnostics.
        }
        return $result;
    }

    private static function header(object $part, string $key): string
    {
        return $part->getHeaders()->has($key) ? (string) $part->getHeader($key)->getFieldValue() : '';
    }

    private static function text(object $part, int &$budget, int $depth = 0): string
    {
        if (--$budget < 0 || $depth > 5) {
            return '';
        }
        $type = strtolower(self::header($part, 'content-type'));
        $mime = trim(explode(';', $type)[0]);
        $disposition = strtolower(self::header($part, 'content-disposition'));
        if (str_contains($disposition, 'attachment') || str_contains($disposition, 'filename') || str_contains($type, 'name=')) {
            return '';
        }
        if ($part->isMultipart()) {
            $count = min($budget, $part->countParts());
            for ($i = 1; $i <= $count && $budget > 0; ++$i) {
                $text = self::text($part->getPart($i), $budget, $depth + 1);
                if ($text !== '') {
                    return $text;
                }
            }
            return '';
        }
        if (!in_array($mime, ['', 'text/plain', 'text/html'], true)) {
            return '';
        }
        $raw = $part->getContent();
        $text = match (strtolower(self::header($part, 'content-transfer-encoding'))) {
            'base64' => base64_decode($raw, true) ?: '',
            'quoted-printable' => quoted_printable_decode($raw),
            '', '7bit', '8bit' => $raw,
            default => '',
        };
        $charset = preg_match('/charset\s*=\s*"?([a-z0-9._-]+)/', $type, $match) ? $match[1] : 'UTF-8';
        $text = mb_convert_encoding($text, 'UTF-8', $charset);
        if ($mime === 'text/html') {
            $text = preg_replace('~<(script|style)\b[^>]*>.*?</\1>~is', '', $text) ?? '';
            $text = html_entity_decode(strip_tags(preg_replace('~<br\b[^>]*>|</(?:p|div)>~i', "\n", $text) ?? ''), ENT_QUOTES | ENT_HTML5);
        }
        return mb_strimwidth(trim($text), 0, 6000, '…');
    }

    /** One chain verification and one policy snapshot per bounded cleanup run. */
    public static function expire(): int
    {
        global $DB;
        $rows = [];
        return Ledger::write(static function (Ledger $journal) use ($DB, &$rows): int {
            $ids = array_column($rows, 'id');
            if (!$DB->update(self::TABLE, ['state' => 'expired', 'payload' => null, 'sender' => ''], ['id' => $ids])
                || $DB->affectedRows() !== count($ids)) {
                throw new DomainException('stale');
            }
            foreach ($rows as $row) {
                $journal->append('expire', 0, (int) $row['entities_id'], 0, ['message' => (int) $row['id']]);
            }
            return count($rows);
        }, static function () use ($DB, &$rows): bool {
            $days = Receiver::settings()['days'] ?? 30;
            if (!is_int($days) || $days < 1 || $days > 365) {
                throw new DomainException('retention');
            }
            $where = ['state' => ['held', 'released'], 'received_at' => ['<', time() - 86400 * $days]];
            $rows = iterator_to_array($DB->request(['SELECT' => ['id', 'entities_id'], 'FROM' => self::TABLE,
                'WHERE' => $where, 'ORDER' => 'received_at ASC', 'LIMIT' => 1000]), false);
            return $rows !== [];
        });
    }

    public static function malformed(Receiver $receiver, string $delivery, string $checksum): bool
    {
        $decision = self::prepareMalformed($receiver, $delivery, $checksum);
        return $decision !== null && Ledger::write($decision);
    }

    public static function prepareMalformed(Receiver $receiver, string $delivery, string $checksum): ?\Closure
    {
        global $DB;
        // Separate namespace: an error marker must never authorize removal of mail.
        $fingerprint = hash('sha256', 'malformed:' . $delivery . ':' . $checksum);
        if (countElementsInTable(self::TABLE, ['fingerprint' => $fingerprint])) {
            return null;
        }
        return static function (Ledger $journal) use ($DB, $receiver, $fingerprint, $checksum): bool {
            if (!$DB->insert(self::TABLE, [
                'fingerprint' => $fingerprint, 'binding' => $receiver->binding, 'mailcollectors_id' => $receiver->id,
                'entities_id' => $receiver->entity, 'sender' => '', 'received_at' => time(),
                'state' => 'malformed', 'checksum' => $checksum,
            ])) {
                throw new DomainException('storage');
            }
            $journal->append('malformed', 0, $receiver->entity, 0, ['receiver' => $receiver->id, 'fingerprint' => $fingerprint]);
            return true;
        };
    }

    public static function release(int $message): int
    {
        global $DB;
        return Ledger::write(static function (Ledger $journal) use ($DB, $message): int {
            $actor = Access::agent();
            $row = $DB->request(['FROM' => self::TABLE, 'WHERE' => ['id' => $message, 'state' => 'held']])->current();
            if (!$row || !Session::haveAccessToEntity($row['entities_id']) || !Session::haveRight('ticket', Ticket::READALL)) {
                throw new DomainException('denied');
            }
            $collector = new ReleaseCollector();
            if (!$collector->getFromDB($row['mailcollectors_id'])) {
                throw new DomainException('receiver');
            }
            $receiver = Receiver::enrolled($collector->fields, manualRelease: true);
            if ($receiver->binding !== $row['binding'] || $receiver->entity !== (int) $row['entities_id']
                || (int) $row['received_at'] < time() - 86400 * $receiver->days) {
                throw new DomainException('stale');
            }
            $raw = self::read($row);
            $mail = new Message(['raw' => $raw]);
            $origin = Origin::inspect($receiver, $mail, $raw);
            if ($origin->sender !== $row['sender']) {
                throw new DomainException('sender');
            }
            [$ticket, $followup] = $collector->import($receiver, $mail, $origin);
            if (!$ticket || !$DB->update(self::TABLE, ['state' => 'released',
                'tickets_id' => $ticket, 'followups_id' => $followup], ['id' => $message, 'state' => 'held'])
                || $DB->affectedRows() !== 1) {
                throw new DomainException('import');
            }
            $journal->append('release', $actor, $receiver->entity, $ticket, compact('message', 'followup'));
            return $ticket;
        });
    }
}
