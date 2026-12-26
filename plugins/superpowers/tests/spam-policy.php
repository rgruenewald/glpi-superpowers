<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\Modules;
use GlpiPlugin\Superpowers\Spam\Access;
use GlpiPlugin\Superpowers\Spam\Entries;
use GlpiPlugin\Superpowers\Spam\Ledger;
use GlpiPlugin\Superpowers\Spam\Management;

if (PHP_SAPI !== 'cli' || getenv('SUPERPOWERS_E2E') !== '1' || getenv('GLPI_SMTP_HOST') !== 'mailpit') {
    exit(2);
}
require '/var/www/html/vendor/autoload.php';
$kernel = new Glpi\Kernel\Kernel();
$kernel->boot();
function policyCheck(bool $ok, string $test): void
{
    if (!$ok) {
        throw new RuntimeException($test);
    }
    echo "OK $test\n";
}
function refused(callable $change, string $why): void
{
    try {
        $change();
    } catch (DomainException $error) {
        policyCheck($error->getMessage() === $why, $why);
        return;
    }
    throw new RuntimeException('Unexpected success: ' . $why);
}
$auth = new Auth();
$auth->auth_succeded = $auth->user->getFromDB(2);
Session::init($auth, true);
Session::changeActiveEntities(0, false);
policyCheck(Access::administrator(), 'built-in recursive administrator');
policyCheck(!Modules::active('spam') && Ledger::intact(), 'off with valid journal');
refused(static fn() => Entries::add('block', 'bad@example.test', ''), 'denied');
$DB->beginTransaction();
try {
    // Nested verification must retain its shared lock until the outer read commits.
    policyCheck(Ledger::intact(), 'journal snapshot');
    $other = new DB();
    $other->beginTransaction();
    try {
        $locked = $other->doQuery('SELECT id FROM ' . Ledger::STATE . ' WHERE id=1 FOR UPDATE SKIP LOCKED');
        policyCheck($other->numrows($locked) === 0, 'concurrent writer excluded during verification');
    } finally {
        $other->rollBack();
    }
    Modules::save('toggle', ['module' => 'spam', 'enabled' => '1', 'revision' => Modules::revision(), 'complete' => '1']);
    policyCheck(Modules::active('spam'), 'independent switch');
    $raw = "Subject: Angebot im Dezember\r\nFrom: Angebot <info@example.test>\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<p>Guten Tag,</p><p>anbei erhalten Sie unser Angebot.</p><img src='https://example.test/x'><script>alert(1)</script>";
    $DB->insert(\GlpiPlugin\Superpowers\Spam\Quarantine::TABLE, [
        'fingerprint' => hash('sha256', 'preview'), 'binding' => hash('sha256', 'fixture'),
        'mailcollectors_id' => 1, 'entities_id' => 0, 'sender' => 'info@example.test', 'received_at' => time(),
        'state' => 'held', 'payload' => (new GLPIKey())->encrypt($raw), 'checksum' => hash('sha256', $raw),
    ]);
    $message = (int) $DB->insertId();
    $held = Management::view('held', ['preview' => (string) $message]);
    $preview = $held['rows'][0]['mail'];
    policyCheck($preview['subject'] === 'Angebot im Dezember' && str_contains($preview['body'], 'Guten Tag')
        && !str_contains($preview['body'], 'https:') && !str_contains($preview['body'], 'alert'), 'text preview only');
    policyCheck(!isset(Management::view('held', [])['rows'][0]['mail']['body']), 'body requested explicitly');
    $mime = "Subject: Mail\r\nContent-Type: multipart/mixed; boundary=TEST\r\n\r\n"
        . "--TEST\r\nContent-Type: text/plain\r\nContent-Disposition: attachment\r\n\r\nAttachment\r\n"
        . "--TEST\r\nContent-Type: text/plain\r\nContent-Transfer-Encoding: base64\r\n\r\n" . base64_encode('Body') . "\r\n--TEST--\r\n";
    $DB->update(\GlpiPlugin\Superpowers\Spam\Quarantine::TABLE, [
        'payload' => (new GLPIKey())->encrypt($mime), 'checksum' => hash('sha256', $mime),
    ], ['id' => $message]);
    policyCheck(\GlpiPlugin\Superpowers\Spam\Quarantine::preview($message, true)['body'] === 'Body', 'skip attachments and decode MIME');
    $DB->update(\GlpiPlugin\Superpowers\Spam\Quarantine::TABLE, ['state' => 'released'], ['id' => $message]);
    policyCheck(\GlpiPlugin\Superpowers\Spam\Quarantine::preview($message, true) === [], 'no released preview');
    foreach (['*', '*@*', '*@*.org', '*@*.*', '*@a**.test'] as $mask) {
        refused(static fn() => Entries::add('block', $mask, ''), 'invalid');
    }
    $pattern = Entries::add('block', 'news-*@List.test', '');
    $subs = Entries::add('block', '*@*.service.test', '');
    $tlds = Entries::add('block', '*@brand.*', '');
    Entries::add('protect', 'news-safe*@list.test', '');
    policyCheck(Entries::matchSender('NEWS-x@list.test') === $pattern && Entries::matchSender('news-safe1@list.test') === null
        && Entries::matchSender('xnews-x@list.test') === null, 'wildcard protection precedence');
    policyCheck(Entries::matchSender('a@sub.service.test') === $subs && Entries::matchSender('a@service.test') === null
        && Entries::matchSender('a@brand.test') === $tlds && Entries::matchSender('a@brand.test.net') === null, 'domain boundaries');
    Entries::change($pattern, 'remove');
    policyCheck(Entries::matchSender('news-x@list.test') === null, 'removed wildcard');
    Entries::change($pattern, 'restore');
    $protected = Entries::add('protect', 'safe@example.test', 'service');
    $domain = Entries::add('block', 'EXAMPLE.test', 'domain');
    policyCheck(Entries::matchSender('Safe@example.test') === null && Entries::matchSender('a@example.test') === $domain
        && Entries::matchSender('a@sub.example.test') === null, 'protection and exact domain');
    policyCheck(count(Management::view('audit', ['q' => 'EXAMPLE.TEST', 'action' => 'block', 'sort' => 'agent'])['rows']) >= 1
        && !Management::view('history', ['action' => 'protect'])['rows'], 'audit filters preserve history scope');
    policyCheck(count(Management::view('block', ['reason' => 'domain', 'sort' => 'q', 'dir' => 'asc'])['rows']) === 1
        && !Management::view('protect', ['hits' => '17'])['rows'], 'column filters');
    $DB->update(Entries::TABLE, ['created_at' => strtotime('2024-02-29 00:00:00'),
        'last_hit' => strtotime('2024-02-29 23:59:59')], ['id' => $domain]);
    foreach (['', 'last'] as $prefix) {
        $from = $prefix . 'from';
        $until = $prefix . 'until';
        $filter = static fn(array $dates) => Management::view('block', ['reason' => 'domain'] + $dates);
        policyCheck(count($filter([$from => '2024-02-29', $until => '2024-02-29'])['rows']) === 1
            && !$filter([$from => '2024-03-01'])['rows'] && !$filter([$until => '2024-02-28'])['rows'],
            $prefix . ' inclusive leap day only');
        foreach (['2024-02-30', '2023-02-29', '2024-13-01', '2024-2-29', 'dddd-dd-dd'] as $invalid) {
            $filtered = $filter([$from => $invalid, $until => $invalid]);
            policyCheck(!isset($filtered['filters'][$from]) && !isset($filtered['filters'][$until])
                && count($filtered['rows']) === 1, $prefix . ' invalid bounds ignored: ' . $invalid);
        }
    }
    $entity = (int) (new Entity())->add(['name' => 'Spam fixture', 'entities_id' => 0]);
    $login = static function (int $id, int $profile, int $scope): void {
        $_SESSION = [];
        $auth = new Auth();
        $auth->auth_succeded = $auth->user->getFromDB($id);
        Session::init($auth, true);
        Session::changeProfile($profile);
        Session::changeActiveEntities($scope, false);
        policyCheck((int) Session::getLoginUserID() === $id && (int) Session::getActiveEntity() === $scope
            && (int) $_SESSION['glpiactiveprofile']['id'] === $profile, 'native login and scope');
    };
    $accounts = [];
    foreach (['reader' => Ticket::READMY, 'technician' => Ticket::OWN] as $name => $rights) {
        $profile = (int) (new Profile())->add(['name' => 'Probe ' . $name, 'interface' => 'central']);
        $DB->update('glpi_profilerights', ['rights' => $rights], ['profiles_id' => $profile, 'name' => 'ticket']);
        $user = (int) (new User())->add(['name' => 'probe-' . $name, 'is_active' => 1]);
        (new Profile_User())->add(['users_id' => $user, 'profiles_id' => $profile, 'entities_id' => $entity, 'is_recursive' => 0]);
        policyCheck($entity > 0 && $user > 0 && $profile > 0, 'synthetic account');
        $accounts[$name] = [$user, $profile, $entity];
    }
    $login(...$accounts['reader']);
    policyCheck(Ticket::canView() && !Session::haveAccessToEntity(0), 'restricted reader');
    refused(static fn() => Entries::add('block', 'reader@example.test', ''), 'denied');
    $login(...$accounts['technician']);
    policyCheck(Access::agent() === $accounts['technician'][0] && !Session::haveAccessToEntity(0), 'restricted technician');
    policyCheck(array_keys(Management::tabs()) === ['block', 'trash', 'history'], 'agent tabs without full ticket access');
    foreach (['audit', 'setup', 'held', 'protect'] as $tab) {
        refused(static fn() => Management::view($tab, []), 'denied');
    }
    refused(static fn() => Management::submit(['operation' => 'setup', 'confirmed' => '1']), 'denied');
    refused(static fn() => Management::submit(['operation' => 'block', 'target' => 'test@example.test']), 'confirm');
    refused(static fn() => Entries::add('protect', 'other.test', ''), 'denied');
    refused(static fn() => Entries::add('block', 'other.test', ''), 'denied');
    refused(static fn() => Entries::change($protected, 'remove'), 'denied');
    refused(static fn() => Entries::add('block', 'safe@example.test', ''), 'protected');
    refused(static fn() => Entries::add('block', "user@example.test\n", ''), 'invalid');
    refused(static fn() => Entries::change($domain, 'remove'), 'denied');
    refused(static fn() => Entries::change($pattern, 'remove'), 'denied');
    refused(static fn() => Entries::add('block', '*@other.test', ''), 'denied');
    refused(static fn() => \GlpiPlugin\Superpowers\Spam\Quarantine::preview($message, true), 'denied');
    $login(2, 4, 0);
    $DB->beginTransaction();
    $route = ['entity' => $entity, 'binding' => str_repeat('a', 64), 'excluded' => true];
    Config::setConfigurationValues(Modules::CONTEXT, ['spam' => json_encode(['receivers' => [999 => $route]])]);
    $setup = Management::view('setup', []);
    policyCheck(!isset($setup['settings']['receivers'][999]), 'inactive scope hidden');
    Management::submit(['operation' => 'setup', 'revision' => $setup['revision'], 'confirmed' => '1', 'complete' => '1', 'days' => '19']);
    $settings = GlpiPlugin\Superpowers\Spam\Receiver::settings();
    policyCheck($settings['days'] === 19 && $settings['receivers'][999] === $route, 'inactive scope retained');
    $DB->rollBack();
    Entries::change($domain, 'remove');
    $login(...$accounts['technician']);
    $entry = Entries::add('block', 'Bad+Buy@Example.Test', 'synthetic');
    policyCheck(Entries::matchSender('bad+buy@example.test') === $entry && Entries::matchSender('bad@example.test') === null,
        'exact mailbox');
    $listed = Management::view('block', ['q' => 'example.test', 'entity' => (string) $entity,
        'agent' => (string) $accounts['technician'][0], 'sort' => 'last', 'from' => '2000-01-01', 'until' => '2099-12-31']);
    policyCheck(count($listed['rows']) === 1 && (int) $listed['rows'][0]['id'] === $entry
        && !isset($listed['rows'][0]['tickets_id']), 'agent filters without ticket disclosure');
    policyCheck(array_column(Management::view('block', ['q' => 'Bad+Buy@Example.Test'])['rows'], 'target') === ['bad+buy@example.test'],
        'case insensitive address search');
    Entries::change($entry, 'remove');
    refused(static fn() => Entries::change($entry, 'restore'), 'denied');
    refused(static fn() => Entries::change($entry, 'purge'), 'denied');
    $login(2, 4, 0);
    Entries::change($entry, 'restore');
    Entries::change($entry, 'remove');
    Entries::change($entry, 'purge');
    Modules::save('toggle', ['module' => 'spam', 'enabled' => '0', 'revision' => Modules::revision(), 'complete' => '1']);
    policyCheck(Ledger::intact() && countElementsInTable(Ledger::EVENTS) === 16, 'eight list changes, six pattern changes and two toggles');
    foreach ([1 => true, 16 => false] as $event => $enabled) {
        $row = $DB->request(['FROM' => Ledger::EVENTS, 'WHERE' => ['id' => $event]])->current();
        policyCheck($row['action'] === 'toggle' && (int) $row['users_id'] === 2 && (int) $row['event_time'] > 0
            && json_decode($row['details'], true) === ['from' => !$enabled, 'to' => $enabled], 'switch audited');
    }
    $DB->beginTransaction();
    $DB->update(Ledger::EVENTS, ['tickets_id' => 999], ['id' => 1]);
    policyCheck(!Ledger::intact(), 'mutation detected');
    try {
        Ledger::write(static fn(Ledger $journal) => $journal->append('invalid', 0, 0, 0, []));
        throw new RuntimeException('Unexpected journal extension');
    } catch (RuntimeException $error) {
        policyCheck($error->getMessage() === 'Spam journal damaged', 'damaged journal blocks changes');
    }
    $DB->rollBack();
    $DB->delete(Ledger::EVENTS, ['id' => 16]);
    policyCheck(!Ledger::intact(), 'tail deletion detected');
} finally {
    $DB->rollBack();
}
policyCheck(!Modules::active('spam') && Ledger::intact(), 'rollback clean');
