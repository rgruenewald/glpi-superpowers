<?php

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\PreserveGlobalState;
use PHPUnit\Framework\Attributes\RunInSeparateProcess;
use PHPUnit\Framework\TestCase;

final class ValidateRecipientsTest extends TestCase
{
    public static function requests(): iterable
    {
        $to = 'to@example.org';
        $cc = 'cc@example.org';
        $bcc = 'bcc@example.org';
        yield 'single value' => [['value' => $to], 1, [], [$to]];
        yield 'combined, identical value' => [[
            'value' => $to, 'recipients_to' => $to,
            'recipients_cc' => $cc, 'recipients_bcc' => $bcc,
        ], 1, [], [$to, $cc, $bcc]];
        yield 'different value validates separately from mailbox scan' => [[
            'value' => "$cc; malformed", 'recipients_to' => $to,
        ], 1, ['malformed'], [$to]];
        yield 'CC only' => [['recipients_cc' => $cc], 0, [], [$cc]];
        yield 'BCC only' => [['recipients_bcc' => $bcc], 0, [], [$bcc]];
        yield 'empty value falls back to To' => [[
            'value' => '', 'recipients_to' => "broken, $to; also-broken",
        ], 1, ['broken', 'also-broken'], [$to]];
        yield 'invalid only' => [['value' => 'broken'], 0, ['broken'], []];
    }

    #[DataProvider('requests')]
    #[RunInSeparateProcess]
    #[PreserveGlobalState(false)]
    public function testValidationAndMailboxScan(array $post, int $count, array $invalid, array $matches): void
    {
        require_once __DIR__ . '/../inc/recipients.class.php';
        require_once __DIR__ . '/../inc/mailboxguard.class.php';
        define('GLPI_ROOT', __DIR__);
        class_alias(RecipientEndpointFixture::class, 'Session');
        class_alias(RecipientEndpointFixture::class, 'GlpiPlugin\Superpowers\Modules');
        class_alias(RecipientEndpointFixture::class, 'PluginSuperpowersTimelineAction');
        function __(string $message, string $domain): string
        {
            return $message;
        }
        $GLOBALS['DB'] = new RecipientEndpointFixture();
        $_POST = $post + ['tickets_id' => 42];
        ob_start();
        require __DIR__ . '/../ajax/validate_recipients.php';
        $response = json_decode(ob_get_clean(), true, 512, JSON_THROW_ON_ERROR);

        self::assertSame($invalid === [], $response['ok']);
        self::assertSame($count, $response['count']);
        self::assertSame($invalid, $response['invalid']);
        self::assertSame($matches !== [], $response['mailbox']);
        self::assertSame($matches, $response['mailbox_matches']);
        if ($matches !== []) {
            self::assertTrue(PluginSuperpowersMailboxGuard::confirmed(
                $response + ['mailbox_override' => '1'], $matches, $matches, 'ticket:42',
            ));
        } else {
            self::assertSame('', $response['mailbox_evidence']);
        }
    }
}

final class RecipientEndpointFixture
{
    public static function checkLoginUser(): void {}
    public static function getNewCSRFToken(bool $standalone): string { return 'test'; }
    public static function enabled(string $module): bool { return $module === 'mailer'; }
    public static function recipientContextEntity(array $input): int { return 1; }
    public function tableExists(string $table): bool { return $table === 'glpi_mailcollectors'; }

    public function request(array $query): array
    {
        return [['login' => 'to@example.org'], ['login' => 'cc@example.org'], ['login' => 'bcc@example.org']];
    }
}
