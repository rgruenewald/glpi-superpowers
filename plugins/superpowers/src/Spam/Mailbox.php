<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Spam;

use DomainException;
use Laminas\Mail\Storage\Imap;
use Laminas\Mail\Storage\Message;
use MailCollector;

/** GLPI's opt-in Laminas storage. Keep UIDs stable across concurrent expunges. */
final class Mailbox extends Imap
{
    private const CURSORS = 'glpi_plugin_superpowers_spam_cursors';
    private int $validity = 0;
    private ?array $uids = null;
    private array $cycleMaxByUid = [];
    private bool $cursorExists = false;
    private bool $deferAcknowledgements = false;
    private int $protocolUid = 0;
    private ?Message $message = null;
    private bool $locked = false;
    private array $checksums = [];
    private array $failedCopies = [];

    private readonly Receiver $receiver;

    public function __construct($params)
    {
        $this->receiver = Receiver::resolve($params);
        parent::__construct($params);
    }

    public function selectFolder($globalName): void
    {
        if ($this->locked) {
            throw new DomainException('folder');
        }
        $info = $this->protocol->select($globalName);
        if (empty($info['uidvalidity'])) {
            throw new DomainException('folder');
        }
        $this->currentFolder = $globalName;
        $this->validity = (int) $info['uidvalidity'];
    }

    /** Mailgate clears GLPI's refusal log, so a manual retry may no longer be possible.
     * Inspect only the UID list, never import or acknowledge a refused message here. */
    private function reconcileRefused(string $folder): void
    {
        if ($folder === '' || !countElementsInTable(Quarantine::TABLE, [
            'mailcollectors_id' => $this->receiver->id, 'state' => ['refused_done', 'refused_copied'],
        ])) {
            return;
        }
        $folder = mb_convert_encoding($folder, 'UTF7-IMAP', 'UTF-8');
        $info = $this->protocol->examine($folder);
        if (!empty($info['uidvalidity'])) {
            Quarantine::snapshot($this->receiver, (int) $info['uidvalidity'],
                fn() => $this->protocol->requestAndResponse('UID SEARCH', ['ALL']), $folder);
        }
        // Even a failed EXAMINE can deselect the source. Never continue in the wrong folder.
        $source = $this->protocol->select($this->currentFolder);
        if ((int) ($source['uidvalidity'] ?? 0) !== $this->validity) {
            throw new DomainException('folder');
        }
    }

    public function next(): void
    {
        global $DB;
        $caller = debug_backtrace(DEBUG_BACKTRACE_PROVIDE_OBJECT | DEBUG_BACKTRACE_IGNORE_ARGS, 2)[1] ?? [];
        if (($caller['function'] ?? '') !== 'collect' || !(($caller['object'] ?? null) instanceof MailCollector)
            || (int) $caller['object']->getID() !== $this->receiver->id) {
            throw new DomainException('collection');
        }
        // GLPI 12.0.3 skips getAttached() in no-import mode but reads this field.
        $caller['object']->addtobody = '';
        if ($this->uids === null) {
            if (!$DB->getLock('sp.collect.' . $this->receiver->id)) {
                throw new DomainException('busy');
            }
            $this->locked = true;
            // GLPI shares this rule cache across receivers in one mailgate run.
            // Load the snapshot before rechecking the live route at handoff.
            \SingletonRuleList::getInstance(\RuleMailCollector::class, 0)->load = 0;
            (new \RuleMailCollectorCollection())->getCollectionDatas(1, 1);
            if (!in_array('UIDPLUS', $this->protocol->capability(), true)) {
                throw new DomainException('uidplus');
            }

            $this->reconcileRefused((string) ($caller['object']->fields['refused'] ?? ''));
            $this->uids = Quarantine::snapshot($this->receiver, $this->validity,
                fn() => $this->protocol->requestAndResponse('UID SEARCH', ['ALL']));
            $this->limitSnapshot(max(1, $caller['object']->maxfetch_emails));
        }
        $buffered = $this->message !== null;
        $this->message = null;
        $pending = [];
        try {
            // Never retain the collector (and its locked connection) in exception arguments.
            $this->collectNext($caller['object']->fetch_emails, (string) ($caller['object']->fields['accepted'] ?? ''), $pending);
        } catch (\Throwable $error) {
            // A later FETCH can fail on every round. Commit earlier decisions,
            // but leave acknowledgement to a healthy connection on the next pass.
            $this->flushHeld($pending, false);
            $interrupted = $error instanceof \Laminas\Mail\Protocol\Exception\RuntimeException
                || ($error instanceof DomainException && $error->getMessage() === 'acknowledge');
            if (!$buffered || !$interrupted) {
                throw $error;
            }
            // GLPI imports buffered messages only after iteration ends. Throwing
            // here would starve valid mail before a failed FETCH or final STORE/EXPUNGE.
            $this->iterationMax = $this->iterationPos - 1;
            $this->deferAcknowledgements = true;
            \Toolbox::logInFile('mailgate', sprintf("Superpowers: receiver %d, UID %d: IMAP interrupted; acknowledgements deferred\n",
                $this->receiver->id, $this->protocolUid));
        }
    }

