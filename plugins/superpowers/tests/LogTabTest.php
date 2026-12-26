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

require_once __DIR__ . '/fixtures/glpi-unit.php';

final class DummyNonTicketItem extends CommonGLPI
{
    // Deliberately lacks getField() to simulate PluginPdfTicket
}

require_once __DIR__ . '/../inc/logtab.class.php';

#[\PHPUnit\Framework\Attributes\BackupGlobals(true)]
#[\PHPUnit\Framework\Attributes\BackupStaticProperties(true)]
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
        $ticket = new Ticket(['id' => 42]);

        $result = $tab->getTabNameForItem($ticket);

        $this->assertSame('Email delivery log', $result);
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
