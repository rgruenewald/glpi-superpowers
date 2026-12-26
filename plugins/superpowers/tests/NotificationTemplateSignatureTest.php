<?php
declare(strict_types=1);

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\Attributes\TestWith;
use PHPUnit\Framework\TestCase;

if (!function_exists('__')) {
    function __(string $message, string $domain = ''): string
    {
        return $message;
    }
}
if (!function_exists('getAncestorsOf')) {
    /** @return array<int, int> */
    function getAncestorsOf(string $table, int $id): array
    {
        ++SignatureTestState::$ancestorCalls;
        return SignatureTestState::$ancestors;
    }
}
final class SignatureTestState
{
    /** @var array<int, int> */
    public static array $ancestors = [];
    public static int $ancestorCalls = 0;
    public static int $templateLoads = 0;
    /** @var array<string, int> */
    public static array $loads = [];
}
if (!class_exists('Entity')) {
    class Entity
    {
        public static function getTable(): string
        {
            return 'glpi_entities';
        }

        public function getFromDB(int $id): bool
        {
            ++SignatureTestState::$loads['entity'];
            return $id >= 0;
        }

        public function getField(string $field): string
        {
            return $field === 'name' ? 'R&D' : '';
        }
    }
}
if (!class_exists('Ticket')) {
    class Ticket extends CommonGLPI
    {
        public static bool $loadable = true;
        public static int $entityId = 0;

        /** @param array<string, mixed> $fields */
        public function __construct(private array $fields = [])
        {
        }

        public function getFromDB(int $id): bool
        {
            return self::$loadable && $id > 0;
        }

        public function getField(string $field): mixed
        {
            if ($field === 'entities_id' && !array_key_exists($field, $this->fields)) {
                return self::$entityId;
            }
            return $this->fields[$field] ?? null;
        }
    }
}
if (!class_exists('User')) {
    class User
    {
        public static function getUsersIdByEmails(string $email, array $conditions): array
        {
            return $email === 'known@example.test' ? [12] : [];
        }

        public function getFromDB(int $id): bool
        {
            ++SignatureTestState::$loads['user'];
            return true;
        }

        public function getField(string $field): string
        {
            return $field === 'firstname' ? 'A <B>' : '';
        }
    }
}
if (!class_exists('Session')) {
    class Session
    {
        public static bool $canReadCosts = false;
        public static bool $canAccessEntity = true;

        public static function getCurrentInterface(): string
        {
            return 'central';
        }

        public static function haveAccessToEntity(int $entity): bool
        {
            return self::$canAccessEntity;
        }

        public static function haveRight(string $right, int $access): bool
        {
            if ($right === 'ticket' && $access === UPDATE) {
                return true;
            }
            return $right === 'ticketcost'
                && $access === (defined('READ') ? READ : 1)
                && self::$canReadCosts;
        }

        public static function getLoginUserID(): int
        {
            return 1;
        }
    }
}
if (!class_exists('UserEmail')) {
    class UserEmail
    {
        public static function getDefaultForUser(int $id): string
        {
            ++SignatureTestState::$loads['email'];
            return 'agent@example.test';
        }
    }
}
if (!class_exists('PluginSuperpowersTimeline')) {
    class PluginSuperpowersTimeline
    {
        public static function canAddFollowup(Ticket $ticket): bool
        {
            return Session::haveAccessToEntity((int) $ticket->getField('entities_id')) && $ticket->canViewItem();
        }
        public static function sanitizeHtml(string $html): string
        {
            return preg_replace('/<script\b[^>]*>.*?<\/script>/is', '', $html) ?? $html;
        }
    }
}
if (!class_exists('NotificationTarget')) {
    class NotificationTarget
    {
        public const GLPI_USER = 1;

        public static object|false $instance = false;

        public static function getInstance(object $item, string $event = '', array $options = []): object|false
        {
            return self::$instance;
        }
    }
}
if (!class_exists('Notification_NotificationTemplate')) {
    class Notification_NotificationTemplate
    {
        public const MODE_MAIL = 'mail';
    }
}
if (!class_exists('NotificationTargetTicket')) {
    class NotificationTargetTicket
    {
        /** @var array<string, mixed> */
        public array $data = [];
        public bool $responseAllowed = true;
        public ?string $mode = null;
        public function setMode(string $mode): void
        {
            $this->mode = $mode;
        }

        public function setAllowResponse(bool $allowed): void
        {
            $this->responseAllowed = $allowed;
        }
    }
}
if (!class_exists('NotificationTemplate')) {
    class NotificationTemplate
    {
        /** @var array<int, array<string, mixed>> */
        public static array $templates = [];
        /** @var array<string, array<string, string>> */
        public array $templates_by_languages = [];
        public string $signature = 'not-cleared';
        /** @var array<string, mixed> */
        public array $fields = [];

        public function getFromDB(int $id): bool
        {
            ++SignatureTestState::$templateLoads;
            if (!isset(self::$templates[$id])) {
                return false;
            }
            $this->fields = self::$templates[$id];
            return true;
        }

        public function getField(string $field): mixed
        {
            return $this->fields[$field] ?? null;
        }

        public function setSignature(string $signature): void
        {
            $this->signature = $signature;
        }

        public function resetComputedTemplates(): void
        {
            $this->templates_by_languages = [];
        }

        /** @param array<string, mixed> $userInfos */
        public function getTemplateByLanguage(object $target, array $userInfos, string $event, array $options): string|false
        {
            SignatureRenderProbe::$renderCount++;
            SignatureRenderProbe::$language = (string) ($userInfos['language'] ?? '');
            SignatureRenderProbe::$event = $event;
            SignatureRenderProbe::$options = $options;
            SignatureRenderProbe::$target = $target;
            SignatureRenderProbe::$signature = $this->signature;
            if (!isset($this->fields['rendered_html'])) {
                return false;
            }
            $this->templates_by_languages['rendered'] = [
                'subject' => (string) ($this->fields['rendered_subject'] ?? ''),
                'content_html' => (string) $this->fields['rendered_html'],
                'content_text' => 'Ignored text',
            ];
            return 'rendered';
        }
    }
}
final class SignatureRenderProbe
{
    public static int $renderCount = 0;
    public static string $language = '';
    public static string $event = '';
    /** @var array<string, mixed> */
    public static array $options = [];
    public static ?object $target = null;
    public static string $signature = '';
}
final class LegacySignatureProbe
{
    public static string $template = '';
}
final class NotificationTemplateSignatureDatabase
{
    /** @var array<int, array<string, mixed>> */
    public array $rows = [];
    public bool $exists = true;
    /** @var list<array<string, mixed>> */
    public array $queries = [];

