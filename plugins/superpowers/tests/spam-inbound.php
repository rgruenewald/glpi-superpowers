<?php
/** Native GLPI collection via a synthetic TLS peer, on a fresh disposable stack only. */
declare(strict_types=1);

use GlpiPlugin\Superpowers\Modules;
use GlpiPlugin\Superpowers\Spam\{Entries, Ledger, Management, Origin, Quarantine, Receiver};
use GlpiPlugin\Superpowers\Core\Settings\SettingsSnapshot;
use GlpiPlugin\Superpowers\Spam\Mark;
use Laminas\Mail\Storage\Message;

if (PHP_SAPI !== 'cli' || getenv('SUPERPOWERS_E2E') !== '1' || getenv('GLPI_SMTP_HOST') !== 'mailpit') {
    exit(2);
}
function verifyInbound(bool $ok, string $test): void
{
    if (!$ok) {
        throw new RuntimeException($test);
    }
    echo "OK $test\n";
}
$tag = $argv[1] ?? bin2hex(random_bytes(6));
$raw = implode("\r\n", ['Date: Mon, 16 Mar 2026 10:00:00 +0000', 'From: Alex <blockedTAG@example.test>',
    'To: receiver@example.test',
    "Message-ID: <$tag@example.test>", "Subject: Inbound $tag", 'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8', '', 'A message with trailing spaces  ', '']);
