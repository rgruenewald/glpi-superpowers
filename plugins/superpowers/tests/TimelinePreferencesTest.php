<?php
declare(strict_types=1);

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/fixtures/glpi-unit.php';
require_once __DIR__ . '/fixtures/ticket-content.php';

if (!function_exists('_x')) {
    function _x(string $context, string $message): string
    {
        return $context . ':' . $message;
    }
}

if (!class_exists('CommonITILObject')) {
    class CommonITILObject
    {
        public const TIMELINE_ORDER_NATURAL = 'natural';
        public const TIMELINE_ORDER_REVERSE = 'reverse';
    }
}

class TimelineActionTicket extends Ticket
{
    public static function getSolvedStatusArray(): array { return [5]; }
    public function getTimelineItemtypes(): array {
        return [
            'task' => ['class' => 'TicketTask', 'hide_in_menu' => false],
            'solution' => ['class' => 'ITILSolution', 'hide_in_menu' => false],
            'document' => ['class' => 'Document_Item', 'hide_in_menu' => false],
        ];
    }
    public static bool $authorized = true;
    public static bool $itemUpdate = true;

    public function can(int $id, int $right): bool
    {
        return $id === (int) $this->getField('id') && self::$authorized && ($right === READ || ($right === UPDATE && self::$itemUpdate));
    }

    /** @var array<string, mixed> */
    public array $fields = ['id' => 42];

    public function canViewItem(): bool
    {
        return self::$authorized;
    }

    public function canUpdateItem(): bool
    {
        return self::$authorized;
    }

    public function getField(string $field): int
    {
        return $field === 'entities_id' ? 7 : (int) ($this->fields[$field] ?? 0);
    }
}

if (!class_exists('ITILFollowup')) {
    class ITILFollowup
    {
        /** @var array<string, mixed> */
        public array $fields = [];
        public bool $initialized = false;

        public function getEmpty(): void
        {
            $this->initialized = true;
            $this->fields = ['is_private' => 0];
        }
        public static function getIcon(): string
        {
            return 'ti ti-message-reply';
        }
    }
}

if (!class_exists('PluginSuperpowersReplyPolicy')) {
    class PluginSuperpowersReplyPolicy
    {
        public static function isEmailReplyAvailable(int $entities_id, ?int $profiles_id): bool
        {
            return true;
        }
    }
}

final class TimelinePreferencesDatabase
{
    /** @var array<int, array<string, mixed>> */
    public array $rows = [];

    /** @var list<int> */
    public array $requestedEntityIds = [];

    /** @var list<list<string>|null> */
    public array $projections = [];
    public bool $hasTable = true;
    public bool $hasTimelineColumn = true;

    /** @var array<string, mixed>|null */
    private ?array $currentRow = null;

    public function tableExists(string $table): bool
    {
        return $this->hasTable && $table === 'glpi_plugin_superpowers_configs';
    }

    public function fieldExists(string $table, string $field): bool
    {
        if (!$this->tableExists($table)) {
            throw new LogicException('Cannot inspect fields of a missing table');
        }
        return $this->hasTimelineColumn && $field === 'timeline_newest_first';
    }

    /** @param array{WHERE: array{entities_id: int}, SELECT?: list<string>} $query */
    public function request(array $query): self
    {
        $id = $query['WHERE']['entities_id'];
        $this->requestedEntityIds[] = $id;
        $this->projections[] = $query['SELECT'] ?? null;
        $this->currentRow = $this->rows[$id] ?? null;
        return $this;
    }

    /** @return array<string, mixed>|null */
    public function current(): ?array
    {
        return $this->currentRow;
    }

    /** @param array<string, mixed> $values @param array{entities_id:int} $where */
    public function updateOrInsert(string $table, array $values, array $where): void
    {
        $id = $where['entities_id'];
        $this->rows[$id] = array_merge($this->rows[$id] ?? [], $values);
    }
}