    public function tableExists(string $table): bool
    {
        return $this->exists && $table === 'glpi_plugin_superpowers_configs';
    }

    /** @param array<string, mixed> $query */
    public function request(array $query): ArrayIterator
    {
        $this->queries[] = $query;
        $rows = [];
        foreach ((array) $query['WHERE']['entities_id'] as $id) {
            if (isset($this->rows[$id])) {
                $row = ['entities_id' => $id] + $this->rows[$id];
                $rows[] = isset($query['SELECT'])
                    ? array_intersect_key($row, array_flip($query['SELECT']))
                    : $row;
            }
        }
        return new ArrayIterator($rows);
    }

    /** @param array<string, mixed> $values @param array{entities_id:int} $where */
    public function updateOrInsert(string $table, array $values, array $where): bool
    {
        $this->rows[$where['entities_id']] = array_merge($this->rows[$where['entities_id']] ?? [], $values);
        return true;
    }
}

require_once __DIR__ . '/../inc/config.class.php';

final class NotificationTemplateSignatureTest extends TestCase
{
    private NotificationTemplateSignatureDatabase $database;

    protected function setUp(): void
    {
        $this->database = new NotificationTemplateSignatureDatabase();
        $GLOBALS['DB'] = $this->database;
        SignatureTestState::$ancestors = [];
        SignatureTestState::$ancestorCalls = SignatureTestState::$templateLoads = 0;
        SignatureTestState::$loads = ['user' => 0, 'entity' => 0, 'email' => 0];
        NotificationTemplate::$templates = [];
        NotificationTarget::$instance = new NotificationTargetTicket();
        $_SESSION['glpilanguage'] = 'de_DE';
        SignatureRenderProbe::$renderCount = 0;
        SignatureRenderProbe::$language = '';
        SignatureRenderProbe::$event = '';
        SignatureRenderProbe::$options = [];
        SignatureRenderProbe::$target = null;
        SignatureRenderProbe::$signature = '';
        LegacySignatureProbe::$template = '';
    }