$raw = str_replace('blockedTAG', 'blocked' . $tag, $raw);
if (isset($argv[1])) {
    // Send untagged data and the final tagged response without waiting for
    // a delayed TCP ACK between the two TLS writes on every IMAP command.
    $context = stream_context_create([
        'socket' => ['tcp_nodelay' => true],
        'ssl' => ['local_cert' => __DIR__ . '/cert', 'local_pk' => __DIR__ . '/key'],
    ]);
    $socket = stream_socket_server('tls://127.0.0.1:0', $errno, $error, STREAM_SERVER_BIND | STREAM_SERVER_LISTEN, $context);
    echo stream_socket_get_name($socket, false) . "\n";
    // GLPI opens the next storage before releasing the previous one. Serve the
    // first cron connection independently so neither TLS handshake blocks LOGOUT.
    $retries = array_merge(range(0, 4), [5, 5, 5], range(5, 26));
    $cronPeer = ($argv[2] ?? '') === 'cron';
    foreach ($retries as $attempt => $retry) {
        if (($retry === 15) !== $cronPeer) {
            continue;
        }
        $step = $attempt > 5 ? $attempt - 1 : $attempt;
        $client = stream_socket_accept($socket, 8);
        stream_set_timeout($client, 8);
        fwrite($client, "* OK fixture\r\n");
        $ack = [];
        $mails = $retry ? [49 => str_replace('blocked', 'allowed', $raw)] : [
            46 => str_replace('From: Alex', 'Broken: Alex', $raw), 47 => $raw,
            49 => str_replace('blocked', 'allowed', $raw),
        ];
        $mails[49] = str_replace(['Inbound ', 'Message-ID: <'], ['Regular ', 'Message-ID: <regular'], $mails[49]);
        if ($retry >= 2) {
            $name = $retry === 5 ? 'Refused' : 'Direct';
            $mails = [50 => str_replace(['Regular ', '<regular'], [$name . ' ', '<' . $name], $mails[49])];
        }
        if ($retry >= 2 && $retry <= 4) {
            $mails[51] = str_replace('Direct', 'Second', $mails[50]);
        } elseif ($retry >= 6) {
            $mails = [60 => str_replace('From: Alex', 'Broken: Alex', $raw), 61 => str_replace('Direct', 'Budget', $mails[50])];
        }
        if ($retry >= 8) {
            $mails = [];
            foreach ([70, 71, 72] as $uid) {
                $mails[$uid] = str_replace(['blocked', 'Inbound ', 'Message-ID: <'], ['allowed', "Batch$uid ", "Message-ID: <batch$uid"], $raw);
            }
        }
        if ($retry >= 10 && $retry <= 14) {
            if ($retry === 10) {
                $ticket = (int) fgets(STDIN);
            }
            $mails = [73 => str_replace(['blocked', 'Subject: Inbound', 'Message-ID: <'],
                ['allowed', sprintf('Subject: [GLPI #%07d]', $ticket), 'Message-ID: <reply'], $raw)];
        }
        if ($retry === 12) {
            $mails = [74 => str_replace('<reply', '<closing', $mails[73])];
        } elseif ($retry === 13 || $retry === 14) {
            $mails = [75 => str_replace(['blocked', 'Inbound ', 'Message-ID: <'], ['crash', 'Crash ', 'Message-ID: <crash'], $raw)];
        } elseif ($retry >= 23) {
            $first = $retry <= 24 ? 88 : 90;
            $mails = [
                $first => str_replace(['blocked', 'Inbound ', 'Message-ID: <'], ['clean', "BeforeAck$first ", "Message-ID: <ack$first"], $raw),
                $first + 1 => str_replace('blocked', 'queued', $raw),
            ];
        } elseif ($retry >= 21) {
            $mails = [84 => str_replace(['blocked', 'Inbound ', 'Message-ID: <'], ['clean', 'Buffered ', 'Message-ID: <buffered'], $raw),
                85 => str_replace('blocked', 'queued', $raw), 86 => $raw];
            if ($retry === 22) {
                $mails[87] = $raw;
            }
        } elseif ($retry >= 19) {
            $mails = [];
            foreach ([79, 80, 81, 82, 83] as $uid) {
                $name = $uid === 79 ? 'BrokenSize' : ($uid === 80 ? 'Valid' . $retry : 'Seen' . $uid);
                $mails[$uid] = str_replace(['blocked', 'Inbound ', 'Message-ID: <'], ['clean', $name . ' ', 'Message-ID: <' . $name], $raw);
            }
        } elseif ($retry >= 17) {
            $mails = [78 => str_replace(['blocked', 'Inbound ', 'Message-ID: <'], ['changed', 'Changed ', 'Message-ID: <changed'], $raw)];
        } elseif ($retry >= 15) {
            $mails = [76 => str_replace(['blocked', 'Message-ID: <'], ['allowed', 'Message-ID: <cron'], $raw)];
            if ($retry === 16) {
                $mails[77] = str_replace('<cron', '<extra', $mails[76]);
            }
        }
        // The server removed UID 50 on step 3 but the client never received success.
        if ($retry === 4) {
            unset($mails[50]);
        }
        if ($step === 7) {
            $mails = [52 => str_replace('Refused', 'Lost', $mails[50])];
        }
        $examining = false;
        $fetched = [];
        while ($line = fgets($client)) {
            [$token, $command] = explode(' ', trim($line), 2);
            if ($command === 'EXAMINE "Refused"' && $retry === 6) {
                $examining = true;
                fwrite($client, "* 0 EXISTS\r\n* OK [UIDVALIDITY 913] stable\r\n");
            } elseif (str_starts_with($command, 'SELECT ')) {
                $examining = false;
                fwrite($client, "* " . count($mails) . " EXISTS\r\n* OK [UIDVALIDITY 913] stable\r\n");
            } elseif ($command === 'CAPABILITY') {
                fwrite($client, "* CAPABILITY IMAP4rev1 UIDPLUS\r\n");
            } elseif ($command === 'SEARCH ALL') {
                fwrite($client, "* SEARCH " . implode(' ', range(1, count($mails))) . "\r\n");
            } elseif ($command === 'UID SEARCH ALL') {
                fwrite($client, ($examining ? "* SEARCH" : "* SEARCH " . implode(' ', array_keys($mails))) . "\r\n");
            } elseif ($command === 'FETCH 1:* (UID)') {
                foreach (array_keys($mails) as $index => $key) {
                    fwrite($client, '* ' . ($index + 1) . " FETCH (UID $key)\r\n");
                }
            } elseif (preg_match('/^UID FETCH ([0-9]+) /', $command, $match)) {
                $key = (int) $match[1];
                $fetched[] = $key;
                if ($key === 86) {
                    $expected = $retry === 21 ? [] : ['UID STORE 84 +FLAGS.SILENT (\Deleted)', 'UID EXPUNGE 84',
                        'UID STORE 85 +FLAGS.SILENT (\Deleted)', 'UID EXPUNGE 85'];
                    verifyInbound($fetched === [84, 85, 86] && $ack === $expected, 'only acknowledge after durable import and hold on reconnect');
                    fclose($client);
                    continue 2;
                }
                $body = $mails[$key];
                $size = strlen($body);
                $declared = $key === 79 ? $size + 1 : $size;
                $flags = [81 => '\SEEN', 82 => '\seen', 83 => '\Seen'][$key] ?? '';
                fwrite($client, "* 1 FETCH (UID $key FLAGS ($flags) RFC822.SIZE $declared BODY[] {" . $size . "}\r\n" . $body . ")\r\n");
            } elseif (str_starts_with($command, 'UID ')) {
                if (str_starts_with($command, 'UID COPY 49 ') || str_starts_with($command, 'UID COPY 50 ')) {
                    $ack[] = 'copy';
                    if (!$retry || $step === 5) {
                        fwrite($client, "$token NO archive unavailable\r\n");
                        continue;
                    }
                } else {
                    $ack[] = $command;
                    if ($command === 'UID EXPUNGE 91') {
                        $expected = $retry === 25 ? [] : ['UID STORE 90 +FLAGS.SILENT (\Deleted)', 'UID EXPUNGE 90'];
                        verifyInbound($fetched === [90, 91] && $ack === [...$expected, 'UID STORE 91 +FLAGS.SILENT (\Deleted)', $command],
                            'disconnect on the final EXPUNGE');
                        fclose($client);
                        continue 2;
                    }
                    if (str_starts_with($command, 'UID STORE 89 ') || $command === 'UID EXPUNGE 52' || (in_array($retry, [2, 8, 10], true) && str_starts_with($command, 'UID STORE')) || ($retry === 3 && str_starts_with($command, 'UID EXPUNGE'))) {
                        fwrite($client, "$token NO temporary failure\r\n");
                        continue;
                    }
                }
            } elseif (!str_starts_with($command, 'LOGIN ') && $command !== 'LOGOUT') {
                throw new RuntimeException('Unexpected fixture command: ' . $command);
            }
            fwrite($client, "$token OK done\r\n");
            if ($command === 'LOGOUT') {
                $expected = $retry ? ['copy', 'UID STORE 49 +FLAGS.SILENT (\Deleted)', 'UID EXPUNGE 49']
                    : ['UID STORE 47 +FLAGS.SILENT (\Deleted)', 'UID EXPUNGE 47', 'copy'];
                if ($retry >= 2) {
                    $expected = ['UID STORE 50 +FLAGS.SILENT (\Deleted)'];
                    if ($retry !== 2) {
                        $expected[] = 'UID EXPUNGE 50';
                    }
                }
                if ($retry === 2) {
                    $expected = ['UID STORE 51 +FLAGS.SILENT (\Deleted)'];
                } elseif ($retry === 4) {
                    $expected = ['UID STORE 51 +FLAGS.SILENT (\Deleted)', 'UID EXPUNGE 51'];
                } elseif ($retry >= 12) {
                    $uid = $retry === 12 ? 74 : 76;
                    $expected = in_array($retry, [13, 14, 17, 18], true) ? [] :
                        ["UID STORE $uid +FLAGS.SILENT (\\Deleted)", "UID EXPUNGE $uid"];
                    if ($retry === 16 && $fetched !== [76]) {
                        throw new RuntimeException('Exceeded shared budget');
                    }
                } elseif ($retry >= 10) {
                    $expected = ['UID STORE 73 +FLAGS.SILENT (\Deleted)'];
                    if ($retry === 11) {
                        $expected[] = 'UID EXPUNGE 73';
                    }
                } elseif ($retry >= 8) {
                    $expected = [];
                    foreach ([70, 71, 72] as $uid) {
                        $expected[] = 'UID STORE ' . $uid . ' +FLAGS.SILENT (\Deleted)';
                        if ($retry === 8) {
                            break;
                        }
                        $expected[] = 'UID EXPUNGE ' . $uid;
                    }
                } elseif ($retry >= 6) {
                    $expected = $retry === 6 ? [] : ['UID STORE 61 +FLAGS.SILENT (\Deleted)', 'UID EXPUNGE 61'];
                    verifyInbound($fetched === [54 + $retry], 'bounded fetch');
                }
                if ($attempt === 5) {
                    if ($fetched) {
                        throw new RuntimeException('Contended import fetched a message');
                    }
                    $expected = [];
                } elseif ($step === 7) {
                    $expected = ['UID STORE 52 +FLAGS.SILENT (\Deleted)', 'UID EXPUNGE 52'];
                } elseif ($retry === 5) {
                    $expected = $step === 5 ? ['copy'] : array_merge(['copy'], $expected);
                } elseif ($retry === 23 || $retry === 24) {
                    verifyInbound($fetched === [88, 89], 'both messages fetched before STORE refusal');
                    $expected = $retry === 23 ? [] : ['UID STORE 88 +FLAGS.SILENT (\Deleted)', 'UID EXPUNGE 88'];
                    $expected[] = 'UID STORE 89 +FLAGS.SILENT (\Deleted)';
                } elseif ($retry >= 21) {
                    throw new RuntimeException('Missing simulated disconnect');
                } elseif ($retry >= 19) {
                    verifyInbound($fetched === [79, 80, 81, 82, 83], 'small mailbox traversal');
                    $expected = ['UID STORE 80 +FLAGS.SILENT (\Deleted)', 'UID EXPUNGE 80'];
                }
                if ($ack !== $expected) {
                    throw new RuntimeException(json_encode($ack));
                }
                fclose($client);
                continue 2;
            }
        }
        throw new RuntimeException("IMAP attempt $attempt ended before LOGOUT");
    }
    exit(0);
}
require '/var/www/html/vendor/autoload.php';
$kernel = new Glpi\Kernel\Kernel();
$kernel->boot();
$auth = new Auth();
$auth->auth_succeded = $auth->user->getFromDB(2);
Session::init($auth, true);
Session::changeActiveEntities(0, false);
$CFG_GLPI['use_anonymous_helpdesk'] = 1;
Modules::save('toggle', ['module' => 'spam', 'enabled' => '1', 'revision' => Modules::revision(), 'complete' => '1']);
Modules::register(static fn(array $active) => plugin_superpowers_register_modules($active, ''));
$entry = Entries::add('block', 'blocked' . $tag . '@example.test', 'Test');
$peer = proc_open([PHP_BINARY, __FILE__, $tag], [0 => ['pipe', 'r'], 1 => ['pipe', 'w']], $pipes);
try {
    $address = trim(fgets($pipes[1]));
    verifyInbound((bool) preg_match('/^127\.0\.0\.1:[0-9]+$/D', $address), 'loopback');
    $host = '{' . $address . '/spimap/ssl}INBOX';
    verifyInbound(Toolbox::parseMailServerConnectString($host)['type'] === 'spimap', 'registered');
    $DB->insert('glpi_mailcollectors', ['name' => $tag . '@example.test', 'login' => $tag, 'host' => $host,
        'passwd' => '', 'accepted' => 'Archive', 'refused' => 'Refused', 'is_active' => 1, 'filesize_max' => 1048576, 'requester_field' => 0]);
    $id = (int) $DB->insertId();
    $collector = new MailCollector();
    $collector->getFromDB($id);
    $automatic = Receiver::enrolled($collector->fields);
    verifyInbound(!$automatic->excluded && $automatic->entity === 0, 'new receiver covered by default from GLPI rules');
    Management::submit(['operation' => 'setup', 'confirmed' => '1', 'complete' => '1',
        'revision' => Management::view('setup', [])['revision'], 'excluded' => [$id => '1']]);
    $excluded = Receiver::enrolled($collector->fields);
    verifyInbound($excluded->excluded && !Quarantine::hold($excluded, Origin::inspect($excluded, new Message(['raw' => $raw]), $raw), $raw, 913, 47), 'exception bypasses block');
    Management::submit(['operation' => 'setup', 'confirmed' => '1', 'complete' => '1', 'days' => '30',
        'revision' => Management::view('setup', [])['revision'], 'excluded' => []]);
    $receiver = Receiver::enrolled($collector->fields);
    $inspect = static fn(string $text) => Origin::inspect($receiver, new Message(['raw' => $text]), $text);
    $origin = $inspect($raw);
    verifyInbound($origin->direct && !$origin->participant(0), 'From alone is not participation');
    foreach (['Reply-To: other@example.test', 'X-Superpowers-Verified-From: other@example.test'] as $header) {
        $other = $inspect($header . "\r\n" . $raw);
        verifyInbound($other->sender === $origin->sender && $other->direct, 'only From determines the address');
    }
    verifyInbound(!$inspect("Resent-From: other@example.test\r\n" . $raw)->direct, 'resent mail is not a direct reply');
    try {
        $inspect(str_replace('From: Alex', 'From: other@example.test, Alex', $raw));
        throw new RuntimeException('Ambiguous From accepted');
    } catch (DomainException $error) {
        verifyInbound($error->getMessage() === 'sender', 'ambiguous From rejected');
    }
    foreach (['accepted', 'refused'] as $field) {
        $DB->beginTransaction();
        try {
            $DB->update('glpi_mailcollectors', [$field => 'inbox'], ['id' => $id]);
            verifyInbound(!Management::view('setup', [])['receivers'][$id]['valid'], $field . ' same folder invalid');
            Receiver::enrolled($DB->request(['FROM' => 'glpi_mailcollectors', 'WHERE' => ['id' => $id]])->current());
            throw new RuntimeException('Same folder accepted');
        } catch (DomainException $error) {
            verifyInbound($error->getMessage() === 'receiver', $field . ' same folder blocked');
        } finally {
            $DB->rollBack();
        }
    }
    $DB->update('glpi_mailcollectors', ['filesize_max' => 0], ['id' => $id]);
    $collector->collect($id);
    unset($collector);
    verifyInbound(countElementsInTable('glpi_tickets', ['name' => 'Regular ' . $tag]) === 1, 'regular import without attachments');
    $DB->update('glpi_mailcollectors', ['filesize_max' => 1048576], ['id' => $id]);
    verifyInbound(countElementsInTable(Quarantine::TABLE, ['mailcollectors_id' => $id, 'state' => 'archive']) === 1, 'archive retry pending');
    (new MailCollector())->collect($id);
    verifyInbound(countElementsInTable('glpi_tickets', ['name' => 'Regular ' . $tag]) === 1
        && !countElementsInTable(Quarantine::TABLE, ['mailcollectors_id' => $id, 'state' => 'archive']), 'malformed skipped, archive retried without re-import');
    $DB->update('glpi_mailcollectors', ['accepted' => ''], ['id' => $id]);
    $cursors = 'glpi_plugin_superpowers_spam_cursors';
    foreach (['STORE', 'EXPUNGE'] as $failure) {
        try {
            (new MailCollector())->collect($id);
            throw new RuntimeException('Unexpected acknowledgement');
        } catch (DomainException $error) {
            verifyInbound($error->getMessage() === 'acknowledge', $failure . ' interruption');
            verifyInbound(countElementsInTable($cursors, ['id' => $id, 'binding' => $receiver->binding, 'validity' => 913,
                'last_uid' => $failure === 'STORE' ? 51 : 50, 'cycle_max_uid' => 51]) === 1,
                'interruption reserves only the last attempted UID');
            verifyInbound(countElementsInTable(Quarantine::TABLE, ['mailcollectors_id' => $id, 'state' => 'delete']) === 2,
                'both delivery markers before first acknowledgement');
        }
    }
    (new MailCollector())->collect($id);
    verifyInbound(countElementsInTable('glpi_tickets', ['name' => 'Direct ' . $tag]) === 1, 'direct retry without re-import');
    verifyInbound(countElementsInTable('glpi_tickets', ['name' => 'Second ' . $tag]) === 1, 'second ticket not duplicated');
    verifyInbound(!Receiver::pending(), 'missing expunged UID reconciled without re-import');
    $DB->beginTransaction();
    try {
        foreach (['delete', 'copied', 'archive', 'importing', 'refused_done', 'refused_copied'] as $index => $state) {
            $folder = str_starts_with($state, 'refused') ? 'Refused' : null;
            $DB->insert(Quarantine::TABLE, [
                'mailcollectors_id' => $id, 'entities_id' => 0, 'state' => $state,
                'binding' => Quarantine::scope($receiver, 913, $folder),
                'fingerprint' => Quarantine::fingerprint($receiver, 913, 200 + $index, $folder),
                'checksum' => hash('sha256', $state), 'sender' => '', 'received_at' => time(),
            ]);
        }
        $empty = static fn() => [['SEARCH']];
        $markers = static fn() => countElementsInTable(Quarantine::TABLE, ['mailcollectors_id' => $id,
            'state' => ['delete', 'copied', 'archive', 'importing', 'refused_done', 'refused_copied']]);
        Quarantine::snapshot($receiver, 914, $empty);
        Quarantine::snapshot($receiver, 913, $empty, 'Other');
        try {
            Quarantine::snapshot($receiver, 913, static fn() => false);
            throw new RuntimeException('Unexpected empty response');
        } catch (DomainException $error) {
            verifyInbound($error->getMessage() === 'snapshot' && $markers() === 6, 'failed inventory and different scopes retain markers');
        }
        Quarantine::snapshot($receiver, 913, static fn() => [['SEARCH', '200']]);
        verifyInbound($markers() === 5 && countElementsInTable(Quarantine::TABLE, ['state' => 'delete']) === 1,
            'pending UID retained for retry after EXPUNGE failure');
        Quarantine::snapshot($receiver, 913, $empty, 'Refused');
        Quarantine::snapshot($receiver, 913, $empty);
        verifyInbound($markers() === 2 && countElementsInTable(Quarantine::TABLE, ['state' => ['importing', 'archive']]) === 2,
            'absent refused and inbox deliveries reconciled, uncertain import and pending archive retained');
    } finally {
        $DB->rollBack();
    }
    $DB->insert('glpi_notimportedemails', ['from' => 'test@example.test', 'to' => 'receiver@example.test', 'date' => '2025-01-01 01:00:00', 'reason' => 1, 'mailcollectors_id' => $id, 'messageid' => '<Refused' . $tag . '@example.test>', 'users_id' => 2]);
    $rejected = $DB->insertId();
    $DB->update('glpi_mailcollectors', ['accepted' => 'Archive', 'filesize_max' => 0], ['id' => $id]);
    $parallel = new DB();
    $lock = 'sp.collect.' . $id;
    verifyInbound($parallel->getLock($lock), 'concurrent collector owns receiver lock');
    try {
        (new MailCollector())->deleteOrImportSeveralEmails([$rejected], 1, 0);
        throw new RuntimeException('Concurrent refused import accepted');
    } catch (DomainException $error) {
        verifyInbound($error->getMessage() === 'busy' && !countElementsInTable('glpi_tickets', ['name' => 'Refused ' . $tag])
            && countElementsInTable('glpi_notimportedemails', ['id' => $rejected]) === 1, 'concurrent manual import stops before reading');
    } finally {
        $parallel->releaseLock($lock);
    }
    try {
        (new MailCollector())->deleteOrImportSeveralEmails([$rejected], 1, 0);
        throw new RuntimeException('Unexpected refused archive success');
    } catch (DomainException $error) {
        verifyInbound($error->getMessage() === 'acknowledge' && countElementsInTable('glpi_tickets', ['name' => 'Refused ' . $tag]) === 1
            && countElementsInTable(Quarantine::TABLE, ['state' => 'refused_done']) === 1, 'refused import durable before failed copy');
    }
    $DB->update('glpi_mailcollectors', ['filesize_max' => 1048576], ['id' => $id]);
    (new MailCollector())->deleteOrImportSeveralEmails([$rejected], 1, 0);
    $DB->update('glpi_mailcollectors', ['accepted' => ''], ['id' => $id]);
    verifyInbound($parallel->getLock($lock), 'manual import releases receiver lock after failure and retry');
    $parallel->releaseLock($lock);
    verifyInbound(!countElementsInTable(Quarantine::TABLE, ['state' => ['refused_done', 'refused_copied']]), 'refused copy retry completed');
    verifyInbound(countElementsInTable('glpi_tickets', ['name' => 'Refused ' . $tag]) === 1
        && !countElementsInTable('glpi_notimportedemails', ['id' => $rejected]), 'native refused folder import');
    // An EXPUNGE succeeded remotely but the client could not confirm it.
    $DB->insert('glpi_notimportedemails', ['from' => 'test@example.test', 'to' => 'receiver@example.test',
        'date' => '2025-01-01 01:00:00', 'reason' => 1, 'mailcollectors_id' => $id,
        'messageid' => '<Lost' . $tag . '@example.test>', 'users_id' => 2]);
    $lost = $DB->insertId();
    try {
        (new MailCollector())->deleteOrImportSeveralEmails([$lost], 1, 0);
        throw new RuntimeException('Unexpected refused expunge success');
    } catch (DomainException $error) {
        verifyInbound($error->getMessage() === 'acknowledge' && Receiver::pending(), 'unconfirmed refused expunge');
    }
    foreach ([0, 1] as $expected) {
        $limited = new MailCollector();
        $limited->maxfetch_emails = 1;
        $limited->collect($id);
        unset($limited);
        if (!$expected) {
            verifyInbound(!countElementsInTable('glpi_notimportedemails', ['id' => $lost]) && !Receiver::pending()
                && countElementsInTable('glpi_tickets', ['name' => 'Lost ' . $tag]) === 1,
                'ordinary mailgate reconciles absent refused UID after clearing rejection log');
        }
        verifyInbound(countElementsInTable('glpi_tickets', ['name' => 'Budget ' . $tag]) === $expected, 'bounded continuation');
    }
    // Use the source written by GLPI's real item_add hook, not a seeded source row.
    $regular = $DB->request(['FROM' => 'glpi_tickets', 'WHERE' => ['name' => 'Regular ' . $tag]])->current();
    $regularId = (int) $regular['id'];
    $DB->beginTransaction();
    try {
        $save = static fn(string $section, array $input) => Modules::save($section, $input + ['complete' => '1', 'revision' => Modules::revision()]);
        $save('overview', ['overview' => '1', 'setup_profiles' => ['overview' => ['4']]]);
        $save('toggle', ['module' => 'workspace', 'enabled' => '1']);
        $values = SettingsSnapshot::values();
        $values['quick_row'] = '1';
        $values['quick_actions'] = json_encode(['spam' => 'more']);
        SettingsSnapshot::save(json_encode($values));
        $preview = Mark::preview('row', (string) $regularId);
        $sender = 'allowed' . $tag . '@example.test';
        verifyInbound($preview['rows'][$regularId]['sender'] === $sender && $preview['rows'][$regularId]['block'], 'imported sender in preview');
        verifyInbound(Mark::confirm(['token' => $preview['token'], 'confirmed' => '1',
            'options' => [$regularId => ['block' => '1']]]) === 1 && Entries::matchSender($sender)
            && countElementsInTable('glpi_tickets', ['id' => $regularId, 'is_deleted' => 0]), 'block only imported sender');
    } catch (Throwable $error) {
        $DB->rollBack();
        throw $error;
    }
    $DB->commit();
    $batch = ['sender' => $sender, 'state' => 'held'];
    try {
        (new MailCollector())->collect($id);
        throw new RuntimeException('Unexpected batch acknowledgement');
    } catch (DomainException $error) {
        verifyInbound($error->getMessage() === 'acknowledge' && countElementsInTable(Quarantine::TABLE, $batch) === 3,
            'all originals committed before first STORE');
    }
    (new MailCollector())->collect($id);
    verifyInbound(countElementsInTable(Quarantine::TABLE, $batch) === 3
        && countElementsInTable(Entries::TABLE, ['target' => $sender, 'hits' => 3]) === 1
        && !countElementsInTable('glpi_tickets', ['name' => ['LIKE', 'Batch% ' . $tag]]), 'batch retry without duplicate hits or tickets');
    fwrite($pipes[0], $regularId . "\n");
    $CFG_GLPI['use_anonymous_followups'] = 1;
    $replySubject = sprintf('[GLPI #%07d] %s', $regularId, $tag);
    $DB->beginTransaction();
    $DB->insert('glpi_rules', ['sub_type' => RuleMailCollector::class, 'name' => 'Reject ' . $tag,
        'ranking' => 0, 'is_active' => 1, 'match' => 'AND']);
    $rule = $DB->insertId();
    $DB->insert('glpi_rulecriterias', ['rules_id' => $rule, 'criteria' => 'subject', 'condition' => Rule::PATTERN_IS, 'pattern' => $replySubject]);
    $DB->insert('glpi_ruleactions', ['rules_id' => $rule, 'action_type' => 'assign', 'field' => '_refuse_email_with_response', 'value' => '1']);
    try {
        $candidate = $inspect(str_replace(['blocked', 'Inbound ' . $tag], ['allowed', $replySubject], $raw));
        verifyInbound($candidate->participant(0), 'blocked participant before refusal');
        // Simulate a previous receiver caching a rule since removed by the administrator.
        SingletonRuleList::getInstance(RuleMailCollector::class, 0)->load = 0;
        (new RuleMailCollectorCollection())->getCollectionDatas(1, 1);
        verifyInbound(in_array($rule, array_map(static fn($r) => $r->getID(),
            SingletonRuleList::getInstance(RuleMailCollector::class, 0)->list)), 'reply refusal cached before rollback');
        Quarantine::hold($receiver, $candidate, $raw, 913, 73);
        throw new RuntimeException('Automatic response rule accepted');
    } catch (DomainException $error) {
        verifyInbound($error->getMessage() === 'receiver' && !Receiver::fixedRoute($id, 0), 'reply rule stops automatic handoff');
    } finally {
        $DB->rollBack();
    }
    try {
        (new MailCollector())->collect($id);
        throw new RuntimeException('Unexpected reply acknowledgement');
    } catch (DomainException $error) {
        verifyInbound($error->getMessage() === 'acknowledge', 'reply interruption');
    }
    $followup = $DB->request(['FROM' => 'glpi_itilfollowups', 'WHERE' => ['itemtype' => Ticket::class, 'items_id' => $regularId]])->current();
    verifyInbound($followup && countElementsInTable(Quarantine::TABLE, ['tickets_id' => $regularId, 'followups_id' => $followup['id']]) === 1
        && countElementsInTable(Entries::TABLE, ['target' => $sender, 'hits' => 3]) === 1, 'reply imported without gateway on original ticket');
    (new MailCollector())->collect($id);
    verifyInbound(!countElementsInTable(Quarantine::TABLE, ['followups_id' => $followup['id']])
        && countElementsInTable('glpi_itilfollowups', ['itemtype' => Ticket::class, 'items_id' => $regularId]) === 1,
        'reply retry removes marker without duplication');
    $before = countElementsInTable('glpi_tickets');
    $closing = new class extends MailCollector {
        public static function getTable($classname = null) { return parent::getTable(MailCollector::class); }
        public function buildTicket($uid, Message $message, $options = [])
        {
            global $DB;
            $target = $this->getItemFromHeaders($message);
            $DB->update('glpi_tickets', ['status' => Ticket::CLOSED], ['id' => $target->getID()]);
            return parent::buildTicket($uid, $message, $options);
        }
    };
    $closing->collect($id);
    unset($closing);
    verifyInbound(countElementsInTable('glpi_tickets') === $before && countElementsInTable(Quarantine::TABLE, $batch) === 4
        && countElementsInTable('glpi_itilfollowups', ['itemtype' => Ticket::class, 'items_id' => $regularId]) === 1,
        'closed during collection retained instead of new ticket');
    $hook = $PLUGIN_HOOKS['item_add']['superpowers'][Ticket::class];
    $PLUGIN_HOOKS['item_add']['superpowers'][Ticket::class] = static function (): void {
        throw new RuntimeException('Synthetic interruption after insert');
    };
    try {
        (new MailCollector())->collect($id);
    } finally {
        $PLUGIN_HOOKS['item_add']['superpowers'][Ticket::class] = $hook;
    }
    (new MailCollector())->collect($id);
    verifyInbound(countElementsInTable('glpi_tickets', ['name' => 'Crash ' . $tag]) === 1
        && countElementsInTable(Quarantine::TABLE, ['state' => 'importing', 'mailcollectors_id' => $id]) === 1,
        'uncertain native insert not acknowledged or replayed');
    verifyInbound(countElementsInTable('glpi_mailcollectors', ['is_active' => 1]) === 1, 'isolated cron receivers');
    $cronServer = proc_open([PHP_BINARY, __FILE__, $tag, 'cron'], [1 => ['pipe', 'w']], $cronPipes);
    $cronAddress = trim(fgets($cronPipes[1]));
    verifyInbound((bool) preg_match('/^127\.0\.0\.1:[0-9]+$/D', $cronAddress), 'cron loopback');
    $DB->insert('glpi_mailcollectors', ['name' => 'second' . $tag, 'login' => 'second' . $tag,
        'host' => '{' . $cronAddress . '/spimap/ssl}INBOX',
        'passwd' => '', 'accepted' => '', 'refused' => '', 'is_active' => 1, 'filesize_max' => 0, 'requester_field' => 0,
        'last_collect_date' => '2020-01-01 01:00:00']);
    $second = (int) $DB->insertId();
    Management::submit(['operation' => 'setup', 'confirmed' => '1', 'complete' => '1', 'days' => '30',
        'revision' => Management::view('setup', [])['revision'], 'excluded' => []]);
    $cron = new class {
        public array $fields = ['param' => 2];
        public array $volumes = [];
        public function addVolume(int $n): void { $this->volumes[] = $n; }
        public function log(string $message): void {}
    };
    verifyInbound(MailCollector::cronMailgate($cron) === -1 && $cron->volumes === [1, 1]
        && countElementsInTable(Quarantine::TABLE, $batch) === 6, 'two receivers share cron limit and volume');
    verifyInbound(proc_close($cronServer) === 0, 'first cron receiver acknowledgement and LOGOUT');
    $DB->delete('glpi_mailcollectors', ['id' => $second]);
    foreach (['Refused', ''] as $folder) {
        $changing = new class extends MailCollector {
            public static function getTable($classname = null) { return parent::getTable(MailCollector::class); }
            public function buildTicket($uid, Message $message, $options = [])
            {
                global $DB;
                $input = parent::buildTicket($uid, $message, $options);
                $DB->update('glpi_mailcollectors', ['is_active' => 0], ['id' => $this->getID()]);
                return $input;
            }
        };
        $DB->update('glpi_mailcollectors', ['refused' => $folder], ['id' => $id]);
        $changing->collect($id);
        verifyInbound(Quarantine::claimFailed($id, 78) || !countElementsInTable('glpi_mailcollectors', ['id' => $id, 'is_active' => 1]),
            'configuration changed during delivery');
        unset($changing);
        $DB->update('glpi_mailcollectors', ['is_active' => 1, 'refused' => 'Refused'], ['id' => $id]);
        verifyInbound(!countElementsInTable('glpi_tickets', ['name' => 'Changed ' . $tag])
            && !countElementsInTable(Quarantine::TABLE, ['fingerprint' => hash('sha256', $receiver->binding . ':913:78')]),
            'failed claim leaves message for retry');
    }
    $DB->update('glpi_mailcollectors', ['collect_only_unread' => 1], ['id' => $id]);
    foreach ([19, 20] as $attempt) {
        // Each mismatch alone must reset both position and round, even below the limit.
        $DB->update($cursors, ['binding' => $attempt === 19 ? str_repeat('0', 64) : $receiver->binding,
            'validity' => $attempt === 19 ? 913 : 914, 'last_uid' => 80, 'cycle_max_uid' => 90], ['id' => $id]);
        (new MailCollector())->collect($id);
        verifyInbound(countElementsInTable($cursors, ['id' => $id, 'binding' => $receiver->binding, 'validity' => 913,
            'last_uid' => 83, 'cycle_max_uid' => 83]) === 1, 'stale cursor scope replaced');
        verifyInbound(countElementsInTable('glpi_tickets', ['name' => 'Valid' . $attempt . ' ' . $tag]) === 1
            && !countElementsInTable('glpi_tickets', ['name' => ['LIKE', 'Seen% ' . $tag]])
            && !countElementsInTable('glpi_tickets', ['name' => 'BrokenSize ' . $tag]), 'incomplete first UID skipped and seen flags respected');
    }
    $DB->update('glpi_mailcollectors', ['collect_only_unread' => 0], ['id' => $id]);
    $queued = 'queued' . $tag . '@example.test';
    $rule = Entries::add('block', $queued, 'Interrupted batch');
    foreach ([86, 87] as $maximum) {
        try {
            (new MailCollector())->collect($id);
            verifyInbound($maximum === 86, 'interrupted batch finishes buffered imports only');
        } catch (Laminas\Mail\Protocol\Exception\RuntimeException $error) {
            verifyInbound($maximum === 87, 'FETCH error propagated when no imports are buffered');
        }
        verifyInbound(countElementsInTable($cursors, ['id' => $id, 'last_uid' => 86, 'cycle_max_uid' => $maximum]) === 1,
            'failed FETCH advances only attempted UID');
        verifyInbound(countElementsInTable('glpi_tickets', ['name' => 'Buffered ' . $tag]) === 1
            && countElementsInTable(Quarantine::TABLE, ['state' => 'delete', 'mailcollectors_id' => $id,
                'fingerprint' => Quarantine::fingerprint($receiver, 913, 84)]) === ($maximum === 86 ? 1 : 0),
            'import once and defer acknowledgement until reconnect');
        verifyInbound(countElementsInTable(Quarantine::TABLE, ['sender' => $queued, 'state' => 'held', 'mailcollectors_id' => $id]) === 1
            && countElementsInTable(Entries::TABLE, ['id' => $rule, 'hits' => 1]) === 1 && Ledger::intact(),
            'held once despite repeated FETCH failure');
    }
    // GLPI has not imported the first UID when the final hold is acknowledged.
    foreach ([88, 90] as $first) {
        foreach ([1, 2] as $attempt) {
            try {
                (new MailCollector())->collect($id);
                verifyInbound($attempt === 1, 'finish buffered import after final acknowledgement failure');
            } catch (DomainException $error) {
                verifyInbound($attempt === 2 && $first === 88 && $error->getMessage() === 'acknowledge', 'repeated STORE refusal');
            } catch (Laminas\Mail\Protocol\Exception\RuntimeException $error) {
                verifyInbound($attempt === 2 && $first === 90, 'repeated EXPUNGE disconnect');
            }
            verifyInbound(countElementsInTable('glpi_tickets', ['name' => "BeforeAck$first " . $tag]) === 1
                && countElementsInTable(Quarantine::TABLE, ['fingerprint' => Quarantine::fingerprint($receiver, 913, $first + 1),
                    'state' => 'held']) === 1 && Ledger::intact(), 'one ticket and durable final hold despite acknowledgement failure');
        }
    }
    Entries::change($rule, 'remove');
} finally {
    if (isset($cronServer) && is_resource($cronServer)) {
        proc_terminate($cronServer);
        proc_close($cronServer);
    }
    fclose($pipes[0]);
    fclose($pipes[1]);
    $result = proc_close($peer);
}
$find = static fn() => $DB->request(['FROM' => Quarantine::TABLE, 'WHERE' => ['sender' => $origin->sender, 'mailcollectors_id' => $id, 'state' => ['held', 'released']]])->current();
$row = $find();
verifyInbound($row && $row['state'] === 'held' && $row['payload'] !== $raw && (new GLPIKey())->decrypt($row['payload']) === $raw, 'durable encrypted MIME');
verifyInbound($result === 0, 'UID-only acknowledgement');
verifyInbound(!countElementsInTable('glpi_tickets', ['name' => 'Inbound ' . $tag]), 'no ticket');
verifyInbound(Quarantine::hold($receiver, $origin, $raw, 913, 47) && countElementsInTable(Entries::TABLE, ['id' => $entry, 'hits' => 1]) === 1, 'recovery without duplicate hit');
$message = (int) $row['id'];
$DB->insert('glpi_notimportedemails', ['from' => 'test@example.test', 'to' => 'receiver@example.test', 'date' => '2025-01-01 01:00:00', 'reason' => 1, 'mailcollectors_id' => $id, 'messageid' => '<other' . $tag . '@example.test>']);
$other = $DB->insertId();
$DB->update('glpi_mailcollectors', ['last_collect_date' => '2024-01-01 01:00:00'], ['id' => $id]);
$ticket = Quarantine::release($message);
verifyInbound(countElementsInTable('glpi_notimportedemails', ['id' => $other]) === 1 && countElementsInTable('glpi_mailcollectors',
    ['id' => $id, 'last_collect_date' => '2024-01-01 01:00:00']) === 1, 'other rejections and clock preserved');
