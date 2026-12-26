<?php
// Fresh process: exercise setup.php's registered callbacks, with spies at the module boundaries.
namespace GlpiPlugin\Superpowers\Core\Access {
    class ProfileSelection { public static function allows(string $feature): bool { return true; } }
}
namespace GlpiPlugin\Superpowers\Spam {
    class Quarantine {
        public static function claim($item): void {
            if (is_array($item->input)) $GLOBALS['events'][] = 'claim';
        }
        public static function imported($item): void { $GLOBALS['events'][] = 'imported'; }
    }
}
namespace GlpiPlugin\Superpowers {
    class Modules { public static function active(string $module): bool { return true; } }
    class WorkspaceSettings { public static function get(string $key): string { return '1'; } }
    class Board {
        public static function register(): void {}
        public static function canUseDetails(): bool { return false; }
    }
    class NotificationSettings { public static function enabled(string $key): bool { return true; } }
    class Notifications {
        public static function register(): void {
            $GLOBALS['PLUGIN_HOOKS']['item_add']['superpowers'][\Ticket::class] = [self::class, 'added'];
        }
        public static function beforeUpdate($ticket): void { $GLOBALS['events'][] = 'notify-update'; }
        public static function added($item): void { $GLOBALS['events'][] = 'notify-add'; }
    }
    class TicketRules {
        public static function beforeUpdate($ticket): void { $GLOBALS['events'][] = 'rules-update'; }
        public static function beforeFollowup($note): void { $GLOBALS['events'][] = ['rules-add', $note->input['is_private'] ?? null]; }
        public static function prepareFollowup($note): void { $GLOBALS['events'][] = ['rules-prepare', $note->input['is_private'] ?? null]; }
    }
}
namespace {
    define('HOOK_ORDER_PROBE', true);
    require __DIR__ . '/ticket-status-probe.php';
    require __DIR__ . '/../../setup.php';
    require __DIR__ . '/../../src/TimelineAuthors.php';
    class PluginSuperpowersConfig { public static function applyTimelineOrderForCurrentTicket(): void {} }
    class PluginSuperpowersTicketDetails {
        public static function suppressAssignmentNotification($ticket): void { $GLOBALS['events'][] = 'suppress'; }
    }
    class MailCollector {
        public function addItemFromMessage($item): void { $item->add(); }
    }
    trait CollectorAdd {
        public function add(): void { $GLOBALS['PLUGIN_HOOKS']['item_add']['superpowers'][get_parent_class($this)]($this); }
    }
    $DB = new class {
        public function insert(string $table, array $row): void { $GLOBALS['events'][] = 'sender'; }
    };
    $ticket = new class extends Ticket {
        use CollectorAdd;
        public array $input = [];
    };
    $note = new class extends ITILFollowup {
        use CollectorAdd;
        public function getID(): int { return 7; }
        public function getField(string $key): string|int {
            return $key === 'itemtype' ? Ticket::class : 42;
        }
    };
    plugin_superpowers_register_modules([
        'mailer'=>true, 'notifications'=>true, 'rules'=>true, 'spam'=>true,
        'workspace'=>true, 'navigation'=>false, 'knowledge'=>false,
    ], '');
    function expectEvents(array $expected, string $hook): void {
        global $events;
        if ($events !== $expected) throw new RuntimeException($hook . ': ' . json_encode($events));
        $events = [];
    }
    $events = [];
    $PLUGIN_HOOKS['pre_item_update']['superpowers'][Ticket::class]($ticket);
    expectEvents(['rules-update', 'suppress', 'notify-update'], 'ticket update');

    $before = $PLUGIN_HOOKS['pre_item_add']['superpowers'][ITILFollowup::class];
    $prepare = $PLUGIN_HOOKS['post_prepareadd']['superpowers'][ITILFollowup::class];
    $input = ['itemtype'=>Ticket::class, 'items_id'=>42, 'is_private'=>0,
        '_superpowers_internal_note'=>'1', '_superpowers_expected_status'=>1, '_superpowers_set_solved'=>'1'];
    $note->input = $input;
    $before($note);
    expectEvents([['rules-add', 1]], 'validate before rules');
    $validated = $note->input;
    $note->input['is_private'] = 0;
    $prepare($note);
    expectEvents([['rules-prepare', 1], 'claim'], 'revalidate before rules and claim');
    $PLUGIN_HOOKS['item_add']['superpowers'][ITILFollowup::class]($note);
    expectEvents(['imported', ['note-status', Ticket::SOLVED, true], 'notify-add'], 'note status before notifications');

    // The successful solve made the previously validated form stale.
    foreach (['before'=>$before, 'prepare'=>$prepare] as $stage => $callback) {
        $note->input = $stage === 'before' ? $input : $validated;
        $callback($note);
        if ($note->input !== false) throw new RuntimeException('stale note accepted: ' . $stage);
        expectEvents([], 'rules after aborted ' . $stage);
    }
    foreach ([$ticket, $note] as $item) {
        $item->input = ['_mailgate'=>1, '_head'=>['from'=>'sender@example.invalid']];
        (new MailCollector())->addItemFromMessage($item);
        expectEvents(['sender', 'imported', 'notify-add'], 'mailgate ' . get_parent_class($item));
    }
}
