<?php

declare(strict_types=1);

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

if (!function_exists('_sn')) {
    function _sn(string $singular, string $plural, int $number = 1, string $domain = ''): string
    {
        return $number === 1 ? $singular : $plural;
    }
}

if (!function_exists('__')) {
    function __(string $message, string $domain = ''): string
    {
        return $message;
    }
}

if (!class_exists('CommonGLPI')) {
    class CommonGLPI
    {
        public static function createTabEntry(string $text, int $count = 0, ?string $itemtype = null, ?string $icon = null): array|string
        {
            return $text;
        }
    }
}

if (!class_exists('Ticket')) {
    class Ticket extends CommonGLPI
    {
        public function getFromDB(int $id): bool
        {
            return $id > 0;
        }

        public function canViewItem(): bool
        {
            return true;
        }

        public function getField(string $field): mixed
        {
            return $field === 'id' ? 42 : null;
        }
    }
}

final class DummyNonTicketItem extends CommonGLPI
{
    // Deliberately lacks getField() to simulate PluginPdfTicket
}

require_once __DIR__ . '/../inc/logtab.class.php';

final class LogTabTest extends TestCase
{
    #[Test]
    public function get_tab_name_returns_empty_string_for_non_ticket_item_without_error(): void
    {
        $tab = new PluginSuperpowersLogTab();
        $nonTicket = new DummyNonTicketItem();

        $result = $tab->getTabNameForItem($nonTicket);

        $this->assertSame('', $result);
    }

    #[Test]
    public function display_tab_content_returns_false_for_non_ticket_item_without_error(): void
    {
        $nonTicket = new DummyNonTicketItem();

        $result = PluginSuperpowersLogTab::displayTabContentForItem($nonTicket);

        $this->assertFalse($result);
    }

    #[Test]
    public function get_tab_name_returns_entry_for_valid_ticket(): void
    {
        $tab = new PluginSuperpowersLogTab();
        $ticket = new Ticket();

        $result = $tab->getTabNameForItem($ticket);

        $this->assertSame('Email delivery log', $result);
    }

    #[Test]
    public function ticket_log_requests_only_summary_columns_but_detail_keeps_the_full_row(): void
    {
        require_once __DIR__ . '/../inc/audit.class.php';
        $previous = $GLOBALS['DB'] ?? null;
        $db = new class {
            public array $queries = [];

            public function request(array $query): array
            {
                $this->queries[] = $query;
                return match ($query['WHERE']['id'] ?? null) {
                    7 => isset($query['SELECT'])
                        ? [['tickets_id' => '42']]
                        : [['tickets_id' => '42', 'status' => 'sent']],
                    8 => [['tickets_id' => '43']],
                    default => [],
                };
            }
        };
        $GLOBALS['DB'] = $db;
        try {
            PluginSuperpowersAudit::listForTicket(42);
            self::assertNull(PluginSuperpowersAudit::findTicketId(9));
            self::assertSame(43, PluginSuperpowersAudit::findTicketId(8));
            self::assertSame(42, PluginSuperpowersAudit::findTicketId(7));
            self::assertSame('sent', PluginSuperpowersAudit::find(7)['status']);
        } finally {
            if ($previous === null) {
                unset($GLOBALS['DB']);
            } else {
                $GLOBALS['DB'] = $previous;
            }
        }

        self::assertCount(5, $db->queries);
        [$list, $missing, $foreign, $matching, $detail] = $db->queries;
        foreach ([9 => $missing, 8 => $foreign, 7 => $matching] as $id => $lookup) {
            self::assertSame('glpi_plugin_superpowers_logs', $lookup['FROM']);
            self::assertSame(['id' => $id], $lookup['WHERE']);
            self::assertSame(['tickets_id'], $lookup['SELECT']);
        }
        self::assertSame('glpi_plugin_superpowers_logs', $list['FROM']);
        self::assertSame(['tickets_id' => 42], $list['WHERE']);
        self::assertSame('sent_at DESC', $list['ORDER']);
        self::assertSame([
            'id', 'subject', 'sent_at', 'recipients_to', 'recipients_cc', 'recipients_bcc', 'status', 'timeline_status',
        ], $list['SELECT'] ?? null);
        self::assertSame(['id' => 7], $detail['WHERE']);
        self::assertArrayNotHasKey('SELECT', $detail);
    }

    #[Test]
    public function delivery_and_timeline_results_are_distinct(): void
    {
        foreach ([
            ['pending', 'pending', 'Unconfirmed', 'Pending', 'warning', 'Check the log'],
            ['failed', 'pending', 'Failed', 'Not recorded', 'danger', 'Unable to send email.'],
            ['sent', 'pending', 'Sent', 'Pending', 'warning', 'Do not send again.'],
            ['sent', 'failed', 'Sent', 'Failed', 'danger', 'Do not send again.'],
            ['sent', 'recorded', 'Sent', 'Recorded', 'success', 'mail server accepted'],
        ] as [$smtp, $timeline, $delivery, $history, $tone, $guidance]) {
            $result = PluginSuperpowersLogTab::outcome($smtp, $timeline);
            self::assertSame($delivery, $result['smtp']);
            self::assertSame($history, $result['timeline']);
            self::assertSame($tone, $result['tone']);
            self::assertStringContainsString($guidance, $result['message']);
        }
    }
}