    #[Test]
    #[TestWith([[0, 9, 4]])]
    #[TestWith([[4, 9, 0]])]
    public function page_reuses_parent_assignments_for_twenty_siblings(array $ancestors): void
    {
        SignatureTestState::$ancestors = $ancestors;
        $ids = range(11, 30);
        $this->database->rows = [
            0 => ['notificationtemplates_id' => 10],
            9 => ['notificationtemplates_id' => 20],
            4 => ['notificationtemplates_id' => 30],
        ];
        NotificationTemplate::$templates = [
            10 => ['itemtype' => Ticket::class],
            20 => ['itemtype' => Ticket::class],
            30 => ['itemtype' => 'ticket'],
        ];
        $expected = [];
        foreach ($ids as $id) {
            $expected[$id] = PluginSuperpowersConfig::notificationTemplateAssignmentForEntity($id);
        }
        self::assertCount(60, $this->database->queries);
        self::assertSame(40, SignatureTestState::$templateLoads);
        self::assertSame(20, SignatureTestState::$ancestorCalls);

        $this->database->queries = [];
        SignatureTestState::$ancestorCalls = SignatureTestState::$templateLoads = 0;
        $page = PluginSuperpowersConfig::templateAssignmentPage($ids, NotificationTemplate::$templates);
        foreach ($ids as $id) {
            self::assertSame($expected[$id], PluginSuperpowersConfig::notificationTemplateAssignmentForEntity($id, $page));
        }
        self::assertCount(1, $this->database->queries);
        $query = $this->database->queries[0];
        self::assertSame('glpi_plugin_superpowers_configs', $query['FROM']);
        self::assertSame(['entities_id', 'notificationtemplates_id'], $query['SELECT']);
        self::assertEqualsCanonicalizing([...$ids, 0, 9, 4], $query['WHERE']['entities_id']);
        self::assertSame(0, SignatureTestState::$templateLoads);
        self::assertSame(20, SignatureTestState::$ancestorCalls);
    }

    #[Test]
    public function page_preserves_invalid_direct_values_and_handles_root_and_missing_table(): void
    {
        $this->database->rows = [
            0 => ['notificationtemplates_id' => 10],
            7 => ['notificationtemplates_id' => 99],
            8 => ['notificationtemplates_id' => 20],
        ];
        NotificationTemplate::$templates = [10 => ['itemtype' => Ticket::class], 20 => ['itemtype' => Ticket::class]];
        PluginSuperpowersConfig::templateAssignmentPage([], NotificationTemplate::$templates);
        self::assertSame([], $this->database->queries);
        foreach ([true, false] as $exists) {
            $this->database->exists = $exists;
            $this->database->queries = [];
            $ids = [0, 7, 8];
            $page = PluginSuperpowersConfig::templateAssignmentPage($ids, NotificationTemplate::$templates);
            foreach ($ids as $id) {
                self::assertSame(
                    PluginSuperpowersConfig::notificationTemplateAssignmentForEntity($id),
                    PluginSuperpowersConfig::notificationTemplateAssignmentForEntity($id, $page),
                );
            }
            if (!$exists) {
                self::assertSame([], $this->database->queries);
            }
        }
    }

    #[Test]
    public function nearest_valid_ticket_template_is_inherited_from_entity_ancestors(): void
    {
        SignatureTestState::$ancestors = [4 => 4, 0 => 0];
        $this->database->rows = [
            0 => ['notificationtemplates_id' => 10],
            4 => ['notificationtemplates_id' => 20],
            7 => ['notificationtemplates_id' => 0],
        ];
        NotificationTemplate::$templates = [
            10 => ['id' => 10, 'itemtype' => Ticket::class],
            20 => ['id' => 20, 'itemtype' => Ticket::class],
        ];

        self::assertSame(20, PluginSuperpowersConfig::notificationTemplateForEntity(7));
    }

