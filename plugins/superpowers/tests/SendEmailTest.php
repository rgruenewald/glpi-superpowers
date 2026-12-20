<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\Ticketmailer\Delivery\SendEmail;
use PHPUnit\Framework\Attributes\PreserveGlobalState;
use PHPUnit\Framework\Attributes\RunInSeparateProcess;
use PHPUnit\Framework\TestCase;

final class SendEmailTest extends TestCase
{
    #[RunInSeparateProcess]
    #[PreserveGlobalState(false)]
    public function testReplyKeepsLockThroughErrorRenderingAndRejectsReplayBeforeValidation(): void
    {
        require_once __DIR__ . '/../inc/actionstate.class.php';
        require_once __DIR__ . '/../src/Ticketmailer/Delivery/SendEmail.php';
        class_alias((new class {
            public function getFromDB(int $id): bool { return $id === 42; }
        })::class, 'Ticket');
        class_alias((new class {
            public static function getLoginUserID(): int { return 7; }
        })::class, 'Session');
        class_alias((new class {
            public static function canUse(Ticket $ticket): bool { return true; }
        })::class, 'PluginSuperpowersTimelineAction');
        class_alias((new class {
            public static int $calls = 0;
            public static function prepareSubmission(): array
            {
                self::$calls++;
                return [
                    'submission' => null, 'message' => ['selected_history_attachments' => []],
                    'mailbox' => [], 'uploaded_attachments' => [], 'uploaded_images' => [],
                    'details' => [], 'errors' => ['invalid recipient'],
                ];
            }
        })::class, 'PluginSuperpowersComposer');

        define('GLPI_PLUGIN_DOC_DIR', sys_get_temp_dir() . '/send-email-' . bin2hex(random_bytes(12)));
        $token = PluginSuperpowersActionstate::replyToken(42, 7);
        $post = ['tickets_id' => 42, 'reply_token' => $token];
        $context = PluginSuperpowersActionstate::replyContext($token, 42, 7);
        $dir = PluginSuperpowersActionstate::directory($context);
        $probe = fopen($dir . '/lock', 'c');
        try {
            $request = new SendEmail();
            $result = $request->execute($post);
            self::assertSame('invalid', $result['reason']);
            self::assertSame($token, $result['token']);
            self::assertSame(['invalid recipient'], $result['prepared']['errors']);
            self::assertFalse(flock($probe, LOCK_EX | LOCK_NB));
            unset($request);
            self::assertTrue(flock($probe, LOCK_EX | LOCK_NB));
            PluginSuperpowersActionstate::saveState($context, ['phase' => 'sending', 'tickets_id' => 42]);
            flock($probe, LOCK_UN);

            $replay = new SendEmail();
            self::assertSame(['reason' => 'duplicate', 'tickets_id' => 42], $replay->execute($post));
            self::assertFalse(flock($probe, LOCK_EX | LOCK_NB));
            self::assertSame(1, PluginSuperpowersComposer::$calls);
        } finally {
            unset($request, $replay);
            fclose($probe);
            if (is_file($dir . '/state.json')) { unlink($dir . '/state.json'); }
            unlink($dir . '/lock');
            rmdir($dir);
            rmdir(dirname($dir));
            rmdir(dirname($dir, 2));
            rmdir(GLPI_PLUGIN_DOC_DIR);
        }
    }
}