verifyInbound($ticket && $find()['state'] === 'released' && (new GLPIKey())->decrypt($find()['payload']) === $raw && countElementsInTable(Quarantine::SOURCES, ['id' => $ticket, 'sender' => $origin->sender]) === 1, 'release and source');
$reply = $inspect(str_replace('Subject: Inbound', sprintf('Subject: [GLPI #%07d]', $ticket), $raw));
$CFG_GLPI['use_anonymous_followups'] = 0;
verifyInbound(!$reply->participant(0), 'anonymous followups denied');
$DB->insert('glpi_users', ['name' => 'restricted' . $tag, 'is_active' => 1]);
$restricted = (int) $DB->insertId();
$address = 'restricted' . $tag . '@example.test';
$DB->insert('glpi_useremails', ['users_id' => $restricted, 'email' => $address]);

$validator = new Origin($address, true, $reply->ticket);
verifyInbound(!$validator->participant(0), 'unrelated user');
$DB->insert('glpi_groups', ['name' => 'validate' . $tag, 'entities_id' => 0]);
$validators = (int) $DB->insertId();
$DB->insert('glpi_groups_users', ['groups_id' => $validators, 'users_id' => $restricted]);
foreach ([User::class => $restricted, Group::class => $validators] as $type => $target) {
    $DB->insert('glpi_ticketvalidations', ['tickets_id' => $ticket, 'itemtype_target' => $type, 'items_id_target' => $target]);
    $request = $DB->insertId();
    verifyInbound($validator->participant(0), 'validator ' . $type);
    $DB->delete('glpi_ticketvalidations', ['id' => $request]);
}
$supplier = 'vendor' . $tag . '@example.test';
$DB->insert('glpi_suppliers', ['name' => $tag, 'email' => $supplier]);
$DB->insert('glpi_suppliers_tickets', ['tickets_id' => $ticket, 'suppliers_id' => $DB->insertId(), 'type' => CommonITILActor::ASSIGN]);
verifyInbound((new Origin($supplier, true, $reply->ticket))->participant(0), 'assigned supplier');
$DB->insert('glpi_useremails', ['users_id' => $restricted, 'email' => $supplier]);
verifyInbound((new Origin($supplier, true, $reply->ticket))->participant(0), 'assigned supplier with account');
$DB->insert('glpi_useremails', ['users_id' => 2, 'email' => $supplier]);
verifyInbound(!(new Origin($supplier, true, $reply->ticket))->participant(0), 'ambiguous supplier identity');
$technician = 'tech' . $tag . '@example.test';
$DB->insert('glpi_useremails', ['users_id' => 2, 'email' => $technician]);
$DB->insert('glpi_groups', ['name' => $tag, 'entities_id' => 0]);
$group = $DB->insertId();
$DB->insert('glpi_groups_users', ['groups_id' => $group, 'users_id' => 2]);
$DB->insert('glpi_groups_tickets', ['groups_id' => $group, 'tickets_id' => $ticket, 'type' => CommonITILActor::ASSIGN]);
verifyInbound((new Origin($technician, true, $reply->ticket))->participant(0), 'assigned group technician');
$DB->insert('glpi_tickets_users', ['tickets_id' => $ticket, 'users_id' => $restricted, 'type' => CommonITILActor::REQUESTER]);
$denied = new Origin($address, true, $reply->ticket);
verifyInbound(!$denied->participant(0), 'active requester without followup rights');
$referenced = str_replace(['Subject: Inbound', 'Message-ID: <'],
    [sprintf('Subject: [GLPI #%07d]', $ticket), 'Message-ID: <manual'], $raw);