    #[Test]
    public function cached_entity_path_prefers_nearest_template_over_root_and_grandparent(): void
    {
        SignatureTestState::$ancestors = [0 => 0, 9 => 9, 4 => 4];
        foreach ([0 => 10, 9 => 30, 4 => 20] as $entity => $template) {
            $this->database->rows[$entity] = ['notificationtemplates_id' => $template];
            NotificationTemplate::$templates[$template] = ['id' => $template, 'itemtype' => Ticket::class];
        }
        self::assertSame(
            ['direct' => 0, 'effective' => 20, 'source_entities_id' => 4],
            PluginSuperpowersConfig::notificationTemplateAssignmentForEntity(7),
        );
    }

    #[Test]
    public function cached_entity_path_prefers_nearest_legacy_signature(): void
    {
        SignatureTestState::$ancestors = [0 => 0, 9 => 9, 4 => 4];
        $this->database->rows = [
            0 => ['signature_html' => 'Root'],
            9 => ['signature_html' => 'Grandparent'],
            4 => ['signature_html' => 'Parent'],
        ];
        self::assertSame(
            'Parent',
            PluginSuperpowersConfig::signatureForTicket(new Ticket(['id' => 42, 'entities_id' => 7])),
        );
    }

    #[Test]
    public function assignment_reports_direct_effective_and_source_entity(): void
    {
        SignatureTestState::$ancestors = [4 => 4, 0 => 0];
        $this->database->rows = [
            0 => ['notificationtemplates_id' => 10],
            4 => ['notificationtemplates_id' => 20],
            7 => ['notificationtemplates_id' => 0],
        ];
        NotificationTemplate::$templates = [
            10 => ['id' => 10, 'itemtype' => Ticket::class],
            20 => ['id' => 20, 'itemtype' => Ticket::class],
        ];

        self::assertSame(
            ['direct' => 0, 'effective' => 20, 'source_entities_id' => 4],
            PluginSuperpowersConfig::notificationTemplateAssignmentForEntity(7),
        );
    }
    #[Test]
    public function invalid_local_template_is_skipped_for_valid_ancestor(): void
    {
        SignatureTestState::$ancestors = [4 => 4, 0 => 0];
        $this->database->rows = [
            0 => ['notificationtemplates_id' => 10],
            4 => ['notificationtemplates_id' => 20],
            7 => ['notificationtemplates_id' => 30],
        ];
        NotificationTemplate::$templates = [
            10 => ['id' => 10, 'itemtype' => Ticket::class],
            20 => ['id' => 20, 'itemtype' => Ticket::class],
            30 => ['id' => 30, 'itemtype' => 'Problem'],
        ];

        self::assertSame(
            ['direct' => 30, 'effective' => 20, 'source_entities_id' => 4],
            PluginSuperpowersConfig::notificationTemplateAssignmentForEntity(7),
        );
    }

    #[Test]
    #[TestWith([[0, 9, 4]])]
    #[TestWith([[4, 9, 0]])]
    public function valid_parent_template_precedes_local_signature_without_reading_it(array $ancestors): void
    {
        SignatureTestState::$ancestors = $ancestors;
        $this->database->rows = [
            7 => ['notificationtemplates_id' => 30, 'signature_html' => 'Local'],
            4 => ['notificationtemplates_id' => 20],
        ];
        NotificationTemplate::$templates = [
            30 => ['id' => 30, 'itemtype' => 'Problem'],
            20 => ['id' => 20, 'itemtype' => Ticket::class, 'rendered_html' => '<body><p>Parent</p></body>'],
        ];

        $content = PluginSuperpowersConfig::contentForTicket(new Ticket(['id' => 42, 'entities_id' => 7]));

        self::assertTrue($content['native_template_selected']);
        self::assertSame('<p>Parent</p>', $content['signature']);
        $this->assertLookupQueries([7, 4], []);
    }

