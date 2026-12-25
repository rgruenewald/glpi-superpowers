<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Spam;

use DomainException;
use Laminas\Mail\Storage\Imap;
use Laminas\Mail\Storage\Message;

/** Dedicated GLPI refused-folder traversal. Never filter, ack or mark seen on read. */
final class RefusedMailbox extends Imap
{
    private array $ids = [];
    private bool $failed = false;
    private bool $locked = false;

    private int $validity;
    private bool $import = false;
    private array $delivery = [];

    private readonly Receiver $receiver;

    public function __construct($params)
    {
        $this->receiver = Receiver::resolve($params, true);
        parent::__construct($params);
    }

    public function selectFolder($globalName): void
    {
        $info = $this->protocol->select($globalName);
        if (empty($info['uidvalidity'])) {
            throw new DomainException('folder');
        }
        $this->validity = (int) $info['uidvalidity'];
        $this->currentFolder = (string) $globalName;
    }

    private function checkDelivery(): ?string
    {
        global $DB;
        $row = $DB->request(['FROM' => Quarantine::TABLE, 'WHERE' => ['fingerprint' => $this->delivery['fingerprint']]])->current();
        if ($row && !hash_equals($row['checksum'], $this->delivery['checksum'])) {
            throw new DomainException('mismatch');
        }
        $state = $row['state'] ?? null;
        if (($this->import || $state !== null) && !in_array($state, ['refused_done', 'refused_copied'], true)) {
            throw new DomainException('uncertain');
        }
        return $state;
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

    public function rewind(): void
    {
        $caller = debug_backtrace(0, 2)[1] ?? [];
        if (($caller['function'] ?? '') !== 'deleteOrImportSeveralEmails') {
            throw new DomainException('collection');
        }
        // Share Mailgate's lock from the UID inventory through the final acknowledgement.
        // A competing snapshot must not retire a marker while this import still holds the MIME.
        global $DB;
        if (!$this->locked && !$DB->getLock('sp.collect.' . $this->receiver->id)) {
            throw new DomainException('busy');
        }
        $this->locked = true;
        $this->import = (int) ($caller['args'][1] ?? 0) === 1;
        if (!in_array('UIDPLUS', $this->protocol->capability(), true)) {
            throw new DomainException('uidplus');
        }
        $this->ids = Quarantine::snapshot($this->receiver, $this->validity,
            fn() => $this->protocol->requestAndResponse('UID SEARCH', ['ALL']), $this->currentFolder);
        $this->iterationPos = 1;
        $this->iterationMax = count($this->ids);
    }

    public function key(): int
    {
        return (int) $this->ids[$this->iterationPos - 1];
    }

    public function current(): Message
    {
        $uid = $this->key();
        $data = $this->protocol->fetch(['UID', 'FLAGS', 'RFC822.SIZE', 'BODY.PEEK[]'], $uid, null, true);
        if ((int) ($data['UID'] ?? 0) !== $uid || !isset($data['BODY[]']) || strlen($data['BODY[]']) !== (int) $data['RFC822.SIZE']) {
            throw new DomainException('incomplete');
        }
        $this->delivery = [
            'fingerprint' => Quarantine::fingerprint($this->receiver, $this->validity, $uid, $this->currentFolder),
            'binding' => Quarantine::scope($this->receiver, $this->validity, $this->currentFolder), 'mailcollectors_id' => $this->receiver->id,
            'entities_id' => $this->receiver->entity, 'sender' => '', 'received_at' => time(),
            'state' => 'refused_done', 'checksum' => hash('sha256', $data['BODY[]']),
        ];
        if ($this->import) {
            Quarantine::clear($this->receiver->id);
            Quarantine::remember($this->receiver, (string) $uid, null, $this->delivery);
        }
        return new Message(['raw' => $data['BODY[]']]);
    }

    public function getNumberByUniqueId($id): int
    {
        if ((int) $id !== $this->key()) {
            throw new DomainException('uid');
        }
        return $this->key();
    }

    public function moveMessage($id, $folder): void
    {
        $this->failed = true;
        global $DB;
        $state = $this->checkDelivery();
        if ($folder !== $this->currentFolder && $state !== 'refused_copied') {
            if (!$this->protocol->requestAndResponse('UID COPY', [(int) $id, $this->protocol->escapeString($folder)])) {
                throw new DomainException('archive');
            }
            if ($this->import && !$DB->update(Quarantine::TABLE, ['state' => 'refused_copied'], ['fingerprint' => $this->delivery['fingerprint']])) {
                throw new DomainException('archive');
            }
        }
        $this->failed = false;
        $this->removeMessage($id);
    }

    public function removeMessage($id): void
    {
        global $DB;
        $this->checkDelivery();
        if ($this->failed || $id !== $this->key() || !$this->protocol->requestAndResponse('UID STORE', [$id, '+FLAGS.SILENT', '(\Deleted)'])
            || !$this->protocol->requestAndResponse('UID EXPUNGE', [$id])) {
            throw new DomainException('acknowledge');
        }
        $DB->delete(Quarantine::TABLE, ['fingerprint' => $this->delivery['fingerprint']]);
    }
}
