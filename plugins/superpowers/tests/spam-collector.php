<?php
/** Transport contract probe, not a production filter. Run via stdin on a fresh disposable GLPI stack. */
declare(strict_types=1);

use Glpi\Plugin\Hooks;
use Laminas\Mail\Storage\AbstractStorage;
use Laminas\Mail\Storage\Message;

if (PHP_SAPI !== 'cli' || getenv('SUPERPOWERS_E2E') !== '1' || getenv('GLPI_SMTP_HOST') !== 'mailpit') {
    exit(2);
}
require '/var/www/html/vendor/autoload.php';
$kernel = new Glpi\Kernel\Kernel();
$kernel->boot();
$_SESSION = ['glpicronuserrunning' => 'mailgate', 'glpi_currenttime' => date('Y-m-d H:i:s')];

function checkCollector(bool $ok, string $test): void
{
    if (!$ok) {
        throw new RuntimeException($test);
    }
    echo "OK $test\n";
}

// Simulate only the mailbox boundary. GLPI itself performs routing, parsing,
// ticket creation, notification decisions, attachment import and acknowledgement.
final class ProbeStorage extends AbstractStorage
{
    public static array $inbox = [];
    public static array $acknowledged = [];
    private array $deliver = [];

    public static ?int $release = null;
    private bool $started = false;

    public function __construct($params) {}

    // GLPI collect() starts with next(); folder browsing does not. Rejected
    // messages use foreach/rewind and must not consume the release slot.
    public function next(): void
    {
        if (!$this->started && $this->iterationPos === 0) {
            $this->started = true;
            $this->prepare();
        }
        parent::next();
    }

    private function prepare(): void
    {
        global $DB;
        if (self::$release !== null) {
            $row = $DB->request(['FROM' => 'sp_probe_mail', 'WHERE' => [
                'id' => self::$release, 'state' => 'claimed',
            ]])->current();
            if ($row) {
                $this->deliver[$row['id']] = base64_decode($row['payload'], true);
            }
            return;
        }
        foreach (self::$inbox as $uid => $raw) {
            $message = new Message(['raw' => $raw]);
            // Fixed fixture selector, deliberately not an authentication decision.
            if ((new MailCollector())->getHeaders($message)['from'] !== 'blocked@example.test') {
                $this->deliver[$uid] = $raw;
                continue;
            }
            $DB->insert('sp_probe_mail', ['id' => $uid, 'payload' => base64_encode($raw), 'state' => 'held']);
            $row = $DB->request(['FROM' => 'sp_probe_mail', 'WHERE' => ['id' => $uid]])->current();
            if (!$row || base64_decode($row['payload'], true) !== $raw) {
                throw new RuntimeException('Persistence failed');
            }
            unset(self::$inbox[$uid]);
        }
    }

    public function countMessages() { return count($this->deliver); }
    public function getSize($id = 0) { throw new LogicException(); }
    public function getRawHeader($id, $part = null, $topLines = 0) { throw new LogicException(); }
    public function getRawContent($id, $part = null) { throw new LogicException(); }
    public function close() {}
    public function noop() {}
    public function getUniqueId($id = null) { return array_keys($this->deliver)[$id - 1]; }
    public function getNumberByUniqueId($id) { return array_search($id, array_keys($this->deliver)) + 1; }
    public function getMessage($id)
    {
        return new Message(['raw' => $this->deliver[$this->getUniqueId($id)]]);
    }
    public function removeMessage($id)
    {
        $uid = $this->getUniqueId($id);
        self::$acknowledged[] = $uid;
        unset(self::$inbox[$uid]);
    }
}

