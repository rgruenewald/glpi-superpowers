<?php
declare(strict_types=1);

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/../inc/history.class.php';

final class HistoryTest extends TestCase
{
    #[Test]
    public function quotes_nested_legacy_messages_without_translated_headers_or_download_links(): void
    {
        $legacy = '<div class="ticketemailclient-followup"><dl><dd>hidden@example.test</dd></dl>'
            . '<div class="ticketemailclient-followup-body"><p>Grüße</p></div><a href="internal">file</a></div>';
        $outer = '<div class="superpowers-followup"><dl><dd>blind@example.test</dd></dl>'
            . '<div class="superpowers-followup-body">Reply<blockquote>' . $legacy . '</blockquote></div></div>';
        $migrated = str_replace('superpowers-followup', 'ticketmailer-followup', $outer);
        self::assertSame(PluginSuperpowersHistory::quoteContent($outer, true), PluginSuperpowersHistory::quoteContent($migrated, true));
        $damaged = str_replace(' class="ticketemailclient-followup"', '', $outer);
        self::assertSame('', PluginSuperpowersHistory::quoteContent($damaged, true));
        $stripped = '<div><p><strong>GLPI Superpowers</strong></p>'
            . '<dl><dt>BCC</dt><dd>blind@example.test</dd></dl><div>Old message</div></div>';
        self::assertSame('', PluginSuperpowersHistory::quoteContent(str_replace($legacy, $stripped, $outer), true));
        self::assertSame('', PluginSuperpowersHistory::quoteContent('<blockquote>' . $stripped . '</blockquote>'));
        $ordinary = '<dl><dt>Contact</dt><dd>author@example.test</dd></dl>';
        self::assertSame($ordinary, PluginSuperpowersHistory::quoteContent($ordinary));
        $quote = PluginSuperpowersHistory::quoteContent($outer . '<p>outside@example.test</p>', true);
        self::assertSame('', PluginSuperpowersHistory::quoteContent('<p>BCC: lost-marker@example.test</p>', true));
        self::assertStringContainsString('Grüße', $quote);
        self::assertStringContainsString('Reply', $quote);
        self::assertStringNotContainsString('@example.test', $quote);
        self::assertStringNotContainsString('internal', $quote);
        self::assertSame('', PluginSuperpowersHistory::quoteContent('<div class="superpowers-followup">metadata</div>'));
        self::assertSame('<p>Ordinary public message</p>', PluginSuperpowersHistory::quoteContent('<p>Ordinary public message</p>'));
    }

    #[Test]
    public function removes_generated_download_links_even_when_only_the_attachment_fragment_was_quoted(): void
    {
        foreach (['superpowers', 'ticketmailer'] as $plugin) {
            $fragment = '<blockquote><p>Read <a href="https://example.test/help">help</a></p>'
                . '<ul><li>file.txt <a class="' . $plugin . '-attachment-open" '
                . 'href="/plugins/' . $plugin . '/front/download.php?log_id=7&amp;attachment_id=abc">Open</a></li></ul></blockquote>';
            $mail = '<div class="superpowers-followup"><div class="superpowers-followup-body">'
                . $fragment . '</div></div>';
            foreach ([false => $fragment, true => $mail] as $outbound => $content) {
                $quote = PluginSuperpowersHistory::quoteContent($content, (bool) $outbound);
                self::assertStringContainsString('https://example.test/help', $quote);
                self::assertStringNotContainsString('download.php', $quote);
            }
        }
    }

    #[Test]
    public function removes_download_links_when_a_partial_quote_lost_its_css_classes(): void
    {
        $fragment = '<blockquote><a href="/help/download.php?log_id=7&amp;attachment_id=abc">Help</a>'
            . '<a href="/glpi/plugins/superpowers/front/download.php?log_id=7&amp;attachment_id=abc">Open</a>'
            . '<a href="https://example.test/marketplace/ticketmailer/front/download.php?log_id=8&amp;attachment_id=def">File</a></blockquote>';
        $mail = '<div class="superpowers-followup"><div class="superpowers-followup-body">'
            . $fragment . '</div></div>';
        foreach ([false => $fragment, true => $mail] as $outbound => $content) {
            $quote = PluginSuperpowersHistory::quoteContent($content, (bool) $outbound);
            self::assertStringContainsString('/help/download.php', $quote);
            self::assertStringNotContainsString('/front/download.php', $quote);
        }
    }