$resent = "Resent-From: other@example.test\r\n" . $referenced;
$indirect = $inspect($resent);
verifyInbound($indirect->ticket && !$indirect->direct && Quarantine::hold($receiver, $indirect, $resent, 914, 53), 'held resent reply');
$manual = $DB->request(['FROM' => Quarantine::TABLE, 'WHERE' => ['mailcollectors_id' => $id, 'state' => 'held', 'sender' => $origin->sender], 'ORDER' => 'id DESC'])->current();
$DB->beginTransaction();
try {
    try {
        Quarantine::release((int) $manual['id']);
        throw new RuntimeException('Unexpected resent reply');
    } catch (DomainException $error) {
        verifyInbound($error->getMessage() === 'import' && !countElementsInTable('glpi_itilfollowups',
            ['itemtype' => Ticket::class, 'items_id' => $ticket]) && countElementsInTable(Quarantine::TABLE,
            ['id' => $manual['id'], 'state' => 'held']), 'resent reply remains held');
    }
} finally {
    $DB->rollBack();
}
$directRaw = str_replace('<manual', '<direct', $referenced);
verifyInbound(Quarantine::hold($receiver, $inspect($directRaw), $directRaw, 914, 54), 'direct reply held while unauthorized');
$directId = (int) $DB->request(['FROM' => Quarantine::TABLE, 'WHERE' => ['checksum' => hash('sha256', $directRaw)]])->current()['id'];
$CFG_GLPI['use_anonymous_followups'] = 1;
verifyInbound(Quarantine::release($directId) === $ticket && countElementsInTable('glpi_itilfollowups',
    ['itemtype' => Ticket::class, 'items_id' => $ticket]) === 1 && countElementsInTable(Quarantine::TABLE,
    ['id' => $directId, 'state' => 'released', 'tickets_id' => $ticket, 'followups_id' => ['>', 0]]) === 1, 'native reply on existing ticket');
