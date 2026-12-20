<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\Core\Settings\SettingsWriter;
use GlpiPlugin\Superpowers\Ticketmailer\TicketmailerSettings;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/../src/Core/Settings/SettingsWriter.php';
require_once __DIR__ . '/../src/Ticketmailer/TicketmailerSettings.php';

final class SettingsWriterTest extends TestCase
{
    public function testFormRevisionsAreIndependentOfFieldOrderButBoundToEntityAndScope(): void
    {
        $values = [0 => 'exclusive', 2 => 'standard'];
        $revision = TicketmailerSettings::revision('creation', 1, $values);
        self::assertSame($revision, TicketmailerSettings::revision('creation', 1, array_reverse($values, true)));
        self::assertNotSame($revision, TicketmailerSettings::revision('creation', 2, $values));
        self::assertNotSame($revision, TicketmailerSettings::revision('template', 1, $values));
        self::assertNotSame($revision, TicketmailerSettings::revision('creation', 1, [2 => 'inherit'] + $values));
    }

    public function testPartialWriteRollsBackBeforeRestoringSnapshotAndUnlocking(): void
    {
        $previous = $GLOBALS['DB'] ?? null;
        $db = new class {
            public array $events = [];
            public function getLock(string $name): bool { $this->events[] = 'lock:' . $name; return true; }
            public function beginTransaction(): void { $this->events[] = 'begin'; }
            public function rollBack(): void { $this->events[] = 'rollback'; }
            public function releaseLock(string $name): void { $this->events[] = 'unlock:' . $name; }
        };
        $GLOBALS['DB'] = $db;
        try {
            SettingsWriter::write(
                ['complete' => '1', 'revision' => 'current'],
                static function () use ($db): array {
                    $db->events[] = 'read';
                    return ['value' => 'current'];
                },
                static fn(array $snapshot): string => $snapshot['value'],
                static function () use ($db): never {
                    $db->events[] = 'write';
                    throw new RuntimeException('second write failed');
                },
                static function (array $snapshot) use ($db): void {
                    $db->events[] = 'restore:' . $snapshot['value'];
                },
            );
            self::fail('A failed write must not be reported as saved');
        } catch (RuntimeException $error) {
            self::assertSame('second write failed', $error->getMessage());
            self::assertSame([
                'lock:superpowers.settings', 'begin', 'read', 'write', 'rollback',
                'restore:current', 'unlock:superpowers.settings',
            ], $db->events);
        } finally {
            $GLOBALS['DB'] = $previous;
        }
    }
}