    #[Test]
    #[\PHPUnit\Framework\Attributes\RunInSeparateProcess]
    #[\PHPUnit\Framework\Attributes\PreserveGlobalState(false)]
    public function attributes_ticket_and_followup_to_their_respective_writers(): void
    {
        global $DB;
        function __(string $message, string $domain): string { return $message; }
        $ticket = new class {
            public string $content = 'Question';
            public function getField(string $field): mixed
            {
                return ['id' => 1, 'name' => 'Example', 'users_id_recipient' => 7,
                    'date_creation' => '2026-01-01', 'content' => $this->content][$field] ?? null;
            }
        };
        class_alias($ticket::class, 'Ticket');
        $user = new class {
            public static array $lookups = [];
            private int $id;
            public function getFromDB(int $id): bool
            {
                self::$lookups[] = $id;
                $this->id = $id;
                return $id !== 99;
            }
            public function getFriendlyName(): string
            {
                return $this->id === 9 ? 'A & <B>' : 'Writer ' . $this->id;
            }
        };
        class_alias($user::class, 'User');
        $DB = new class {
            public array $followups = [['id' => 2, 'date' => '2026-01-02', 'users_id' => 8, 'content' => 'Answer']];
            public array $logs = [];
            public function request(array $query): array
            {
                return $query['FROM'] === 'glpi_itilfollowups' ? $this->followups : $this->logs;
            }
        };
        $history = PluginSuperpowersHistory::render($ticket);
        self::assertStringContainsString('Writer 7 wrote:</small></p><blockquote>Question', $history);
        self::assertStringContainsString('Writer 8 wrote:</small></p><blockquote>Answer', $history);
        self::assertSame([7, 8], $user::$lookups);

        $user::$lookups = [];
        $ticket->content = '<div class="superpowers-followup">metadata</div>';
        $DB->logs = [['followups_id' => 2], ['followups_id' => 3]];
        $DB->followups = [
            ['id' => 2, 'date' => 'D2', 'users_id' => 8, 'content' => 'Lost marker'],
            ['id' => 3, 'date' => 'D3', 'users_id' => 9, 'content' => 'Lost marker'],
            ['id' => 4, 'date' => 'D4', 'users_id' => 9, 'content' => '0'],
            ['id' => 5, 'date' => 'D5', 'users_id' => 9, 'content' => '<p>Again</p>'],
            ['id' => 6, 'date' => 'D6', 'users_id' => 99, 'content' => 'Missing'],
            ['id' => 7, 'date' => 'D7', 'users_id' => 99, 'content' => 'Still missing'],
            ['id' => 8, 'date' => 'D8', 'users_id' => 0, 'content' => 'Zero'],
            ['id' => 9, 'date' => 'D9', 'users_id' => -1, 'content' => 'Negative'],
        ];
        self::assertSame(
            '<p>Ticket #1: Example</p>'
            . '<p><small>On D4, A &amp; &lt;B&gt; wrote:</small></p><blockquote>0</blockquote>'
            . '<p><small>On D5, A &amp; &lt;B&gt; wrote:</small></p><blockquote><p>Again</p></blockquote>'
            . '<p><small>On D6, Unknown wrote:</small></p><blockquote>Missing</blockquote>'
            . '<p><small>On D7, Unknown wrote:</small></p><blockquote>Still missing</blockquote>'
            . '<p><small>On D8, Unknown wrote:</small></p><blockquote>Zero</blockquote>'
            . '<p><small>On D9, Unknown wrote:</small></p><blockquote>Negative</blockquote>',
            PluginSuperpowersHistory::render($ticket),
        );
        self::assertSame([9, 99], $user::$lookups);
    }

    #[Test]
    #[\PHPUnit\Framework\Attributes\RunInSeparateProcess]
    #[\PHPUnit\Framework\Attributes\PreserveGlobalState(false)]
    public function a_hundred_replies_quote_each_public_message_once_without_changing_the_timeline(): void
    {
        global $DB;
        function __(string $message, string $domain): string { return $message; }
        $ticket = new class {
            public function getField(string $field): mixed
            {
                return ['id' => 1, 'name' => 'Example', 'date_creation' => 'D0', 'content' => 'Question'][$field] ?? null;
            }
        };
        class_alias($ticket::class, 'Ticket');
        $DB = new class {
            public array $followups = [];
            public function request(array $query): array
            {
                return $query['FROM'] === 'glpi_itilfollowups' ? $this->followups
                    : array_map(static fn ($row) => ['followups_id' => $row['id']], $this->followups);
            }
        };

        $preview = PluginSuperpowersHistory::render($ticket);
        for ($id = 1; $id <= 100; ++$id) {
            $reply = "<p>Reply #$id.</p><hr><blockquote>Manual #$id.</blockquote>";
            $sent = PluginSuperpowersHistory::appendToMessage($reply, $preview);
            $timeline = '<div class="superpowers-followup"><dl><dt>BCC</dt><dd>blind@example.test</dd></dl>'
                . '<div class="superpowers-followup-body">' . $sent . '</div></div>';
            $DB->followups[] = ['id' => $id, 'date' => "D$id", 'users_id' => 0, 'content' => $timeline];
            self::assertStringContainsString($preview, $timeline);
            $preview = PluginSuperpowersHistory::render($ticket);
            self::assertSame(1, substr_count($preview, 'Question'));
            self::assertSame($id, substr_count($preview, '<hr>'));
            self::assertStringNotContainsString('blind@example.test', $preview);
        }
        for ($id = 1; $id <= 100; ++$id) {
            self::assertSame(1, substr_count($preview, "<p>Reply #$id.</p><hr><blockquote>Manual #$id.</blockquote>"));
        }
    }

    #[Test]
    public function appends_public_history_after_the_authored_message(): void
    {
        $body = PluginSuperpowersHistory::appendToMessage(
            '<p>My message</p>',
            '<blockquote><p>Public ticket history</p></blockquote>',
        );

        $this->assertSame(
            '<p>My message</p><div class="superpowers-auto-history"><hr><blockquote><p>Public ticket history</p></blockquote></div>',
            $body,
        );
        self::assertSame('<p>My message</p>', PluginSuperpowersHistory::quoteContent($body));
        $legacy = '<hr><blockquote><p>Public ticket history</p></blockquote>';
        self::assertSame($legacy, PluginSuperpowersHistory::quoteContent($legacy));
    }

    #[Test]
    public function leaves_the_message_unchanged_when_history_is_empty(): void
    {
        $this->assertSame(
            '<p>My message</p>',
            PluginSuperpowersHistory::appendToMessage('<p>My message</p>', ''),
        );
    }
}
