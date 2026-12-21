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
            public function getField(string $field): mixed
            {
                return ['id' => 1, 'name' => 'Example', 'users_id_recipient' => 7,
                    'date_creation' => '2026-01-01', 'content' => 'Question'][$field] ?? null;
            }
        };
        class_alias($ticket::class, 'Ticket');
        $user = new class {
            private int $id;
            public function getFromDB(int $id): bool { $this->id = $id; return true; }
            public function getFriendlyName(): string { return 'Writer ' . $this->id; }
        };
        class_alias($user::class, 'User');
        $DB = new class {
            public function request(array $query): array
            {
                return $query['FROM'] === 'glpi_itilfollowups'
                    ? [['id' => 2, 'date' => '2026-01-02', 'users_id' => 8, 'content' => 'Answer']]
                    : [];
            }
        };
        $history = PluginSuperpowersHistory::render($ticket);
        self::assertStringContainsString('Writer 7 wrote:</small></p><blockquote>Question', $history);
        self::assertStringContainsString('Writer 8 wrote:</small></p><blockquote>Answer', $history);
    }

    #[Test]
    public function appends_public_history_after_the_authored_message(): void
    {
        $body = PluginSuperpowersHistory::appendToMessage(
            '<p>My message</p>',
            '<blockquote><p>Public ticket history</p></blockquote>',
        );

        $this->assertSame(
            '<p>My message</p><hr><blockquote><p>Public ticket history</p></blockquote>',
            $body,
        );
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