require_once __DIR__ . '/../inc/config.class.php';
require_once __DIR__ . '/../inc/timelineaction.class.php';

#[\PHPUnit\Framework\Attributes\BackupGlobals(true)]
#[\PHPUnit\Framework\Attributes\BackupStaticProperties(true)]
final class TimelinePreferencesTest extends TestCase
{
    private TimelinePreferencesDatabase $database;

    protected function setUp(): void
    {
        $this->database = new TimelinePreferencesDatabase();
        $GLOBALS['DB'] = $this->database;
        $_SERVER['SCRIPT_NAME'] = '/front/ticket.form.php';
        $_GET = ['id' => 42];
        $_SESSION = [];
        Config::$configuration = [];
        Session::$canAccessEntity = true;
        Ticket::$entityId = 7;
        TimelineActionTicket::$authorized = true;
    }

    #[Test]
    public function foreign_entity_never_exposes_reply_action_even_with_global_followup_rights(): void
    {
        Session::$canAccessEntity = false;
        try {
            self::assertFalse(PluginSuperpowersTimelineAction::canUse(new TimelineActionTicket()));
        } finally {
            Session::$canAccessEntity = true;
        }
    }

    #[Test]
    public function native_profile_update_does_not_replace_item_update(): void
    {
        TimelineActionTicket::$itemUpdate = false;
        try {
            $ticket = new TimelineActionTicket();
            self::assertFalse(PluginSuperpowersTimelineAction::canUse($ticket));
            self::assertSame([], PluginSuperpowersTimelineAction::getAnswerActions(['item' => $ticket]));
            $this->expectOutputString('');
            PluginSuperpowersTimelineAction::displayActions(['item' => $ticket]);
            self::assertSame([], $this->database->requestedEntityIds);
        } finally {
            TimelineActionTicket::$itemUpdate = true;
        }
    }

    #[Test]
    public function global_save_leaves_all_template_assignments_untouched(): void
    {
        $this->database->rows = [
            0 => ['notificationtemplates_id' => 12, 'set_waiting' => 1],
            7 => ['notificationtemplates_id' => 20],
        ];
        PluginSuperpowersConfig::saveGlobalPreferences(['show_action_task' => 1]);
        self::assertSame(12, $this->database->rows[0]['notificationtemplates_id']);
        self::assertSame(['notificationtemplates_id' => 20], $this->database->rows[7]);
        self::assertSame(0, $this->database->rows[0]['set_waiting']);
        self::assertTrue(PluginSuperpowersConfig::interfaceSettings()['show_action_task']);
        self::assertFalse(PluginSuperpowersConfig::interfaceSettings()['show_action_reply']);
    }

    #[Test]
    public function front_controller_uses_the_requested_ticket_path_for_timeline_order(): void
    {
        $server = $_SERVER;
        try {
            $_SERVER['SCRIPT_NAME'] = '/index.php';
            $_SERVER['REQUEST_URI'] = '/glpi/front/problem.form.php?id=42&next=/front/ticket.form.php';
            PluginSuperpowersConfig::applyTimelineOrderForCurrentTicket();
            self::assertSame([], $_SESSION);

            $_SERVER['REQUEST_URI'] = '/glpi/front/ticket.form.php?id=42';
            PluginSuperpowersConfig::applyTimelineOrderForCurrentTicket();
            self::assertSame(CommonITILObject::TIMELINE_ORDER_REVERSE, $_SESSION['glpitimeline_order'] ?? null);
        } finally {
            $_SERVER = $server;
        }
    }

    #[Test]
    public function reply_reads_only_the_current_global_waiting_flag(): void
    {
        $ticket = new TimelineActionTicket();
        $this->database->rows[7] = ['set_waiting' => 1];
        $this->database->rows[0] = ['set_waiting' => '0'];
        self::assertFalse(PluginSuperpowersConfig::setWaitingAfterSend($ticket));

        $this->database->rows[0]['set_waiting'] = 1;
        self::assertTrue(PluginSuperpowersConfig::setWaitingAfterSend($ticket));
        self::assertSame([0, 0], $this->database->requestedEntityIds);
        self::assertSame([['set_waiting'], ['set_waiting']], $this->database->projections);
    }