verifyInbound($reply->participant(0), 'open participant');
verifyInbound(!Quarantine::hold($receiver, $reply, $raw, 915, 55)
    && countElementsInTable(Ledger::EVENTS, ['tickets_id' => $ticket, 'action' => 'participant']) === 1
    && countElementsInTable(Ledger::EVENTS, ['action' => 'malformed']) >= 1, 'participant and malformed audit');
$reply->ticket->fields['status'] = Ticket::CLOSED;
verifyInbound(!$reply->participant(0), 'closed cannot bypass block');
try {
    Quarantine::release($message);
    throw new RuntimeException('Duplicate release');
} catch (DomainException $error) {
    verifyInbound($error->getMessage() === 'denied', 'no second release');
}
$configure = static fn(bool $excluded) => Management::submit(['operation' => 'setup', 'confirmed' => '1', 'complete' => '1',
    'revision' => Management::view('setup', [])['revision'], 'excluded' => $excluded ? [$id => '1'] : []]);
$pendingReply = Quarantine::prepare($receiver, $inspect(str_replace('Subject: Inbound', sprintf('Subject: [GLPI #%07d]', $ticket), $raw)), $raw, 917, 75);
$configure(true);
try {
    Ledger::write($pendingReply);
    throw new RuntimeException('Stale receiver exception');
} catch (DomainException $error) {
    verifyInbound($error->getMessage() === 'receiver', 'exception added before decision');
}
$configure(false);
$audit = Management::view('audit', ['action' => 'setup']);
$html = Glpi\Application\View\TemplateRenderer::getInstance()->render('@superpowers/spam.html.twig', $audit);
verifyInbound(str_contains($html, __('Exceptions', 'superpowers') . ': 0 → 1')
    && str_contains($html, __('Exceptions', 'superpowers') . ': 1 → 0') && !str_contains($html, '30 → 30')
    && !str_contains($html, $receiver->binding) && !str_contains(json_encode($audit['rows']), $receiver->binding)
    && !Management::view('audit', ['q' => $receiver->binding])['rows'], 'exception audit without bindings');