    #[Test]
    #[TestWith([[0, 9, 4]])]
    #[TestWith([[4, 9, 0]])]
    public function legacy_lookup_restarts_locally_after_all_templates_fail(array $ancestors): void
    {
        SignatureTestState::$ancestors = $ancestors;
        $this->database->rows = [
            7 => ['notificationtemplates_id' => 30, 'signature_html' => " \t"],
            4 => ['notificationtemplates_id' => null, 'signature_html' => null],
            9 => ['signature_html' => ' 0 '],
            0 => ['signature_html' => 'Root'],
        ];

        $content = PluginSuperpowersConfig::contentForTicket(new Ticket(['id' => 42, 'entities_id' => 7]));

        self::assertFalse($content['native_template_selected']);
        self::assertSame('0', $content['signature']);
        $this->assertLookupQueries([7, 4, 9, 0], [7, 4, 9]);
    }

    #[Test]
    public function root_reads_each_column_once_and_missing_table_skips_both_reads(): void
    {
        $this->database->rows[0] = ['signature_html' => 'Root'];
        $ticket = new Ticket(['id' => 42, 'entities_id' => 0]);
        self::assertSame('Root', PluginSuperpowersConfig::signatureForTicket($ticket));
        $this->assertLookupQueries([0], [0]);

        $this->database->queries = [];
        $this->database->exists = false;
        self::assertSame('', PluginSuperpowersConfig::signatureForTicket($ticket));
        self::assertSame([], $this->database->queries);
    }

    /** @param list<int> $templates @param list<int> $signatures */
    private function assertLookupQueries(array $templates, array $signatures): void
    {
        $expected = [];
        foreach (['notificationtemplates_id' => $templates, 'signature_html' => $signatures] as $column => $ids) {
            foreach ($ids as $id) {
                $expected[] = [[$column], $id];
            }
        }
        self::assertSame($expected, array_map(
            static fn(array $query): array => [$query['SELECT'] ?? ['*'], $query['WHERE']['entities_id']],
            $this->database->queries,
        ));
    }

    #[Test]
    public function native_renderer_returns_current_language_subject_and_sanitized_body_fragment(): void
    {
        $this->database->rows[7] = ['notificationtemplates_id' => 20];
        NotificationTemplate::$templates[20] = [
            'id' => 20,
            'itemtype' => Ticket::class,
            'rendered_subject' => ' Ticket 42 — Root > Child ',
            'rendered_html' => "<!DOCTYPE html><html><head><title>Ticket 42</title></head><body>\n<p>Hallo Ticket 42</p><script>alert(1)</script><br>Automatically generated by GLPI<br><br>\n</body></html>",
        ];
        $ticket = new Ticket(['id' => 42, 'entities_id' => 7]);
        $GLOBALS['CFG_GLPI']['app_name'] = 'GLPI';

        $content = PluginSuperpowersConfig::contentForTicket($ticket);

        self::assertSame('Ticket 42 — Root > Child', $content['subject']);
        self::assertSame('<p>Hallo Ticket 42</p>', $content['signature']);
        self::assertTrue($content['native_template_selected']);
        self::assertSame(1, SignatureRenderProbe::$renderCount);
        self::assertSame('de_DE', SignatureRenderProbe::$language);
        self::assertSame('update', SignatureRenderProbe::$event);
        self::assertSame($ticket, SignatureRenderProbe::$options['item']);
        self::assertInstanceOf(NotificationTargetTicket::class, SignatureRenderProbe::$target);
        self::assertSame(Notification_NotificationTemplate::MODE_MAIL, SignatureRenderProbe::$target->mode);
        self::assertFalse(SignatureRenderProbe::$target->responseAllowed);
        self::assertSame('', SignatureRenderProbe::$signature);
    }

    #[Test]
    public function unavailable_native_subject_uses_deterministic_fallback_not_historical_prefix(): void
    {
        $this->database->rows[7] = [
            'subject_prefix' => '[legacy custom]',
            'notificationtemplates_id' => 20,
        ];
        NotificationTemplate::$templates[20] = [
            'id' => 20,
            'itemtype' => Ticket::class,
            'rendered_subject' => '   ',
            'rendered_html' => '<html><body><p>Signature</p></body></html>',
        ];

        self::assertSame(
            'Printer offline',
            PluginSuperpowersConfig::subjectForTicket(new Ticket([
                'id' => 42,
                'name' => 'Printer offline',
                'entities_id' => 7,
            ])),
        );
    }