    #[Test]
    public function reply_defaults_to_waiting_without_global_configuration(): void
    {
        $ticket = new TimelineActionTicket();
        $this->database->rows[7] = ['set_waiting' => 0];
        self::assertTrue(PluginSuperpowersConfig::setWaitingAfterSend($ticket));
        $this->database->hasTable = false;
        self::assertTrue(PluginSuperpowersConfig::setWaitingAfterSend($ticket));
        self::assertSame([0], $this->database->requestedEntityIds);
    }

    #[Test]
    public function missing_root_row_uses_defaults_after_one_lookup(): void
    {
        self::assertSame([
            'notificationtemplates_id' => 0,
            'signature_html' => '',
            'set_waiting' => true,
            'timeline_newest_first' => true,
            'hide_native_answer' => false,
        ] + PluginSuperpowersConfig::interfaceSettings(), PluginSuperpowersConfig::forEntity(0));
        self::assertSame([0], $this->database->requestedEntityIds);
    }

    #[Test]
    public function root_settings_are_read_once_per_call_and_reflect_changes(): void
    {
        $this->database->rows[0] = [
            'notificationtemplates_id' => 12,
            'signature_html' => 'Global',
            'set_waiting' => 0,
            'timeline_newest_first' => 0,
            'hide_native_answer' => 1,
        ];
        self::assertSame([
            'notificationtemplates_id' => 12,
            'signature_html' => 'Global',
            'set_waiting' => false,
            'timeline_newest_first' => false,
            'hide_native_answer' => true,
        ] + PluginSuperpowersConfig::interfaceSettings(), PluginSuperpowersConfig::forEntity(0));
        $this->database->rows[0]['notificationtemplates_id'] = 15;
        self::assertSame(15, PluginSuperpowersConfig::forEntity(0)['notificationtemplates_id']);
        self::assertSame([0, 0], $this->database->requestedEntityIds);
    }

    #[Test]
    public function non_root_inherits_signature_but_not_template_without_a_local_row(): void
    {
        $this->database->rows[0] = ['notificationtemplates_id' => 12, 'signature_html' => 'Global', 'set_waiting' => 0];
        $settings = PluginSuperpowersConfig::forEntity(7);
        self::assertSame(0, $settings['notificationtemplates_id']);
        self::assertSame('Global', $settings['signature_html']);
        self::assertFalse($settings['set_waiting']);
        self::assertSame([0, 7], $this->database->requestedEntityIds);

        $this->database->rows[7] = ['notificationtemplates_id' => 20, 'signature_html' => 'Local', 'set_waiting' => 1];
        $settings = PluginSuperpowersConfig::forEntity(7);
        self::assertSame(20, $settings['notificationtemplates_id']);
        self::assertSame('Local', $settings['signature_html']);
        self::assertFalse($settings['set_waiting']);
        self::assertSame([0, 7, 0, 7], $this->database->requestedEntityIds);
    }

    #[Test]
    public function defaults_show_newest_entries(): void
    {
        self::assertSame([
            'notificationtemplates_id' => 0,
            'signature_html' => '',
            'set_waiting' => true,
            'timeline_newest_first' => true,
            'hide_native_answer' => false,
        ] + PluginSuperpowersConfig::interfaceSettings(), PluginSuperpowersConfig::forEntity(7));

        PluginSuperpowersConfig::applyTimelineOrderForCurrentTicket();
        self::assertSame(CommonITILObject::TIMELINE_ORDER_REVERSE, $_SESSION['glpitimeline_order']);
        self::assertSame(CommonITILObject::TIMELINE_ORDER_REVERSE, $GLOBALS['CFG_GLPI']['timeline_order']);
    }