$prior = Receiver::enrolled($DB->request(['FROM' => 'glpi_mailcollectors', 'WHERE' => ['id' => $id]])->current());
$historic = str_replace(['Inbound ', 'Message-ID: <'], ['Historic ', 'Message-ID: <historic'], $raw);
$before = Origin::inspect($prior, new Message(['raw' => $historic]), $historic);
verifyInbound(Quarantine::hold($prior, $before, $historic, 914, 55), 'held before receiver exclusion');
$configure(true);
$held = $DB->request(['FROM' => Quarantine::TABLE, 'WHERE' => ['mailcollectors_id' => $id, 'state' => 'held', 'sender' => $origin->sender], 'ORDER' => 'id DESC'])->current();
$historicalTicket = Quarantine::release((int) $held['id']);
verifyInbound(countElementsInTable(Quarantine::SOURCES, ['id' => $historicalTicket, 'sender' => $origin->sender]) === 1, 'release preserves From after exclusion');
$configure(false);
$multipart = str_replace(['Inbound ', 'Message-ID: <', 'Content-Type: text/plain; charset=utf-8'],
    ['Attachment ', 'Message-ID: <attachment', 'Content-Type: multipart/mixed; boundary=fixture' . "\r\n\r\n--fixture\r\nContent-Type: text/plain"], $raw)
    . implode("\r\n", ['--fixture', 'Content-Type: text/plain; name=test.txt', 'Content-Disposition: attachment; filename=test.txt',
        'Content-Transfer-Encoding: base64', '', base64_encode('synthetic attachment'), '--fixture--', '']);