    #[Test]
    public function no_selected_template_uses_deterministic_subject_fallback(): void
    {
        $this->database->rows[7] = [
            'subject_prefix' => '[legacy custom]',
            'notificationtemplates_id' => 0,
        ];

        self::assertSame(
            'Printer offline',
            PluginSuperpowersConfig::subjectForTicket(new Ticket([
                'id' => 42,
                'name' => 'Printer offline',
                'entities_id' => 7,
            ])),
        );
    }
    #[Test]
    public function configured_template_without_rendered_html_does_not_mask_failure_with_legacy_content(): void
    {
        $this->database->rows[7] = [
            'notificationtemplates_id' => 20,
            'signature_html' => '<p>Legacy fallback</p>',
        ];
        NotificationTemplate::$templates[20] = [
            'id' => 20,
            'itemtype' => Ticket::class,
        ];

        self::assertSame('', PluginSuperpowersConfig::signatureForTicket(new Ticket(['entities_id' => 7])));
    }

    #[Test]
    #[TestWith([''])]
    #[TestWith(['<p title="Support">Grüße #1 &amp; #2</p>'])]
    public function static_legacy_signature_skips_variable_lookups(string $signature): void
    {
        $this->database->rows[7] = ['signature_html' => $signature];
        $ticket = new Ticket(['id' => 42, 'entities_id' => 7]);

        self::assertSame($signature, PluginSuperpowersConfig::signatureForTicket($ticket));
        self::assertSame(['user' => 0, 'entity' => 0, 'email' => 0], SignatureTestState::$loads);
    }

    #[Test]
    public function dynamic_legacy_signature_escapes_values_and_preserves_unknown_variables(): void
    {
        $this->database->rows[7] = ['signature_html' => '<p>##ticket.title## ##unknown##</p>'];
        $ticket = new Ticket(['id' => 42, 'entities_id' => 7, 'name' => 'A & <B> "C"']);

        self::assertSame(
            '<p>A &amp; &lt;B&gt; &quot;C&quot; ##unknown##</p>',
            PluginSuperpowersConfig::signatureForTicket($ticket),
        );
        self::assertSame(['user' => 0, 'entity' => 0, 'email' => 0], SignatureTestState::$loads);
    }

