<?php

declare(strict_types=1);

// Standalone, no GLPI database, account creation or notification delivery.
namespace GlpiPlugin\Superpowers {
    class Language { public static function current() { return 'en'; } }
    class WorkspaceSettings
    {
        public static string $enabled = '1';
        public static function get($key) { return $key === 'forwarded_requester' ? self::$enabled : ''; }
    }
    class Board { public static function canUseDetails() { return true; } }
    class TicketActivity { public static function enabled($key) { return false; } }
}

namespace {
    use GlpiPlugin\Superpowers\ForwardedRequester;
    use GlpiPlugin\Superpowers\TicketDetails;
    use GlpiPlugin\Superpowers\WorkspaceSettings;

    require __DIR__ . '/../src/ForwardedRequester.php';
    require __DIR__ . '/../src/TicketDetails.php';

    const READ = 1;
    const UPDATE = 2;
    class Session
    {
        public static function getLoginUserID() { return 7; }
        public static function haveRight($name, $flag) { return true; }
    }
    class CommonITILActor { public const REQUESTER = 1, ASSIGN = 2, OBSERVER = 3; }
    class RequestType { public static function getDefault($key) { return $key === 'mail' ? 2 : 0; } }
    class User
    {
        public static string $rightname = 'user';
        public static bool $reauth = false;
        public static function isUserReauthenticationNeeded() { return self::$reauth; }
        public static array $ids = [42];
        public static function getUsersIdByEmails($email) { return self::$ids; }
        public static function isValidUserForEntity($id, $entity) { return $entity === 1; }
        public function can($id, $flag) { return true; }
        public function getDefaultEmail() { return 'test@example.org'; }
    }
    class Ticket
    {
        public static string $rightname = 'ticket';
        public static bool $admin = true;
        public static array $requesters = [['itemtype'=>'User', 'items_id'=>9]];
        public array $fields = ['status'=>1, 'priority'=>3, 'requesttypes_id'=>2, 'entities_id'=>1, 'name'=>'WG: Hilfe',
            'content'=>'<b>Von:</b> Test &lt;Test@example.org&gt;<br>Gesendet: Montag<br>An: Support<br>Betreff: Hilfe'];
        public function canAdminActors() { return self::$admin; }
        public function getID() { return 10; }
        public function isSolved($closed) { return false; }
        public function isDeleted() { return false; }
        public function canAssignToMe() { return false; }
        public function can($id, $flag) { return true; }
        public function getFromDB($id) { return true; }
        public function getActorsForType($role) { return $role === 1 ? self::$requesters : []; }
        public function enforceReadonlyFields($input) { return $input; }
        public function update($input) { self::$requesters = $input['_actors']['requester']; return true; }
    }
    $DB = new class {
        public function request($query) { return new ArrayIterator(Ticket::$requesters); }
        public function beginTransaction() {}
        public function doQuery($query) {}
        public function rollBack() {}
        public function commit() {}
    };
    function check(bool $ok, string $test): void
    {
        if (!$ok) {
            throw new RuntimeException($test);
        }
    }
    $mail = "---------- Forwarded message ---------
From: Test <test@example.org>
Date: Tue
Subject: Help
To: Support";
    check(ForwardedRequester::sender($mail, '') === 'test@example.org', 'plain text');
    foreach (["From: test@example.org", substr($mail, 0, -13), $mail . "\n" . $mail,
        str_replace('Test ', 'other@example.org ', $mail), str_replace('test@example.org', 'invalid', $mail),
        substr($mail, strpos($mail, 'From:'))] as $unsafe) {
        check(ForwardedRequester::sender($unsafe, '') === null, 'incomplete or ambiguous header');
    }
    $ticket = new Ticket();
    $context = TicketDetails::context($ticket, '');
    $hint = $context['forwardedRequester'];
    check($hint['email'] === 'test@example.org' && !isset($hint['id']), 'Outlook HTML hint only');
    $confirm = ['_confirmForwardedRequester'=>$hint['confirmation']];
    $reject = static function (array $fields) use ($context): void {
        try {
            TicketDetails::save(10, $context['revision'], $fields);
            throw new RuntimeException('unexpected acceptance');
        } catch (DomainException $e) {
            check($e->getMessage() === 'conflict', 'conflict');
        }
    };
    $reject($confirm + ['name'=>'changed']);
    $reject(['_confirmForwardedRequester'=>'other']);
    WorkspaceSettings::$enabled = '0';
    $reject($confirm);
    WorkspaceSettings::$enabled = '1';
    Ticket::$admin = false;
    $reject($confirm);
    Ticket::$admin = true;
    User::$ids = [42, 43];
    $reject($confirm);
    User::$ids = [43];
    $reject($confirm);
    User::$ids = [42];
    $foreign = clone $ticket;
    $foreign->fields['entities_id'] = 2;
    check(ForwardedRequester::candidate($foreign, 'test')['id'] === 0, 'no cross-entity account linking');
    User::$reauth = true;
    $emailOnly = ForwardedRequester::candidate($ticket, 'test');
    User::$ids = [];
    check($emailOnly['id'] === 0 && $emailOnly === ForwardedRequester::candidate($ticket, 'test'), 'no account disclosure');
    User::$reauth = false;
    User::$ids = [42];
    foreach (['requesttypes_id'=>1, 'content'=>'test@example.org'] as $key => $value) {
        $other = clone $ticket;
        $other->fields[$key] = $value;
        check(!isset(TicketDetails::context($other, '')['forwardedRequester']), $key);
    }
    TicketDetails::save(10, $context['revision'], $confirm);
    check(array_column(Ticket::$requesters, 'items_id') === [9, 42] && Ticket::$requesters[1]['use_notification'] === 1, 'append only');
    $reject($confirm);
    check(!isset(TicketDetails::context($ticket, '')['forwardedRequester']), 'no duplicates');
    User::$ids = [];
    Ticket::$requesters = [['itemtype'=>'User', 'items_id'=>0, 'alternative_email'=>'other@example.org']];
    $external = TicketDetails::context($ticket, '');
    TicketDetails::save(10, $external['revision'], ['_confirmForwardedRequester'=>$external['forwardedRequester']['confirmation']]);
    check(array_column(Ticket::$requesters, 'alternative_email') === ['other@example.org', 'test@example.org'], 'distinct email actors');
    check(!isset(TicketDetails::context($ticket, '')['forwardedRequester']), 'no duplicate email actor');
    echo "forwarded requester OK\n";
}
