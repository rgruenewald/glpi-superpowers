<?php
/** One loopback peer, one synthetic message. Run as a file in a disposable GLPI container. */
declare(strict_types=1);

use Laminas\Mail\Storage\Imap;

if (PHP_SAPI !== 'cli' || getenv('SUPERPOWERS_E2E') !== '1' || getenv('GLPI_SMTP_HOST') !== 'mailpit') {
    exit(2);
}
$raw = implode("\r\n", [
    'From: blocked@example.test', 'To: receiver@example.test', 'Subject: Probe',
    'MIME-Version: 1.0', 'Content-Type: multipart/mixed; boundary=probe', '',
    '--probe', 'Content-Type: text/plain', '', 'A message with trailing spaces  ', '',
    '--probe', 'Content-Type: application/octet-stream', 'Content-Transfer-Encoding: base64',
    'Content-Disposition: attachment; filename=sample.bin', '', base64_encode("\x00\xff\r\n"), '--probe--', '',
]);
if (($argv[1] ?? '') === '--peer') {
    $socket = stream_socket_server('tcp://127.0.0.1:0');
    echo stream_socket_get_name($socket, false) . "\n";
    $client = stream_socket_accept($socket, 5);
    stream_set_timeout($client, 5);
    fwrite($client, "* OK fixture\r\n");
    while ($line = fgets($client)) {
        [$tag, $command] = explode(' ', trim($line), 2);
        if (str_starts_with($command, 'SELECT ')) {
            fwrite($client, "* 1 EXISTS\r\n* OK [UIDVALIDITY 913] stable\r\n");
        } elseif ($command === 'UID FETCH 47 (UID FLAGS RFC822.SIZE BODY.PEEK[])') {
            $size = strlen($raw);
            // Sequence number is intentionally different from the UID.
            fwrite($client, "* 1 FETCH (UID 47 FLAGS () RFC822.SIZE $size BODY[] {" . $size . "}\r\n" . $raw . ")\r\n");
        } elseif (!str_starts_with($command, 'LOGIN ') && $command !== 'LOGOUT') {
            exit(3);
        }
        fwrite($client, "$tag OK done\r\n");
        if ($command === 'LOGOUT') {
            exit(0);
        }
    }
    exit(4);
}
require '/var/www/html/vendor/autoload.php';
final class ProbeImap extends Imap
{
    public int $validity;
    public function selectFolder($globalName)
    {
        $this->currentFolder = $globalName;
        $this->validity = $this->protocol->select($globalName)['uidvalidity'];
    }
    public function peek(int $uid): array
    {
        return $this->protocol->fetch(['UID', 'FLAGS', 'RFC822.SIZE', 'BODY.PEEK[]'], $uid, null, true);
    }
}
$peer = proc_open([PHP_BINARY, __FILE__, '--peer'], [1 => ['pipe', 'w']], $pipes);
try {
    $address = trim(fgets($pipes[1]));
    if (!preg_match('/^127\.0\.0\.1:([0-9]+)$/D', $address, $matches)) {
        throw new RuntimeException('Invalid fixture address');
    }
    $storage = new ProbeImap(['host' => '127.0.0.1', 'port' => (int) $matches[1], 'user' => 'fixture']);
    $data = $storage->peek(47);
    if ($storage->validity !== 913 || (int) $data['UID'] !== 47 || $data['FLAGS'] !== []
        || (int) $data['RFC822.SIZE'] !== strlen($raw) || $data['BODY[]'] !== $raw) {
        throw new RuntimeException('Raw MIME or mailbox identity mismatch');
    }
    $storage->close();
} finally {
    fclose($pipes[1]);
    $result = proc_close($peer);
}
if ($result !== 0) {
    throw new RuntimeException('Unexpected transport command');
}
echo "OK Laminas UIDVALIDITY, UID, flags, byte-identical MIME over loopback, no mutation\n";
