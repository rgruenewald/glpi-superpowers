<?php
declare(strict_types=1);

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

if (!function_exists('__')) {
    function __(string $message, string $domain = ''): string
    {
        return $message;
    }
}
if (!class_exists('Ticket')) {
    class Ticket extends CommonGLPI
    {
        public static function getSolvedStatusArray(): array { return [5]; }
        public static bool $loadable = true;
        public static int $entityId = 27;

        /** @param array<string, mixed> $fields */
        public function __construct(private array $fields = [])
        {
        }

        public function getFromDB(int $id): bool
        {
            return self::$loadable;
        }

        public function canViewItem(): bool
        {
            return true;
        }

        public function getField(string $field): mixed
        {
            if (array_key_exists($field, $this->fields)) {
                return $this->fields[$field];
            }
            return $field === 'entities_id' ? self::$entityId : null;
        }
    }
}

if (!class_exists('Config')) {
    class Config
    {
        public static array $configuration = [];
        public static function getConfigurationValues(string $context, array $keys): array {
            return array_intersect_key(self::$configuration[$context] ?? [], array_flip($keys));
        }
        public static function setConfigurationValues(string $context, array $values): void {
            self::$configuration[$context] = $values + (self::$configuration[$context] ?? []);
        }
        public static ?int $requestedEntity = null;
        public static array $sender = [
            'email' => 'entity-sender@example.test',
            'name' => 'Ticket Entity',
        ];

        public static function getEmailSender(?int $entities_id = null): array
        {
            self::$requestedEntity = $entities_id;
            return self::$sender;
        }
    }
}

require_once __DIR__ . '/../inc/config.class.php';
require_once __DIR__ . '/../inc/recipients.class.php';
require_once __DIR__ . '/../inc/submission.class.php';
require_once __DIR__ . '/../inc/composer.class.php';

final class ComposerTest extends TestCase
{
    #[Test]
    public function editor_whitespace_is_not_a_message_body(): void
    {
        $post = ['subject' => 'Subject', 'recipients_to' => 'user@example.test'];
        foreach ([0, 42] as $ticketId) {
            foreach (['<p>&nbsp;<br></p>', "<div>\u{00A0}&#160;&#x2003;</div>"] as $body) {
                $message = PluginSuperpowersComposer::readMessage($post + ['body_html' => $body], $ticketId, null);
                self::assertSame(['Body is required.'], $message['errors']);
                self::assertSame($body, $message['body_html']);
            }
            $postWithText = $post + ['body_html' => '<p>&nbsp;&lt;ok&gt;</p>'];
            self::assertSame([], PluginSuperpowersComposer::readMessage($postWithText, $ticketId, null)['errors']);
        }
    }

    #[Test]
    public function recipient_limit_counts_normalized_entries_across_all_fields(): void
    {
        $post = [
            'subject' => 'Subject', 'body_html' => '<p>Text</p>',
            'recipients_to' => implode(';', array_map(static fn ($n) => "user$n@example.test", range(1, 48))),
            'recipients_cc' => 'copy@example.test, COPY@example.test',
            'recipients_bcc' => 'blind@example.test',
        ];
        self::assertSame([], PluginSuperpowersComposer::readMessage($post, 42, null)['errors']);
        $post['recipients_bcc'] .= "\r\nextra@example.test";
        self::assertSame([PluginSuperpowersRecipients::limitMessage()], PluginSuperpowersComposer::readMessage($post, 42, null)['errors']);
    }

    #[Test]
    public function malformed_recipient_tokens_are_not_trimmed_into_valid_or_empty_addresses(): void
    {
        $post = [
            'subject' => 'Subject', 'body_html' => '<p>Text</p>',
            'recipients_to' => "  valid@example.test\t; \0 ; other@example.test\0",
        ];
        $message = PluginSuperpowersComposer::readMessage($post, 42, null);
        self::assertNotEmpty($message['errors']);
        self::assertSame(['valid@example.test'], $message['recipients_to']);
        self::assertSame($post['recipients_to'], $message['recipients_to_raw']);
    }

    #[Test]
    public function replies_require_recipients_even_when_solved_and_bcc_only_is_reply_only(): void
    {
        $post = ['subject'=>'Subject', 'body_html'=>'<p>Text</p>', 'set_solved'=>'1'];
        $empty = PluginSuperpowersComposer::readMessage($post, 42, null);
        self::assertSame(['At least one recipient is required (To, CC, or BCC).'], $empty['errors']);
        $post['recipients_bcc'] = 'blind@example.test';
        self::assertSame([], PluginSuperpowersComposer::readMessage($post, 42, null)['errors']);
        $new = PluginSuperpowersComposer::readMessage($post, 0, null);
        self::assertSame(['At least one To recipient is required.'], $new['errors']);
    }

