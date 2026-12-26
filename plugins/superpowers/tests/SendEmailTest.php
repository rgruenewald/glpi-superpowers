<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\Ticketmailer\Delivery\SendEmail;
use PHPUnit\Framework\Attributes\PreserveGlobalState;
use PHPUnit\Framework\Attributes\RunInSeparateProcess;
use PHPUnit\Framework\TestCase;

final class SendEmailTest extends TestCase
{
    private function loadReplyContext(): void
    {
        require_once __DIR__ . '/../inc/actionstate.class.php';
        require_once __DIR__ . '/../src/Ticketmailer/Delivery/SendEmail.php';
        class_alias((new class {
            public function getField(string $name): int { return 42; }
            public function getFromDB(int $id): bool { return $id === 42; }
        })::class, 'Ticket');
        class_alias((new class {
            public static function getLoginUserID(): int { return 7; }
        })::class, 'Session');
        class_alias((new class {
            public static function canUse(Ticket $ticket): bool { return true; }
        })::class, 'PluginSuperpowersTimelineAction');
    }

    #[RunInSeparateProcess]
    #[PreserveGlobalState(false)]
    public function testMissingSecondSourceCleansFirstCopyAndStopsBeforeDelivery(): void
    {
        $this->loadReplyContext();
        require_once __DIR__ . '/../inc/history.class.php';
        class_alias((new class {
            public static function prepareSubmission(): array
            {
                return [
                    'submission' => [], 'message' => ['selected_history_attachments' => [1, 2]],
                    'mailbox' => ['mailbox_override' => false, 'mailbox_matches' => []],
                    'uploaded_attachments' => [], 'uploaded_images' => [], 'details' => [], 'errors' => [],
                ];
            }
            public static function prepareDelivery(): array { return ['attachments' => []]; }
        })::class, 'PluginSuperpowersComposer');
        class_alias((new class {
            public static int $calls = 0;
            public static function deliver(): array { self::$calls++; return []; }
        })::class, 'PluginSuperpowersSendservice');
        class_alias((new class {
            public static array $records = [];
            public static array $copies = [];
            private int $id;
            public function getFromDB(int $id): bool
            {
                $this->id = $id;
                if ($id === 2) {
                    self::$copies = glob(GLPI_PLUGIN_DOC_DIR . '/superpowers/42/*');
                    unlink(GLPI_DOC_DIR . '/second.txt');
                }
                return true;
            }
            public function getField(string $name): mixed { return self::$records[$this->id][$name] ?? null; }
        })::class, 'Document');
        require_once __DIR__ . '/fixtures/frequent-actions.php';
        define('GLPI_PLUGIN_DOC_DIR', sys_get_temp_dir() . '/send-email-' . bin2hex(random_bytes(12)));
        Document::$records = [
            1 => ['filename' => 'first.txt', 'filepath' => frequentActionsFile()],
            2 => ['filename' => 'second.txt', 'filepath' => 'second.txt'],
        ];
        file_put_contents(GLPI_DOC_DIR . '/second.txt', 'second');
        $this->linkDocuments();
        $token = PluginSuperpowersActionstate::replyToken(42, 7);
        $dir = PluginSuperpowersActionstate::directory(PluginSuperpowersActionstate::replyContext($token, 42, 7));
        $storage = GLPI_PLUGIN_DOC_DIR . '/superpowers/42';
        try {
            $result = (new SendEmail())->execute(['tickets_id' => 42, 'reply_token' => $token]);
            self::assertSame('failed', $result['reason']);
            self::assertSame(42, $result['tickets_id']);
            self::assertSame('superpowers:A selected history attachment is no longer available.', $result['error']->getMessage());
            self::assertCount(1, Document::$copies);
            self::assertSame([], glob($storage . '/*'));
            self::assertSame(0, PluginSuperpowersSendservice::$calls);
        } finally {
            if (is_file(GLPI_DOC_DIR . '/second.txt')) { unlink(GLPI_DOC_DIR . '/second.txt'); }
            foreach (glob($storage . '/*') as $path) { unlink($path); }
            if (is_dir($storage)) { rmdir($storage); }
            unlink($dir . '/lock');
            rmdir($dir);
            rmdir(dirname($dir));
            rmdir(dirname($dir, 2));
            rmdir(GLPI_PLUGIN_DOC_DIR);
        }
    }

    private function linkDocuments(): void
    {
        function __(string $message, string $domain): string { return $domain . ':' . $message; }
        $GLOBALS['DB'] = new FrequentActionsDatabase(['glpi_documents_items' => [
            ['itemtype' => 'Ticket', 'items_id' => 42, 'documents_id' => 1],
            ['itemtype' => 'Ticket', 'items_id' => 42, 'documents_id' => 2],
        ]]);
    }

    #[RunInSeparateProcess]
    #[PreserveGlobalState(false)]
    public function testSecondCopyWriteFailureRemovesBothFiles(): void
    {
        $this->loadReplyContext();
        require_once __DIR__ . '/../inc/history.class.php';
        require_once __DIR__ . '/fixtures/frequent-actions.php';
        Document::$records = array_fill(1, 2, ['filename' => 'file.txt', 'filepath' => frequentActionsFile()]);
        $this->linkDocuments();
        // Both sources remain readable. Only the second destination rejects writes.
        $sink = new class {
            public $context;
            public static array $opened = [];
            public static array $removed = [];
            public function url_stat(string $path, int $flags): array|false
            {
                return str_ends_with($path, '/42') ? stat(GLPI_DOC_DIR) : false;
            }
            public function stream_open(string $path, string $mode, int $options, &$opened): bool
            {
                self::$opened[] = $path;
                return true;
            }
            public function stream_flush(): bool { return true; }
            public function stream_write(string $data): int { return count(self::$opened) === 2 ? 0 : strlen($data); }
            public function unlink(string $path): bool { self::$removed[] = $path; return true; }
        };
        stream_wrapper_register('historytest', $sink::class);
        define('GLPI_PLUGIN_DOC_DIR', 'historytest://files');
        try {
            PluginSuperpowersHistory::copySelectedAttachments(new Ticket(), [1, 2]);
            self::fail('A failed copy must abort preparation');
        } catch (InvalidArgumentException $error) {
            self::assertSame('superpowers:Unable to send email.', $error->getMessage());
            self::assertCount(2, $sink::$opened);
            self::assertSame($sink::$opened, $sink::$removed);
        } finally {
            stream_wrapper_unregister('historytest');
        }
    }

    #[RunInSeparateProcess]
    #[PreserveGlobalState(false)]
    public function testReplyKeepsLockThroughErrorRenderingAndRejectsReplayBeforeValidation(): void
    {
        $this->loadReplyContext();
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