$PLUGIN_HOOKS[Hooks::MAIL_SERVER_PROTOCOLS]['superpowers'] = static fn($protocols) => $protocols + [
    'spprobe' => ['label' => 'Probe', 'protocol' => Laminas\Mail\Protocol\Imap::class, 'storage' => ProbeStorage::class],
];
$host = '{synthetic.invalid:993/spprobe/ssl}INBOX';
checkCollector(Toolbox::parseMailServerConnectString($host)['type'] === 'spprobe', 'native protocol hook');
$DB->doQuery('CREATE TEMPORARY TABLE sp_probe_mail (id INT PRIMARY KEY, payload MEDIUMTEXT NOT NULL, state VARCHAR(16) NOT NULL, tickets_id INT NULL) ENGINE=InnoDB');
$tag = bin2hex(random_bytes(5));
$DB->insert('glpi_mailcollectors', [
    'name' => 'probe' . $tag . '@example.test', 'host' => $host, 'login' => 'probe@example.test',
    'passwd' => '', 'is_active' => 0, 'filesize_max' => 1048576,
]);
$id = $DB->insertId();
$CFG_GLPI['use_anonymous_helpdesk'] = 1;
$raw = implode("\r\n", [
    'Date: Mon, 16 Mar 2026 10:00:00 +0000', 'From: Alex <blocked@example.test>', 'To: probe@example.test',
    "Message-ID: <$tag@example.test>", "Subject: Probe $tag", 'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary=probe', '', '--probe', 'Content-Type: text/plain; charset=utf-8', '',
    'Synthetic message', '--probe', 'Content-Type: text/plain; name=sample.txt',
    'Content-Disposition: attachment; filename=sample.txt', 'Content-Transfer-Encoding: base64', '',
    base64_encode("Synthetic\n"), '--probe--', '',
]);
ProbeStorage::$inbox = [47 => $raw];
$collect = static fn() => (new MailCollector())->collect($id);
$tickets = static fn() => (new Ticket())->find(['name' => 'Probe ' . $tag]);
$browse = new MailCollector();
$browse->getFromDB($id);
$browse->connect();
$preview = new ProbeStorage([]);
foreach ($preview as $message) {
    throw new RuntimeException('Unexpected delivery on rejected-message path');
}
checkCollector(ProbeStorage::$inbox === [47 => $raw] && !countElementsInTable('sp_probe_mail'), 'connection has no side effects');
$queue = countElementsInTable('glpi_queuednotifications');
$collect();
checkCollector(!ProbeStorage::$inbox && !$tickets() && !ProbeStorage::$acknowledged
    && countElementsInTable('glpi_queuednotifications') === $queue, 'held without ticket or queued reply');
$row = $DB->request(['FROM' => 'sp_probe_mail', 'WHERE' => ['id' => 47]])->current();
checkCollector($row['state'] === 'held' && base64_decode($row['payload'], true) === $raw, 'byte-identical MIME');
// Only a matching native insertion counts. GLPI removes rejected mail too.
$previous = $PLUGIN_HOOKS[Hooks::ITEM_ADD]['superpowers'][Ticket::class] ?? null;
$PLUGIN_HOOKS[Hooks::ITEM_ADD]['superpowers'][Ticket::class] = static function (Ticket $ticket) use ($previous, $id) {
    global $DB;
    if ($previous) {
        $previous($ticket);
    }
    if ((int) ($ticket->input['_mailgate'] ?? 0) === $id && (int) ($ticket->input['_uid'] ?? 0) === ProbeStorage::$release) {
        $DB->update('sp_probe_mail', ['state' => 'imported', 'tickets_id' => $ticket->getID()], [
            'id' => ProbeStorage::$release, 'state' => 'claimed',
        ]);
    }
};
$release = static function (string $interrupt = '') use ($collect): bool {
    global $DB;
    $committed = false;
    $DB->beginTransaction();
    try {
        $DB->update('sp_probe_mail', ['state' => 'claimed'], ['id' => 47, 'state' => 'held']);
        if ($DB->affectedRows() !== 1 || $interrupt === 'before') {
            return false;
        }
        ProbeStorage::$release = 47;
        $collect();
        $imported = countElementsInTable('sp_probe_mail', ['id' => 47, 'state' => 'imported']);
        if ($interrupt === 'after') {
            checkCollector($imported === 1, 'insertion observed before interruption');
        }
        if (!$imported || $interrupt === 'after') {
            return false;
        }
        $DB->commit();
        $committed = true;
        return true;
    } finally {
        ProbeStorage::$release = null;
        if (!$committed) {
            $DB->rollBack();
        }
    }
};
foreach (['before', 'after'] as $phase) {
    checkCollector(!$release($phase) && !$tickets() && countElementsInTable('sp_probe_mail', ['state' => 'held']) === 1,
        'rollback ' . $phase . ' native insert');
}
$CFG_GLPI['use_anonymous_helpdesk'] = 0;
ProbeStorage::$acknowledged = [];
checkCollector(!$release() && ProbeStorage::$acknowledged === [47] && !$tickets(), 'rejection is not an import');
$CFG_GLPI['use_anonymous_helpdesk'] = 1;
ProbeStorage::$acknowledged = [];
checkCollector($release() && !$release(), 'only one committed release');
$collect();
checkCollector(count($tickets()) === 1 && ProbeStorage::$acknowledged === [47], 'single release across collections');
$ticket = (int) array_key_first($tickets());
checkCollector(countElementsInTable('sp_probe_mail', ['tickets_id' => $ticket, 'state' => 'imported']) === 1,
    'native ticket ID recorded');
checkCollector(countElementsInTable('glpi_documents_items', ['itemtype' => 'Ticket', 'items_id' => $ticket]) === 1,
    'native attachment');