    #[Test]
    #[TestWith(['##agent.firstname##', 'A &lt;B&gt;', [1, 0, 0]])]
    #[TestWith(['##agent.email##', 'agent@example.test', [0, 0, 1]])]
    #[TestWith(['##entity.name##', 'R&amp;D', [0, 1, 0]])]
    #[TestWith([
        '##agent.firstname####entity.name####agent.email##/##agent.firstname####entity.name####agent.email##',
        'A &lt;B&gt;R&amp;Dagent@example.test/A &lt;B&gt;R&amp;Dagent@example.test',
        [1, 1, 1],
    ])]
    #[TestWith(['##agent.other## ##entity.names## ##agent.email#', '##agent.other## ##entity.names## ##agent.email#', [0, 0, 0]])]
    #[TestWith(['##unknown##ticket.id##', '##unknown42', [0, 0, 0]])]
    #[TestWith(['##ticket.id##ticket.title##', '42ticket.title##', [0, 0, 0]])]
    #[TestWith(['##ticket.title##', '##agent.email## &amp; ##ticket.description##', [0, 0, 0]])]
    #[TestWith(['##ticket.description####ticket.description##', '&lt;p&gt;&amp;&lt;p&gt;&amp;', [0, 0, 0], 1])]
    public function legacy_signature_only_reads_requested_values(
        string $template,
        string $expected,
        array $loads,
        int $descriptionReads = 0,
    ): void {
        $this->database->rows[7] = ['signature_html' => $template];
        $ticket = new class ([
            'id' => 42,
            'entities_id' => 7,
            'name' => '##agent.email## & ##ticket.description##',
            'content' => '<p>&',
        ]) extends Ticket {
            public int $descriptionReads = 0;

            public function getField(string $field): mixed
            {
                if ($field === 'content') {
                    ++$this->descriptionReads;
                }
                return parent::getField($field);
            }
        };

        self::assertSame($expected, PluginSuperpowersConfig::signatureForTicket($ticket));
        self::assertSame($loads, array_values(SignatureTestState::$loads));
        self::assertSame($descriptionReads, $ticket->descriptionReads);
    }

    #[Test]
    public function no_selected_template_preserves_inherited_legacy_plugin_signature(): void
    {
        SignatureTestState::$ancestors = [4 => 4, 0 => 0];
        $this->database->rows = [
            0 => ['notificationtemplates_id' => 0, 'signature_html' => '<p>Root legacy</p>'],
            4 => ['notificationtemplates_id' => 0, 'signature_html' => '<p>Parent ##ticket.id##</p>'],
            7 => ['notificationtemplates_id' => 0, 'signature_html' => ''],
        ];

        self::assertSame(
            '<p>Parent 42</p>',
            PluginSuperpowersConfig::signatureForTicket(new Ticket(['id' => 42, 'entities_id' => 7])),
        );
    }

    #[Test]
    public function reply_signature_displays_expanded_text_once_without_turning_it_into_markup(): void
    {
        require_once __DIR__ . '/../inc/timelineaction.class.php';
        $this->database->rows[7] = ['signature_html' => 'Support: ##ticket.title##'];
        $ticket = new Ticket(['id' => 42, 'entities_id' => 7, 'name' => 'A & B <strong>example</strong>']);
        $signature = new ReflectionMethod(PluginSuperpowersTimelineAction::class, 'entitySignature');

        self::assertSame(
            '<div class="superpowers-signature">Support: A &amp; B &lt;strong&gt;example&lt;/strong&gt;</div>',
            $signature->invoke(null, $ticket),
        );
    }

    #[Test]
    public function saving_matrix_assignment_only_changes_the_selected_entity_template(): void
    {
        $this->database->rows[7] = [
            'notificationtemplates_id' => 0,
            'signature_html' => '<p>Legacy</p>',
            'set_waiting' => 0,
        ];
        NotificationTemplate::$templates[20] = ['id' => 20, 'itemtype' => Ticket::class];

        self::assertTrue(PluginSuperpowersConfig::saveNotificationTemplateAssignment(7, 20));
        self::assertFalse(PluginSuperpowersConfig::saveNotificationTemplateAssignment(7, 999));

        self::assertSame(20, $this->database->rows[7]['notificationtemplates_id']);
        self::assertSame('<p>Legacy</p>', $this->database->rows[7]['signature_html']);
        self::assertSame(0, $this->database->rows[7]['set_waiting']);
    }
    #[Test]
    public function saving_child_template_preserves_legacy_signature_and_global_preferences(): void
    {
        $this->database->rows = [
            0 => [
                'subject_prefix' => '[old]',
                'notificationtemplates_id' => 10,
                'signature_html' => '<p>Root legacy</p>',
                'set_waiting' => 0,
                'timeline_newest_first' => 0,
            ],
            7 => [
                'subject_prefix' => '[child old]',
                'notificationtemplates_id' => 0,
                'signature_html' => '<p>Child legacy</p>',
            ],
        ];
        NotificationTemplate::$templates[10] = ['id' => 10, 'itemtype' => Ticket::class];
        NotificationTemplate::$templates[20] = ['id' => 20, 'itemtype' => Ticket::class];

        PluginSuperpowersConfig::saveEntity(7, 20, true, true);

        self::assertSame(20, $this->database->rows[7]['notificationtemplates_id']);
        self::assertSame(10, $this->database->rows[0]['notificationtemplates_id']);
        self::assertSame('<p>Root legacy</p>', $this->database->rows[0]['signature_html']);
        self::assertSame('[old]', $this->database->rows[0]['subject_prefix']);
        self::assertSame('[child old]', $this->database->rows[7]['subject_prefix']);
        self::assertSame(1, $this->database->rows[0]['set_waiting']);
    }
}