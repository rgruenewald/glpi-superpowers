<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\Core\Settings\SettingsSnapshot;
use GlpiPlugin\Superpowers\StandardFilters;
use GlpiPlugin\Superpowers\TicketActivity;
use GlpiPlugin\Superpowers\TicketDetails;
use GlpiPlugin\Superpowers\TimelineAuthors;
use GlpiPlugin\Superpowers\TicketGroups;

// Run through stdin on an isolated E2E stack with both workspace views enabled.
if (PHP_SAPI !== 'cli' || getenv('SUPERPOWERS_E2E') !== '1' || getenv('GLPI_SMTP_HOST') !== 'mailpit') {
    exit(1);
}
require '/var/www/html/vendor/autoload.php';
(new Glpi\Kernel\Kernel())->boot();
global $DB;
// Preserve GLPI's root ID 0 even if a real child with ID 1 already exists.
$DB->doQuery("SET SESSION sql_mode=CONCAT_WS(',', NULLIF(@@sql_mode,''), 'NO_AUTO_VALUE_ON_ZERO')");
$DB->doQuery('CREATE TEMPORARY TABLE sp_entities LIKE glpi_entities');
$DB->doQuery('INSERT INTO sp_entities SELECT * FROM glpi_entities WHERE id<>99999');
$DB->doQuery("INSERT INTO sp_entities (id, name, entities_id) VALUES (99999,'Elsewhere',0)");
$DB->doQuery('ALTER TABLE sp_entities RENAME TO glpi_entities');
$auth = new Auth();
$auth->auth_succeded = $auth->user->getFromDB(2);
Session::init($auth, true);
Session::changeActiveEntities(0,false);
function checkActivity(bool $ok, string $test): void
{
    if (!$ok) {
        throw new RuntimeException($test);
    }
}
checkActivity(TicketActivity::enabled('overview') && DBConnection::getReadConnection() === $DB, 'workspace required');
GlpiPlugin\Superpowers\Modules::register(static function (): void {
    $settings = SettingsSnapshot::values();
    SettingsSnapshot::load(['workspace' => json_encode(['details'=>'0'] + $settings, JSON_THROW_ON_ERROR)]);
    $available = TicketActivity::filters();
    checkActivity(!isset($available['unread']) && !isset($available['customer']) && isset($available['reply']), 'overview-only profile');
    SettingsSnapshot::load(['workspace' => json_encode($settings, JSON_THROW_ON_ERROR)]);
    checkActivity(count(TicketActivity::filters()) === 8, 'all ticket filters');
});
foreach (['glpi_tickets', 'glpi_tickets_users', 'glpi_itilfollowups', 'glpi_tickettasks', 'glpi_plugin_superpowers_readmarks', 'glpi_plugin_superpowers_senders', 'glpi_plugin_superpowers_logs', 'glpi_plugin_superpowers_notification_preferences'] as $table) {
    $DB->doQuery("CREATE TEMPORARY TABLE sp_fixture LIKE $table");
    $DB->doQuery("ALTER TABLE sp_fixture RENAME TO $table");
}
$DB->doQuery("INSERT INTO glpi_tickets (id,name,status,date_mod,entities_id,users_id_recipient,time_to_resolve)
    SELECT seq, CONCAT('Test ',seq), IF(seq=5,4,2), CURRENT_TIMESTAMP, IF(seq=7,99999,0), 2,
    IF(seq=6,CURRENT_TIMESTAMP,NULL) FROM seq_1_to_250");
$DB->doQuery('INSERT INTO glpi_tickets_users (tickets_id,users_id,type) SELECT seq,3,1 FROM seq_1_to_250');
$DB->doQuery('INSERT INTO glpi_tickets_users (tickets_id,users_id,type) SELECT seq,2,2 FROM seq_1_to_250');
$DB->doQuery("INSERT INTO glpi_itilfollowups (id,itemtype,items_id,users_id,is_private) VALUES
    (1,'Ticket',1,3,0),(2,'Ticket',2,3,1),(3,'Ticket',3,0,0),(4,'Ticket',4,2,0),
    (5,'Ticket',5,2,0),(6,'Ticket',7,3,0),(7,'Ticket',1,2,1)");
$DB->doQuery('UPDATE glpi_tickets SET users_id_recipient=3 WHERE id=8');
$_SESSION['glpilist_limit'] = 10;
$count = static function (string $key, int $expected): void {
    $start = hrtime(true);
    $query = ['criteria' => StandardFilters::criteria($key, 0), 'is_deleted'=>0, 'sort'=>[2], 'order'=>['DESC']];
    $actual = TicketGroups::countPreset($query);
    printf("%s=%d, %.1f ms\n", $key, $actual, (hrtime(true)-$start)/1e6);
    checkActivity($actual === $expected, "$key expected $expected");
};
$count('unread',2);
$count('reply',2);
$rights = $_SESSION['glpiactiveprofile']['followup'];
$_SESSION['glpiactiveprofile']['followup'] = 0;
checkActivity(!TicketActivity::options(), 'no read status without public followup access');
$_SESSION['glpiactiveprofile']['followup'] = $rights;
foreach (['unread','reply'] as $key) {
    $search = Search::prepareDatasForSearch(Ticket::class, [
        'criteria'=>StandardFilters::criteria($key,0), 'sort'=>[2], 'order'=>['DESC'], 'is_deleted'=>0,
    ]);
    Search::constructSQL($search);
    Search::constructData($search);
    $ids = array_map(static fn($r) => (int) $r['raw']['id'], array_values($search['data']['rows']));
    checkActivity($ids === [8,1], 'matches only on later pages: ' . json_encode($ids));
}
$count('customer',1);
// Ticket 1 has a customer followup but no public team reply; 8 is the initial request.
$count('unanswered',2);
$DB->doQuery("INSERT INTO glpi_itilfollowups (id,itemtype,items_id,users_id,is_private) VALUES
    (11,'Ticket',1,0,0),(12,'Ticket',8,0,0),(13,'Ticket',5,0,0)");
$count('reply',2);
$count('customer',1);
$count('unanswered',2);
$DB->doQuery("INSERT INTO glpi_itilfollowups (id,itemtype,items_id,users_id,is_private) VALUES
    (14,'Ticket',8,2,0),(15,'Ticket',8,3,0)");
$count('reply',2);
$count('unanswered',1);
// A team answer changes who needs to reply, not what another agent has read.
$DB->doQuery("INSERT INTO glpi_itilfollowups (id,itemtype,items_id,users_id,is_private) VALUES (16,'Ticket',1,2,0)");
$count('reply',1);
$count('customer',2);
$DB->doQuery('DELETE FROM glpi_itilfollowups WHERE id>=11');
$count('awaiting',1);
$count('due',1);
$DB->doQuery("INSERT INTO glpi_tickettasks (tickets_id,users_id_tech,state,begin,date_mod)
    VALUES (1,2,1,CURRENT_DATE,CURRENT_DATE - INTERVAL 2 DAY),(2,2,2,CURRENT_DATE,NULL),(3,3,1,CURRENT_DATE,NULL)");
$DB->doQuery('UPDATE glpi_itilfollowups SET date_creation=CURRENT_TIMESTAMP WHERE id=1');
$count('scheduled',1);
$DB->doQuery('UPDATE glpi_tickettasks SET begin=CURRENT_TIMESTAMP - INTERVAL 1 HOUR WHERE tickets_id=1');
$count('pastdue',1);
$ticket = new Ticket();
checkActivity($ticket->can(1,READ), 'test ticket access');
checkActivity(TicketActivity::state($ticket) === ['event'=>1,'unread'=>true,'answered'=>true,'cursor'=>null], 'private events excluded');
$checkAnswered = static function (bool $expected, string $test) use ($ticket): void {
    $answered = TicketActivity::answered((int) $ticket->getID());
    checkActivity($answered === $expected && $answered === TicketActivity::state($ticket)['answered'], $test);
};
$checkAnswered(true, 'public customer reply after task update');
$_SESSION['glpiID'] = 4;
$checkAnswered(false, 'task belongs to another user');
$_SESSION['glpiID'] = 2;
$DB->doQuery('UPDATE glpi_itilfollowups SET is_private=1 WHERE id=1');
$checkAnswered(false, 'private customer reply');
$DB->doQuery('UPDATE glpi_itilfollowups SET is_private=0 WHERE id=1');
$DB->doQuery('UPDATE glpi_tickets SET status=6 WHERE id=1');
$checkAnswered(false, 'closed ticket');
$DB->doQuery('UPDATE glpi_tickets SET status=2 WHERE id=1');
$DB->doQuery('UPDATE glpi_tickettasks SET state=2 WHERE tickets_id=1');
$count('scheduled',0);
checkActivity(!TicketActivity::state($ticket)['answered'], 'no reminder after completion');
$checkAnswered(false, 'completed task');
checkActivity(!TicketActivity::mark($ticket,1,true,null)['unread'], 'first automatic read');
checkActivity(TicketActivity::mark($ticket,1,false,1)['unread'], 'manual unread before delayed second tab');
checkActivity(TicketActivity::mark($ticket,1,true,null)['unread'], 'delayed tab must not overwrite manual unread');
$manual = TicketActivity::state($ticket)['cursor'];
checkActivity(!TicketActivity::mark($ticket,1,true,$manual)['unread'], 'fresh navigation can acknowledge manual unread');
$again = TicketActivity::mark($ticket,1,false,1);
$late = TicketActivity::mark($ticket,1,true,$manual);
checkActivity($late['unread'] && $late['cursor'] === $again['cursor'] && $late['changed'], 'delayed manual read cannot undo a second manual action');
checkActivity(!TicketActivity::mark($ticket,1,true,$again['cursor'])['unread'], 'latest cursor acknowledged');
$count('unread',1);
$count('customer',0);
$_SESSION['glpiID'] = 4;
checkActivity(TicketActivity::state($ticket)['unread'], 'second agent has independent cursor');
$_SESSION['glpiID'] = 2;
Session::changeActiveEntities(99999,false);
$count('reply',1);
Session::changeActiveEntities(0,false);
$DB->doQuery("INSERT INTO glpi_itilfollowups (id,itemtype,items_id,users_id,is_private) VALUES (9,'Ticket',1,3,0)");
checkActivity(!empty(TicketActivity::mark($ticket,1,false,1)['changed']), 'stale toggle must not acknowledge unseen events');
checkActivity(!empty(TicketActivity::mark($ticket,1,true,1)['changed']), 'stale read');
$count('unread',2);
checkActivity(!TicketActivity::mark($ticket,9,true,1)['unread'], 'automatic read advances existing cursor');
checkActivity(TicketActivity::mark($ticket,9,false,9)['unread'], 'manual unread');
checkActivity(TicketActivity::mark($ticket,9,true,1)['unread'], 'delayed tab with old cursor');
Plugin::doHook('item_purge', $ticket);
checkActivity(!$DB->request(['FROM'=>'glpi_plugin_superpowers_readmarks'])->count(), 'ticket cleanup hook');
TicketActivity::mark($ticket,9,true,null);
Plugin::doHook('item_purge', $auth->user);
$DB->doQuery('DELETE FROM glpi_tickets_users WHERE tickets_id=10 AND type=2');
checkActivity($ticket->can(10, READ), 'free ticket');
$context = TicketDetails::context($ticket, '');
checkActivity($context['claim'], 'available for assignment');
$DB->doQuery('INSERT INTO glpi_tickets_users (tickets_id,users_id,type) VALUES (10,3,2)');
try {
    TicketDetails::save(10, $context['revision'], ['_claim'=>true]);
    throw new RuntimeException('missed conflict');
} catch (DomainException $e) {
    checkActivity($e->getMessage()==='conflict','competing claim');
}
$DB->doQuery('DELETE FROM glpi_tickets_users WHERE tickets_id=10 AND type=2');
TicketDetails::save(10, $context['revision'], ['_claim'=>true]);
checkActivity($ticket->getFromDB(10) && $ticket->isUser(2,2), 'native assignment');
$DB->doQuery('DELETE FROM glpi_tickets_users WHERE tickets_id=10 AND type=2');
$DB->doQuery('INSERT INTO glpi_tickets_users (tickets_id,users_id,type) VALUES (10,3,2)');
$beforeQuick = SettingsSnapshot::values();
// Ticket hooks reload the persisted configuration between preview and confirmation.
SettingsSnapshot::save(json_encode(['quick_row' => '1'] + $beforeQuick, JSON_THROW_ON_ERROR));
$preview = TicketDetails::quick(10, 'claim', '', '');
TicketDetails::quick(10, 'claim', $preview['revision'], '');
checkActivity($ticket->getFromDB(10) && $ticket->isUser(2,2) && $ticket->isUser(2,3), 'quick claim keeps previous assignee');
checkActivity(isset(TicketDetails::quick(10, 'claim', '', '')['unavailable']), 'no duplicate claim');
SettingsSnapshot::save(json_encode($beforeQuick, JSON_THROW_ON_ERROR));
checkActivity(!$DB->request(['FROM'=>'glpi_plugin_superpowers_readmarks'])->count(), 'user cleanup');

$DB->doQuery("UPDATE glpi_tickets SET date='2025-01-03 14:25:39' WHERE id=10");
checkActivity($ticket->getFromDB(10), 'dated ticket');
$context = TicketDetails::context($ticket, '');
$result = TicketDetails::save(10, $context['revision'], ['date'=>'2025-01-03 14:25:00', 'name'=>'Updated title']);
checkActivity($ticket->getFromDB(10) && $ticket->fields['date'] === '2025-01-03 14:25:39'
    && $ticket->fields['name'] === 'Updated title', 'GLPI keeps seconds without losing concurrent field edits');
TicketDetails::save(10, $result['revision'], ['date'=>'2025-01-03 14:26:00']);
checkActivity($ticket->getFromDB(10) && $ticket->fields['date'] === '2025-01-03 14:26:00', 'changed opening minute saved');

// Older anonymous requests have a current requester, but no per-entry From.
$DB->doQuery('UPDATE glpi_tickets SET users_id_recipient=0 WHERE id=3');
$DB->doQuery("UPDATE glpi_tickets_users SET users_id=0,alternative_email='requester@example.org' WHERE tickets_id=3 AND type=1");
$old = new Ticket();
$anonymous = new ITILFollowup();
checkActivity($old->can(3, READ) && $anonymous->getFromDB(3), 'legacy ticket and reply');
checkActivity(TimelineAuthors::request($old)['source'] === __('Requester', 'superpowers')
    && TimelineAuthors::request($old)['value'] === 'requester@example.org', 'label only the requester');
ob_start();
TimelineAuthors::entry(['item'=>$anonymous, 'options'=>['parent'=>$old]]);
$label = ob_get_clean();
checkActivity(str_contains($label, __('Unknown', 'superpowers')) && !str_contains($label, '@'), 'legacy reply unknown');
$DB->doQuery("INSERT INTO glpi_tickets_users (tickets_id,users_id,type,alternative_email) VALUES (3,0,1,'extra@example.org')");
checkActivity($old->getFromDB(3) && TimelineAuthors::request($old)['value'] === null, 'ambiguous requesters');

// Exercise the real collector -> CommonDBTM::add -> plugin hook, without a mailbox.
$import = new ReflectionMethod(MailCollector::class, 'addItemFromMessage');
$collector = new MailCollector();
$input = ['_mailgate'=>1, '_head'=>['from'=>'first@example.org', 'reply-to'=>'other@example.org'],
    'content'=>'Synthetic request', '_disablenotif'=>1, 'users_id'=>0];
$received = new Ticket();
checkActivity($import->invoke($collector, $received, $input + ['name'=>'Synthetic', 'entities_id'=>0]), 'import ticket');
checkActivity(TimelineAuthors::request($received)['value'] === 'first@example.org'
    && TimelineAuthors::request($received)['direction'] === 'in', 'capture From, not Reply-To');
$input['itemtype'] = Ticket::class;
$input['items_id'] = $received->getID();
$input['_head']['from'] = 'second@example.org';
$reply = new ITILFollowup();
checkActivity($import->invoke($collector, $reply, $input), 'import reply');
$manual = new ITILFollowup();
checkActivity((bool) $manual->add($input), 'native followup');
$rows = static fn() => $DB->request(['FROM'=>'glpi_plugin_superpowers_senders'])->count();
checkActivity($rows() === 2, 'never accept collector fields from a native form');
$render = static function (ITILFollowup $item) use ($received): string {
    ob_start();
    TimelineAuthors::entry(['item'=>$item, 'options'=>['parent'=>$received]]);
    return ob_get_clean();
};
checkActivity(str_contains($render($reply), 'second@example.org'), 'reply uses its own sender');
checkActivity(!str_contains($render($manual), '@'), 'never borrow requester address');
checkActivity(str_contains($render($reply), 'data-direction="in"'), 'collector direction');
$manual->fields['requesttypes_id'] = RequestType::getDefault('mailfollowup');
checkActivity(str_contains($render($manual), 'data-direction="in"'), 'legacy email source');
$reply->fields['is_private'] = 1;
$_SESSION['glpiactiveprofile']['followup'] = ITILFollowup::SEEPUBLIC;
checkActivity($render($reply) === '', 'private sender stays private');
$_SESSION['glpiactiveprofile']['followup'] = $rights;
Plugin::doHook('item_purge', $reply);
checkActivity($rows() === 1, 'followup purge');
Plugin::doHook('item_purge', $received);
checkActivity($rows() === 0, 'ticket purge');