    #[Test]
    public function interface_switches_round_trip_and_disabled_replacements_leave_native_actions(): void
    {
        PluginSuperpowersConfig::saveInterfaceSettings(['show_action_task' => 1]);
        $settings = PluginSuperpowersConfig::forEntity(7);
        self::assertTrue($settings['show_action_task']);
        self::assertFalse($settings['show_action_reply']);
        self::assertFalse($settings['show_solution_templates']);
        $this->database->rows[0] = ['set_waiting'=>1, 'hide_native_answer'=>1];
        self::assertSame([0, 7], $this->database->requestedEntityIds);
        $this->database->requestedEntityIds = [];
        $actions = PluginSuperpowersTimelineAction::getAnswerActions(['item'=>new TimelineActionTicket()]);
        self::assertSame([], $this->database->requestedEntityIds);
        self::assertArrayNotHasKey('answer', $actions);
        self::assertArrayNotHasKey('solution', $actions);
        self::assertArrayNotHasKey('document', $actions);
        self::assertTrue($actions['task']['hide_in_menu']);
        PluginSuperpowersConfig::saveInterfaceSettings(array_fill_keys(array_keys(PluginSuperpowersConfig::interfaceOptions()), 1));
        foreach (PluginSuperpowersConfig::interfaceSettings() as $value) self::assertTrue($value);
    }

    #[Test]
    public function entity_list_filters_before_pagination_and_preserves_assignment_ids(): void
    {
        $entities = [0 => ['completename'=>'Root']];
        for ($i = 1; $i <= 104; $i++) {
            $entities[$i * 3] = ['completename'=>'Root > Köln ' . $i];
        }
        $page = PluginSuperpowersConfig::entityPage($entities, '', 1);
        self::assertSame(0, array_key_first($page['rows']));
        self::assertCount(20, $page['rows']);
        $last = PluginSuperpowersConfig::entityPage($entities, 'KÖLN', 99);
        self::assertSame(104, $last['total']);
        self::assertSame(6, $last['page']);
        self::assertSame([303,306,309,312], array_keys($last['rows']));
        self::assertSame([], PluginSuperpowersConfig::entityPage($entities, 'Berlin', 1)['rows']);
    }

    #[Test]
    public function optional_shortcuts_only_pin_existing_glpi_controls(): void
    {
        $defaults = PluginSuperpowersConfig::interfaceSettings();
        self::assertFalse($defaults['pin_native_solution']);
        self::assertFalse($defaults['pin_native_validation']);
        PluginSuperpowersConfig::saveInterfaceSettings(['pin_native_solution'=>1, 'pin_native_validation'=>1]);
        ob_start();
        PluginSuperpowersTimelineAction::displayActions(['item' => new TimelineActionTicket()]);
        $html = ob_get_clean();
        self::assertStringContainsString('data-pin-native="solution validation"', $html);
        self::assertStringNotContainsString('<button', $html);
        self::assertSame([], $this->database->requestedEntityIds);
    }

    #[Test]
    public function action_group_uses_short_native_primary_buttons(): void
    {
        ob_start();
        PluginSuperpowersTimelineAction::displayActions(['item' => new TimelineActionTicket()]);
        $html = ob_get_clean();
        self::assertStringContainsString('btn btn-primary superpowers-action-reply', $html);
        self::assertStringNotContainsString('btn-outline-primary', $html);
        self::assertStringContainsString('>Answer</button>', $html);
        self::assertStringContainsString('>Task</button>', $html);
        preg_match_all('/superpowers-action-(reply|solution|internal_note|task|document)"/', $html, $matches);
        self::assertSame(['reply', 'internal_note', 'task', 'document'], $matches[1]);
        self::assertSame([], $this->database->requestedEntityIds);
    }