    private function collectNext(int &$fetched, string $folder, array &$pending): void
    {
        $bytes = 0;
        while (++$this->iterationPos <= $this->iterationMax) {
            $uid = (int) $this->getUniqueId($this->iterationPos);
            if ($uid < 1) {
                throw new DomainException('uid');
            }
            // A failed FETCH advances one position, never the entire planned window.
            $this->reserve($uid);
            // GLPI increments only for messages returned by current(). Count internal work too.
            ++$fetched;
            $this->protocolUid = $uid;
            try {
                $data = $this->protocol->fetch(['UID', 'FLAGS', 'RFC822.SIZE', 'BODY.PEEK[]'], $uid, null, true);
            } catch (\Laminas\Mail\Protocol\Exception\RuntimeException $error) {
                // A missing UID is local to this FETCH. Never reuse a broken connection.
                if ($error->getMessage() !== 'the single id was not found in response') {
                    throw $error;
                }
                $data = [];
            }
            $raw = $data['BODY[]'] ?? null;
            if (!is_string($raw) || (int) ($data['UID'] ?? 0) !== $uid || (int) ($data['RFC822.SIZE'] ?? -1) !== strlen($raw)
                || !is_array($data['FLAGS'] ?? null)) {
                \Toolbox::logInFile('mailgate', sprintf("Superpowers: receiver %d, UID %d incomplete; retained for retry\n", $this->receiver->id, $uid));
                continue;
            }
            $this->receiver->assertCurrent();
            $this->checksums[$uid] = hash('sha256', $raw);
            if ($this->uncertain($uid)) {
                continue;
            }
            $archive = $this->archive($uid);
            if ($archive) {
                if (!hash_equals($archive['checksum'], $this->checksums[$uid])) {
                    throw new DomainException('archive');
                }
                if ($archive['state'] === 'delete') {
                    $this->removeMessage($this->iterationPos);
                } else {
                    $this->moveMessage($this->iterationPos, $archive['archive_folder']);
                }
                continue;
            }
            if ($this->receiver->unread && in_array('\seen', array_map('strtolower', $data['FLAGS']), true)) {
                continue;
            }
            try {
                $mail = new Message(['raw' => $raw]);
                $origin = Origin::inspect($this->receiver, $mail, $raw);
            } catch (\Throwable $error) {
                $failure = Quarantine::prepareMalformed($this->receiver, $this->fingerprint($uid), $this->checksums[$uid]);
                if (!$failure) {
                    continue;
                }
                $pending[] = [null, $failure];
                if (count($pending) >= 50) {
                    $this->flushHeld($pending);
                    $bytes = 0;
                }
                // Leave malformed messages untouched. Do not log addresses or MIME.
                \Toolbox::logInFile('mailgate', sprintf("Superpowers: receiver %d, UID %d skipped (%s)\n",
                    $this->receiver->id, $uid, $error::class));
                continue;
            }
            $decision = Quarantine::prepare($this->receiver, $origin, $raw, $this->validity, $uid);
            // Only new mail without a ticket reference is unconditionally eligible.
            // Fetch outside the journal lock and bound the extra retained MIME.
            if (!is_bool($decision) && !$origin->ticket) {
                $pending[] = [$this->iterationPos, $decision];
                $bytes += strlen($raw);
                if ($bytes >= 4194304 || count($pending) >= 50) {
                    $this->flushHeld($pending);
                    $bytes = 0;
                }
                continue;
            }
            $this->flushHeld($pending);
            $bytes = 0;
            if (is_bool($decision) ? $decision : Ledger::write($decision)) {
                $this->removeMessage($this->iterationPos);
                continue;
            }
            $this->receiver->assertCurrent();
            $this->message = $mail;
            Quarantine::remember($this->receiver, (string) $uid, $origin, [
                'fingerprint' => $this->fingerprint($uid), 'binding' => Quarantine::scope($this->receiver, $this->validity),
                'mailcollectors_id' => $this->receiver->id, 'entities_id' => $this->receiver->entity,
                'sender' => '', 'received_at' => time(), 'checksum' => $this->checksums[$uid],
                'state' => $folder === '' ? 'delete' : 'archive',
                'archive_folder' => mb_convert_encoding($folder, 'UTF7-IMAP', 'UTF-8'),
            ], is_bool($decision) ? null : $raw);
            --$fetched;
            return;
        }
        $this->flushHeld($pending);
    }