    #[Test]
    public function preparation_preserves_invalid_input_and_checks_the_mailbox_even_after_action_errors(): void
    {
        require_once __DIR__ . '/../inc/mailboxguard.class.php';
        if (!defined('GLPI_PLUGIN_DOC_DIR')) {
            define('GLPI_PLUGIN_DOC_DIR', sys_get_temp_dir() . '/superpowers-unit-' . getmypid());
        }
        $previousDb = $GLOBALS['DB'] ?? null;
        $previousSender = Config::$sender;
        $previousEntity = Config::$requestedEntity;
        $previousSession = $_SESSION ?? [];
        $GLOBALS['DB'] = new class {
            public function tableExists(string $table): bool { return $table === 'glpi_mailcollectors'; }
            public function request(array $query): array { return [['login' => 'collector@example.test']]; }
        };
        Config::$sender = ['email' => 'invalid'];
        $ticket = new Ticket(['id' => 42, 'entities_id' => 31]);
        $post = [
            'set_waiting' => '1', 'set_solved' => '1', 'subject' => 'Subject', 'body_html' => '<p>Text</p>',
            'recipients_to' => 'collector@example.test, broken', 'attachments' => [['stored' => '../invalid']],
        ];
        try {
            $result = PluginSuperpowersComposer::prepareSubmission($post, $ticket, 42, null);
            self::assertNull($result['submission']);
            self::assertSame($post['recipients_to'], $result['message']['recipients_to_raw']);
            self::assertSame($post['body_html'], $result['message']['body_html']);
            self::assertSame(31, Config::$requestedEntity);
            self::assertSame([], $result['uploaded_attachments']);
            self::assertSame(['collector@example.test'], $result['mailbox']['mailbox_matches']);
            self::assertFalse($result['mailbox']['mailbox_override']);
            self::assertSame([
                'Choose either waiting or solved, not both.',
                'Field "TO" contains an invalid address: broken',
                'Recipient(s) match an active incoming mailbox login: collector@example.test. Confirm the override to send anyway. Aliases, forwarding, and non-email logins are not detected.',
                'No valid sender is configured for the ticket entity.',
                'An uploaded file is unavailable. Please attach it again.',
            ], $result['errors']);
            $post['mailbox_override'] = '1';
            $post['mailbox_evidence'] = $result['mailbox']['mailbox_evidence'];
            $confirmed = PluginSuperpowersComposer::prepareSubmission($post, $ticket, 42, null);
            self::assertTrue($confirmed['mailbox']['mailbox_override']);
            self::assertCount(4, $confirmed['errors']);
        } finally {
            $GLOBALS['DB'] = $previousDb;
            Config::$sender = $previousSender;
            Config::$requestedEntity = $previousEntity;
            $_SESSION = $previousSession;
        }
    }

    #[Test]
    public function inline_validation_uses_decoded_image_sources_only(): void
    {
        $cid = 'img-' . str_repeat('0', 32) . '@superpowers';
        $encoded = str_replace('@', '&#64;', $cid);
        $html = '<img src="cid:' . $encoded . '">';
        self::assertFalse(PluginSuperpowersComposer::hasAllInlineImages($html, []));
        self::assertTrue(PluginSuperpowersComposer::hasAllInlineImages($html, [['cid'=>$cid]]));
        self::assertTrue(PluginSuperpowersComposer::hasAllInlineImages('<p>src="cid:' . $cid . '"</p>', []));
    }

    #[Test]
    public function plain_text_delivery_preserves_editor_line_breaks(): void
    {
        $html = '<p>First<br>Second<BR/>Third<br />Fourth<br class="break">Last &lt;br&gt;</p>';
        $payload = PluginSuperpowersComposer::build(1, 1, ['recipient@example.test'], [], [], 'Subject', $html);

        self::assertSame($html, $payload['body_html']);
        self::assertSame("First\nSecond\nThird\nFourth\nLast <br>", $payload['body_text']);
    }

    #[Test]
    public function preserves_escaped_editor_text_in_the_html_part(): void
    {
        $payload = PluginSuperpowersComposer::build(
            1,
            1,
            ['recipient@example.test'],
            [],
            [],
            'Subject',
            "<p>&lt;strong&gt;example&lt;/strong&gt;</p>\\r\\n<p>\u{00C2}\u{00A0}</p>\\r\\n<p>123</p>",
        );

        $this->assertSame(
            "<p>&lt;strong&gt;example&lt;/strong&gt;</p>\n<p>\u{00A0}</p>\n<p>123</p>",
            $payload['body_html'],
        );
        $this->assertSame("<strong>example</strong>\n\n\u{00A0}\n\n123", $payload['body_text']);
    }

    #[Test]
    public function uses_the_ticket_entity_configured_sender_without_agent_fallback(): void
    {
        Ticket::$loadable = true;
        Ticket::$entityId = 27;
        Config::$sender = ['email' => 'entity-sender@example.test', 'name' => 'Ticket Entity'];
        // Production must call Config::getEmailSender() with this ticket entity.

        $payload = PluginSuperpowersComposer::build(
            91,
            4,
            ['recipient@example.test'],
            [],
            [],
            'Subject',
            '<p>Body</p>',
        );

        $this->assertSame(27, Config::$requestedEntity);
        $this->assertSame('entity-sender@example.test', $payload['from']);
        $this->assertSame('Ticket Entity', $payload['from_name']);
        $this->assertNotSame('sender@example.test', $payload['from']);
    }

    #[Test]
    public function accepts_the_sender_result_resolved_by_glpi_fallback(): void
    {
        Config::$sender = ['email' => 'global-sender@example.test', 'name' => 'Global Sender'];

        $payload = PluginSuperpowersComposer::build(
            91,
            4,
            ['recipient@example.test'],
            [],
            [],
            'Subject',
            '<p>Body</p>',
        );

        $this->assertSame('global-sender@example.test', $payload['from']);
        $this->assertSame('Global Sender', $payload['from_name']);
    }

    #[Test]
    public function rejects_a_missing_ticket_or_valid_sender(): void
    {
        Ticket::$loadable = false;
        try {
            PluginSuperpowersComposer::build(91, 4, [], [], [], 'Subject', '<p>Body</p>');
            $this->fail('Missing ticket must be rejected.');
        } catch (InvalidArgumentException) {
        }

        Ticket::$loadable = true;
        Config::$sender = ['email' => null, 'name' => null];
        $this->expectException(InvalidArgumentException::class);
        PluginSuperpowersComposer::build(91, 4, [], [], [], 'Subject', '<p>Body</p>');
    }
}