    #[Test]
    public function solved_tickets_share_one_workspace_without_a_solution_shortcut(): void
    {
        $ticket = new TimelineActionTicket();
        $ticket->fields['status'] = 5;
        ob_start();
        PluginSuperpowersTimelineAction::displayActions(['item' => $ticket]);
        $html = ob_get_clean();
        self::assertStringNotContainsString('superpowers-action-solution', $html);
        self::assertSame(2, substr_count($html, 'data-superpowers-compose-target="superpowersEmailReply'));
        self::assertStringContainsString('data-compose-mode="internal_note"', $html);
        self::assertStringContainsString('data-compose-mode="email"', $html);
    }

    #[Test]
    public function global_setting_persists_checked_and_unchecked_without_resetting_other_fields(): void
    {
        $this->database->rows[0] = [
            'notificationtemplates_id' => 0,
            'signature_html' => '<p>Keep</p>',
            'set_waiting' => 1,
            'timeline_newest_first' => 1,
            'hide_native_answer' => 0,
            'subject_prefix' => '[keep]',
        ];

        PluginSuperpowersConfig::saveEntity(0, 0, true, true, true);
        self::assertTrue(PluginSuperpowersConfig::forEntity(7)['hide_native_answer']);
        self::assertSame('<p>Keep</p>', $this->database->rows[0]['signature_html']);
        self::assertSame('[keep]', $this->database->rows[0]['subject_prefix']);

        PluginSuperpowersConfig::saveEntity(0, 0, true, true, false);
        self::assertFalse(PluginSuperpowersConfig::forEntity(7)['hide_native_answer']);
    }

    #[Test]
    public function answer_button_alone_controls_native_replacement(): void
    {
        $ticket = new TimelineActionTicket();
        self::assertTrue(PluginSuperpowersConfig::interfaceSettings()['show_action_reply']);
        foreach ([false, true] as $show) {
            PluginSuperpowersConfig::saveInterfaceSettings(['show_action_reply' => (int) $show]);
            foreach ([0, 1] as $legacy) {
                $this->database->rows[0] = ['set_waiting' => 1, 'hide_native_answer' => $legacy];
                $actions = PluginSuperpowersTimelineAction::getAnswerActions(['item' => $ticket]);
                self::assertSame($show, array_key_exists('answer', $actions));
                if ($show) {
                    self::assertTrue($actions['answer']['hide_in_menu']);
                }
                ob_start();
                PluginSuperpowersTimelineAction::displayActions(['item' => $ticket]);
                self::assertSame((int) $show, substr_count(ob_get_clean(), 'superpowers-action-reply"'));
            }
        }
    }

    #[Test]
    public function answer_hook_preserves_the_native_followup_form_when_replacing_menu_actions(): void
    {
        $ticket = new TimelineActionTicket();
        $defaults = PluginSuperpowersTimelineAction::getAnswerActions(['item' => $ticket]);
        self::assertTrue($defaults['answer']['hide_in_menu']);
        self::assertTrue($defaults['task']['hide_in_menu']);
        self::assertSame([], $this->database->requestedEntityIds);

        $this->database->rows[0] = [
            'set_waiting' => 1,
            'timeline_newest_first' => 1,
            'hide_native_answer' => 1,
        ];
        $enabled = PluginSuperpowersTimelineAction::getAnswerActions(['item' => $ticket]);
        self::assertSame(['superpowers_email_reply', 'answer', 'task', 'document'], array_keys($enabled));
        self::assertSame(ITILFollowup::class, $enabled['answer']['type']);
        self::assertSame(ITILFollowup::class, $enabled['answer']['class']);
        self::assertSame(ITILFollowup::getIcon(), $enabled['answer']['icon']);
        self::assertSame('button:Answer', $enabled['answer']['label']);
        self::assertSame('button:Answer', $enabled['answer']['short_label']);
        self::assertSame('components/itilobject/timeline/form_followup.html.twig', $enabled['answer']['template']);
        self::assertTrue($enabled['answer']['hide_in_menu']);
        self::assertTrue($enabled['answer']['item']->initialized);
        self::assertSame(0, $enabled['answer']['item']->fields['is_private']);
        self::assertSame(Ticket::class, $enabled['answer']['item']->fields['itemtype']);
        self::assertSame(42, $enabled['answer']['item']->fields['items_id']);

        self::assertSame(
            [],
            PluginSuperpowersTimelineAction::getAnswerActions(['item' => new stdClass()]),
            'non_ticket items are unchanged',
        );
        TimelineActionTicket::$authorized = false;
        self::assertSame([], PluginSuperpowersTimelineAction::getAnswerActions(['item' => $ticket]));
    }

