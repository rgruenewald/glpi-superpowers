<?php

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class AttachmentAccessTest extends TestCase
{
    public static function accessCases(): iterable
    {
        foreach (['download', 'history_attachment'] as $endpoint) {
            foreach (['missing', 'no-entity', 'no-view', 'allowed'] as $scenario) {
                yield "$endpoint: $scenario" => [$endpoint, $scenario];
            }
        }
    }

    #[DataProvider('accessCases')]
    public function testOnlyTicketReadersReceiveBytes(string $endpoint, string $scenario): void
    {
        $process = proc_open(
            [PHP_BINARY, __DIR__ . '/fixtures/attachment-access.php', $endpoint, $scenario],
            [1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
            $pipes,
        );
        self::assertIsResource($process);
        $body = stream_get_contents($pipes[1]);
        $errors = stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);
        self::assertSame($scenario === 'allowed' ? 0 : 13, proc_close($process), $errors);
        self::assertSame('', $errors);
        self::assertSame($scenario === 'allowed' ? "attachment bytes\n" : '', $body);
    }
}