    /** Verify the entire chain once per group. No IMAP writes until commit. */
    private function flushHeld(array &$pending, bool $acknowledge = true): void
    {
        if (!$pending) {
            return;
        }
        // Never replay the transaction if writing or acknowledging it throws.
        $batch = $pending;
        $pending = [];
        Ledger::write(static function (Ledger $journal) use ($batch): void {
            foreach ($batch as [, $decision]) {
                if (!$decision($journal)) {
                    throw new DomainException('stale');
                }
            }
        });
        if (!$acknowledge) {
            return;
        }
        foreach ($batch as [$position]) {
            // A malformed message is journaled only, never acknowledged.
            if ($position !== null) {
                $this->removeMessage($position);
            }
        }
    }

    /** Bound every MIME fetch, including malformed, seen and quarantined messages.
     * Rotate by UID under the receiver lock so an unreadable prefix cannot starve the inbox. */
    private function limitSnapshot(int $limit): void
    {
        global $DB;
        $key = ['id' => $this->receiver->id];
        $cursor = $DB->request(['FROM' => self::CURSORS, 'WHERE' => $key])->current();
        $this->cursorExists = (bool) $cursor;
        $matches = $cursor && $cursor['binding'] === $this->receiver->binding && (int) $cursor['validity'] === $this->validity;
        $this->cycleMaxByUid = Quarantine::fetchWindow($this->uids, $matches ? (int) $cursor['last_uid'] : 0,
            $limit, $matches ? (int) $cursor['cycle_max_uid'] : 0);
        $this->iterationMax = count($this->cycleMaxByUid);
        $this->uids = $this->iterationMax ? array_combine(range(1, $this->iterationMax), array_keys($this->cycleMaxByUid)) : [];
    }

    private function reserve(int $uid): void
    {
        global $DB;
        $key = ['id' => $this->receiver->id];
        $data = ['binding' => $this->receiver->binding, 'validity' => $this->validity,
            'last_uid' => $uid, 'cycle_max_uid' => $this->cycleMaxByUid[$uid]];
        if (!($this->cursorExists ? $DB->update(self::CURSORS, $data, $key) : $DB->insert(self::CURSORS, $key + $data))) {
            throw new DomainException('cursor');
        }
        $this->cursorExists = true;
    }

    public function getMessage($id): Message
    {
        if ($id !== $this->iterationPos || !$this->message) {
            throw new DomainException('collection');
        }
        return $this->message;
    }

    public function getUniqueId($id = null)
    {
        return $id === null ? $this->uids : ($this->uids[$id] ?? throw new DomainException('uid'));
    }

    private function fingerprint(int $uid): string
    {
        return Quarantine::fingerprint($this->receiver, $this->validity, $uid);
    }

    private function uncertain(int $uid): bool
    {
        if (Quarantine::claimFailed($this->receiver->id, $uid)) {
            \Toolbox::logInFile('mailgate', sprintf("Superpowers: receiver %d, UID %d claim failed; retained for retry\n", $this->receiver->id, $uid));
            return true;
        }
        if (!countElementsInTable(Quarantine::TABLE, ['fingerprint' => $this->fingerprint($uid), 'state' => 'importing'])) {
            return false;
        }
        \Toolbox::logInFile('mailgate', sprintf("Superpowers: receiver %d, UIDVALIDITY %d, UID %d: verify interrupted import manually\n",
            $this->receiver->id, $this->validity, $uid));
        return true;
    }