    #[Test]
    public function mailer_restores_the_original_session_order_after_multiple_ticket_views(): void
    {
        $_SESSION['glpitimeline_order'] = CommonITILObject::TIMELINE_ORDER_NATURAL;
        PluginSuperpowersConfig::applyTimelineOrderForCurrentTicket();
        PluginSuperpowersConfig::applyTimelineOrderForCurrentTicket();
        PluginSuperpowersConfig::restoreTimelineOrder();
        self::assertSame(['glpitimeline_order' => CommonITILObject::TIMELINE_ORDER_NATURAL], $_SESSION);
        $_SESSION = [];
        PluginSuperpowersConfig::applyTimelineOrderForCurrentTicket();
        PluginSuperpowersConfig::restoreTimelineOrder();
        self::assertSame([], $_SESSION);
    }

    #[Test]
    public function timeline_defaults_to_newest_without_querying_a_missing_table_or_column(): void
    {
        $this->database->hasTimelineColumn = false;
        foreach ([false, true] as $hasTable) {
            $this->database->hasTable = $hasTable;
            $_SESSION = [];
            PluginSuperpowersConfig::applyTimelineOrderForCurrentTicket();
            self::assertSame(CommonITILObject::TIMELINE_ORDER_REVERSE, $_SESSION['glpitimeline_order']);
            self::assertSame([], $this->database->requestedEntityIds);
        }
    }

    #[Test]
    public function timeline_defaults_to_newest_for_missing_or_null_global_value(): void
    {
        $this->database->rows[7] = ['timeline_newest_first' => 0];
        PluginSuperpowersConfig::applyTimelineOrderForCurrentTicket();
        self::assertSame(CommonITILObject::TIMELINE_ORDER_REVERSE, $_SESSION['glpitimeline_order']);

        $this->database->rows[0] = ['set_waiting' => 1, 'timeline_newest_first' => null];
        PluginSuperpowersConfig::applyTimelineOrderForCurrentTicket();
        self::assertSame(CommonITILObject::TIMELINE_ORDER_REVERSE, $_SESSION['glpitimeline_order']);
        self::assertSame([0, 0], $this->database->requestedEntityIds);
    }

    #[Test]
    public function configured_order_controls_glpi_timeline_before_rendering(): void
    {
        $this->database->rows[0] = [
            'signature_html' => '',
            'set_waiting' => 1,
            'timeline_newest_first' => 0,
        ];

        PluginSuperpowersConfig::applyTimelineOrderForCurrentTicket();

        self::assertSame(CommonITILObject::TIMELINE_ORDER_NATURAL, $_SESSION['glpitimeline_order']);
        self::assertSame(CommonITILObject::TIMELINE_ORDER_NATURAL, $GLOBALS['CFG_GLPI']['timeline_order']);

        $this->database->rows[0]['timeline_newest_first'] = 1;
        $this->database->rows[7] = ['timeline_newest_first' => 0];
        PluginSuperpowersConfig::applyTimelineOrderForCurrentTicket();
        self::assertSame(CommonITILObject::TIMELINE_ORDER_REVERSE, $_SESSION['glpitimeline_order']);
        self::assertSame(CommonITILObject::TIMELINE_ORDER_REVERSE, $GLOBALS['CFG_GLPI']['timeline_order']);
        self::assertSame([0, 0], $this->database->requestedEntityIds);
        self::assertSame([['timeline_newest_first'], ['timeline_newest_first']], $this->database->projections);
    }

}
