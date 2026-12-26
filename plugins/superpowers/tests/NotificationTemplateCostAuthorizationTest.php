<?php
declare(strict_types=1);

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/fixtures/glpi-unit.php';

require_once __DIR__ . '/../hook.php';
require_once __DIR__ . '/../inc/config.class.php';

#[\PHPUnit\Framework\Attributes\BackupGlobals(true)]
#[\PHPUnit\Framework\Attributes\BackupStaticProperties(true)]
final class NotificationTemplateCostAuthorizationTest extends TestCase
{
    #[Test]
    public function cost_data_is_removed_without_ticket_cost_permission(): void
    {
        Session::$canReadCosts = false;
        $target = new NotificationTargetTicket();
        $target->data = [
            '##ticket.title##' => 'Printer offline',
            '##ticket.costfixed##' => '100.00',
            '##ticket.costmaterial##' => '20.00',
            '##ticket.costtime##' => '30.00',
            '##ticket.totalcost##' => '150.00',
            '##ticket.numberofcosts##' => 1,
            'costs' => [['##cost.totalcost##' => '150.00']],
        ];

        $this->filterComposerTarget($target);

        self::assertSame(['##ticket.title##' => 'Printer offline'], $target->data);
    }

    #[Test]
    public function cost_data_is_preserved_with_ticket_cost_permission(): void
    {
        Session::$canReadCosts = true;
        $target = new NotificationTargetTicket();
        $target->data = [
            '##ticket.totalcost##' => '150.00',
            'costs' => [['##cost.totalcost##' => '150.00']],
        ];

        $this->filterComposerTarget($target);

        self::assertArrayHasKey('##ticket.totalcost##', $target->data);
        self::assertArrayHasKey('costs', $target->data);
    }
    #[Test]
    public function native_notification_data_is_not_changed(): void
    {
        Session::$canReadCosts = false;
        $target = new NotificationTargetTicket();
        $target->data = ['##ticket.totalcost##' => '150.00'];
        plugin_superpowers_filter_notification_template_data($target);
        self::assertSame(['##ticket.totalcost##' => '150.00'], $target->data);
    }

    private function filterComposerTarget(NotificationTargetTicket $target): void
    {
        $active = new ReflectionProperty(PluginSuperpowersConfig::class, 'composeNotificationTarget');
        $active->setValue(null, $target);
        try {
            plugin_superpowers_filter_notification_template_data($target);
        } finally {
            $active->setValue(null, null);
        }
    }
}