$DB->update('glpi_mailcollectors', ['filesize_max' => 0], ['id' => $id]);
verifyInbound(Quarantine::hold($receiver, $inspect($multipart), $multipart, 914, 56), 'multipart quarantined');
$attachment = $DB->request(['FROM' => Quarantine::TABLE, 'WHERE' => ['mailcollectors_id' => $id, 'state' => 'held', 'sender' => $origin->sender], 'ORDER' => 'id DESC'])->current();
$attachmentTicket = Quarantine::release((int) $attachment['id']);
$original = $DB->request(['FROM' => Quarantine::TABLE, 'WHERE' => ['id' => $attachment['id']]])->current();
verifyInbound($attachmentTicket && $original['state'] === 'released' && (new GLPIKey())->decrypt($original['payload']) === $multipart
    && !countElementsInTable('glpi_documents_items', ['itemtype' => Ticket::class, 'items_id' => $attachmentTicket]), 'original retained without attachment import');
$DB->beginTransaction();
try {
    $DB->insert('glpi_rules', ['sub_type' => RuleMailCollector::class, 'name' => 'Other ' . $tag, 'ranking' => 0, 'is_active' => 1, 'match' => 'AND']);
    $otherRule = $DB->insertId();
    $DB->insert('glpi_rulecriterias', ['rules_id' => $otherRule, 'criteria' => 'mailcollector', 'condition' => Rule::PATTERN_IS, 'pattern' => (string) $id]);
    $DB->insert('glpi_ruleactions', ['rules_id' => $otherRule, 'action_type' => 'assign', 'field' => 'entities_id', 'value' => '42']);
    try {
        Receiver::enrolled($DB->request(['FROM' => 'glpi_mailcollectors', 'WHERE' => ['id' => $id]])->current());
        throw new RuntimeException('Conflicting routing accepted');
    } catch (DomainException $error) {
        verifyInbound($error->getMessage() === 'receiver', 'conflicting rule stops retrieval');
    }
} finally {
    $DB->rollBack();
}
$DB->update('glpi_mailcollectors', ['filesize_max' => 1048576], ['id' => $id]);
$allowed = str_replace(['Attachment ', 'Message-ID: <attachment'], ['Included ', 'Message-ID: <included'], $multipart);
verifyInbound(Quarantine::hold($receiver, $inspect($allowed), $allowed, 914, 57), 'attachment allowed');
$included = $DB->request(['FROM' => Quarantine::TABLE, 'WHERE' => ['mailcollectors_id' => $id, 'state' => 'held', 'sender' => $origin->sender], 'ORDER' => 'id DESC'])->current();
$includedTicket = Quarantine::release((int) $included['id']);
verifyInbound(countElementsInTable('glpi_documents_items', ['itemtype' => Ticket::class, 'items_id' => $includedTicket]) === 1,
    'real release imports attachment');
$refused = str_replace('Inbound ', 'Reject ', $raw);
verifyInbound(Quarantine::hold($receiver, $inspect($refused), $refused, 914, 47), 'new UIDVALIDITY');
$held = $DB->request(['FROM' => Quarantine::TABLE, 'WHERE' => ['mailcollectors_id' => $id, 'state' => 'held', 'sender' => $origin->sender], 'ORDER' => 'id DESC'])->current();
$DB->insert('glpi_rules', ['sub_type' => RuleMailCollector::class, 'name' => 'Reject ' . $tag,
    'ranking' => 0, 'is_active' => 1, 'match' => 'AND']);