    private function archive(int $uid): ?array
    {
        global $DB;
        return $DB->request(['FROM' => Quarantine::TABLE, 'WHERE' => [
            'fingerprint' => $this->fingerprint($uid), 'state' => ['archive', 'copied', 'delete'],
        ]])->current() ?: null;
    }

    public function moveMessage($id, $folder): void
    {
        global $DB;
        $uid = (int) $this->getUniqueId($id);
        if ($this->uncertain($uid)) {
            return;
        }
        if (Quarantine::retainReply($this->receiver, $uid, $this->validity)) {
            $this->removeMessage($id);
            return;
        }
        // GLPI falls back to removeMessage after a failed move. Block that
        // fallback and remember the pending copy so a retry cannot re-import.
        $this->failedCopies[$uid] = true;
        if (strcasecmp($this->currentFolder, $folder) === 0) {
            throw new DomainException('archive');
        }
        $record = $this->archive($uid);
        $key = ['fingerprint' => $this->fingerprint($uid)];
        if (!$record && !$DB->insert(Quarantine::TABLE, $key + [
            'binding' => Quarantine::scope($this->receiver, $this->validity), 'mailcollectors_id' => $this->receiver->id,
            'entities_id' => $this->receiver->entity, 'sender' => '', 'received_at' => time(),
            'state' => 'archive', 'archive_folder' => $folder, 'checksum' => $this->checksums[$uid],
        ])) {
            throw new DomainException('archive');
        }
        if ($this->deferAcknowledgements) {
            return;
        }
        if (($record['state'] ?? '') !== 'copied') {
            $this->protocolUid = $uid;
            if (!$this->protocol->requestAndResponse('UID COPY', [$uid, $this->protocol->escapeString($folder)])) {
                \Toolbox::logInFile('mailgate', sprintf("Superpowers: receiver %d, UID %d archive pending\n", $this->receiver->id, $uid));
                return;
            }
            if (!$DB->update(Quarantine::TABLE, ['state' => 'copied'], $key)) {
                throw new DomainException('archive');
            }
        }
        unset($this->failedCopies[$uid]);
        $this->removeMessage($id);
        $DB->delete(Quarantine::TABLE, $key);
    }

    public function removeMessage($id): void
    {
        $uid = (int) $this->getUniqueId($id);
        if (isset($this->failedCopies[$uid])) {
            return;
        }
        global $DB;
        $key = ['fingerprint' => $this->fingerprint($uid)];
        if (!$this->locked || !isset($this->checksums[$uid])) {
            throw new DomainException('uid');
        }
        if ($this->uncertain($uid)) {
            return;
        }
        Quarantine::retainReply($this->receiver, $uid, $this->validity);
        // Persist the native deletion decision before either network command.
        if (!countElementsInTable(Quarantine::TABLE, $key) && !$DB->insert(Quarantine::TABLE, $key + [
            'binding' => Quarantine::scope($this->receiver, $this->validity), 'mailcollectors_id' => $this->receiver->id,
            'entities_id' => $this->receiver->entity, 'sender' => '', 'received_at' => time(),
            'state' => 'delete', 'checksum' => $this->checksums[$uid],
        ])) {
            throw new DomainException('storage');
        }
        if ($this->deferAcknowledgements) {
            return;
        }
        // During the final flush the iterator has already moved past the last UID.
        $this->protocolUid = $uid;
        if (!$this->protocol->requestAndResponse('UID STORE', [$uid, '+FLAGS.SILENT', '(\Deleted)'])
            || !$this->protocol->requestAndResponse('UID EXPUNGE', [$uid])) {
            throw new DomainException('acknowledge');
        }
        $DB->delete(Quarantine::TABLE, $key + ['state' => 'delete']);
    }

    public function close(): void
    {
        global $DB;
        try {
            if ($this->protocol) {
                parent::close();
                $this->protocol = null;
            }
        } finally {
            if ($this->locked) {
                Quarantine::clear($this->receiver->id);
                $DB->releaseLock('sp.collect.' . $this->receiver->id);
                $this->locked = false;
            }
        }
    }
}