$rule = $DB->insertId();
$DB->insert('glpi_rulecriterias', ['rules_id' => $rule, 'criteria' => 'subject', 'condition' => Rule::PATTERN_IS, 'pattern' => 'Reject ' . $tag]);
$DB->insert('glpi_ruleactions', ['rules_id' => $rule, 'action_type' => 'assign', 'field' => '_refuse_email_with_response', 'value' => '1']);
// This fixture changes GLPI rules in the same process, unlike a fresh request.
SingletonRuleList::getInstance(RuleMailCollector::class, 0)->load = 0;
$preview = new MailCollector();
$preview->getFromDB($id);
$decision = $preview->buildTicket(47, new Message(['raw' => $refused]), ['mailgates_id' => $id, 'play_rules' => true]);
verifyInbound(!empty($decision['_refuse_email_with_response']), 'real refusal with response rule');
for ($attempt = 0; $attempt < 2; ++$attempt) {
    try {
        Quarantine::release((int) $held['id']);
        throw new RuntimeException('Unexpected import');
    } catch (DomainException $error) {
        verifyInbound($error->getMessage() === 'import' && countElementsInTable(Quarantine::TABLE,
            ['id' => $held['id'], 'state' => 'held', 'checksum' => hash('sha256', $refused)]) === 1, 'refusal retained');
    }
}
$DB->update('glpi_rules', ['is_active' => 0], ['id' => $rule]);
// Rehearse the upgrade with real signed events on this disposable stack.
require_once GLPI_ROOT . '/plugins/superpowers/inc/hook.class.php';
$lookup = ['hold_message_id' => (int) $held['id']];
verifyInbound(isIndex(Ledger::EVENTS, 'idx_hold_message') && countElementsInTable(Ledger::EVENTS, $lookup) === 1
    && Ledger::intact(), 'fresh indexed hold');
$DB->doQuery('ALTER TABLE ' . Ledger::EVENTS . ' DROP INDEX idx_hold_message, DROP COLUMN hold_message_id');
verifyInbound(PluginSuperpowersHook::migrateSchema() && PluginSuperpowersHook::migrateSchema()
    && isIndex(Ledger::EVENTS, 'idx_hold_message') && countElementsInTable(Ledger::EVENTS, $lookup) === 1
    && Ledger::intact(), 'indexed hold survives migration and repeat with intact journal');
$view = Management::view('held', ['q' => $origin->sender, 'sort' => 'receiver', 'expiryfrom' => date('Y-m-d')]);
verifyInbound(!Management::view('held', ['q' => 'missing@example.invalid'])['rows'], 'quarantine sender search');
verifyInbound((int) $view['blocks'][$held['id']]['id'] === $entry, 'quarantine shows original rule');
$expiry = (int) $held['received_at'] + 86400 * $view['days'];
$includesHeld = static fn(array $bounds) => in_array($held['id'], array_column(
    Management::view('held', ['q' => $origin->sender] + $bounds)['rows'], 'id'));
verifyInbound($includesHeld(['expiryfrom' => date('Y-m-d', $expiry), 'expiryuntil' => date('Y-m-d', $expiry)])
    && !$includesHeld(['expiryfrom' => date('Y-m-d', strtotime('+1 day', $expiry))])
    && !$includesHeld(['expiryuntil' => date('Y-m-d', strtotime('-1 day', $expiry))]), 'inclusive expiry bounds');
$routes = Receiver::settings()['receivers'];
Management::submit(['operation' => 'retention', 'confirmed' => '1', 'revision' => $view['revision'], 'days' => '35']);
verifyInbound(Receiver::settings()['days'] === 35 && Receiver::settings()['receivers'] === $routes, 'retention keeps routes');
$audit = Management::view('audit', ['action' => 'setup']);
$html = Glpi\Application\View\TemplateRenderer::getInstance()->render('@superpowers/spam.html.twig', $audit);
verifyInbound(str_contains($html, __('Quarantine retention in days', 'superpowers') . ': 30 → 35'), 'retention audit');
Management::submit(['operation' => 'remove', 'confirmed' => '1', 'id' => $entry]);
verifyInbound(!isset(Management::view('held', [])['blocks'][$held['id']]) && countElementsInTable(Quarantine::TABLE,
    ['id' => $held['id'], 'state' => 'held']) === 1, 'unblock keeps held mail');
Entries::change($entry, 'restore');
$DB->update(Quarantine::TABLE, ['received_at' => time() - 31 * 86400], ['mailcollectors_id' => $id, 'state' => ['held', 'released']]);
$errors = countElementsInTable(Ledger::EVENTS, ['action' => 'malformed']);
verifyInbound(Quarantine::malformed($receiver, 'probe', hash('sha256', 'probe'))
    && !Quarantine::malformed($receiver, 'probe', hash('sha256', 'probe'))
    && countElementsInTable(Ledger::EVENTS, ['action' => 'malformed']) === $errors + 1, 'deduplicated error');
Management::submit(['operation' => 'retention', 'confirmed' => '1', 'days' => '90',
    'revision' => Management::view('held', [])['revision']]);
verifyInbound(Quarantine::expire() === 0 && countElementsInTable(Quarantine::TABLE,
    ['mailcollectors_id' => $id, 'state' => ['held', 'released']]) === 15, 'longer retention preserves originals including three interrupted batches');
Management::submit(['operation' => 'retention', 'confirmed' => '1', 'days' => '30',
    'revision' => Management::view('held', [])['revision']]);
$DB->update('glpi_mailcollectors', ['is_active' => 0], ['id' => $id]);
$task = new CronTask();
verifyInbound($task->getFromDBbyName(GlpiPlugin\Superpowers\Spam\Retention::class, 'SpamRetention')
    && GlpiPlugin\Superpowers\Spam\Retention::cronSpamRetention($task) === 1, 'scheduled expiry without mailbox');
verifyInbound(countElementsInTable(Quarantine::TABLE, ['mailcollectors_id' => $id, 'state' => 'expired', 'payload' => null]) === 15 && Ledger::intact(), 'expiry and audit');
Entries::change($entry, 'remove');
try {
    Modules::save('toggle', ['module' => 'spam', 'enabled' => '0', 'revision' => Modules::revision(), 'complete' => '1']);
    throw new RuntimeException('Disabled with bound receivers');
} catch (InvalidArgumentException $error) {
    verifyInbound($error->getMessage() === 'receivers', 'disable guard');
}
// The synthetic crash was reconciled above. Only now may native storage resume.
$DB->delete(Quarantine::TABLE, ['state' => 'importing', 'mailcollectors_id' => $id]);
Modules::save('toggle', ['module' => 'spam', 'enabled' => '0', 'revision' => Modules::revision(), 'complete' => '1']);
$DB->update('glpi_mailcollectors', ['is_active' => 0], ['id' => $id]);
Modules::register(static fn(array $active) => plugin_superpowers_register_modules($active, ''));
verifyInbound(Toolbox::getMailServerProtocols()['spimap']['storage'] === Laminas\Mail\Storage\Imap::class, 'disabled module uses native IMAP');
$purged = new Ticket();
$events = countElementsInTable(Ledger::EVENTS);
verifyInbound(!Modules::active('spam') && countElementsInTable(Quarantine::SOURCES, ['id' => $regularId]) === 1
    && $purged->delete(['id' => $regularId, '_disablenotif' => true], true)
    && !countElementsInTable(Quarantine::SOURCES, ['id' => $regularId])
    && countElementsInTable(Ledger::EVENTS) === $events && Ledger::intact(), 'purge source while disabled');
