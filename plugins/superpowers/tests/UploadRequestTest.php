<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\Ticketmailer\UploadRequest;
use PHPUnit\Framework\Attributes\PreserveGlobalState;
use PHPUnit\Framework\Attributes\RunTestsInSeparateProcesses;
use PHPUnit\Framework\TestCase;

#[RunTestsInSeparateProcesses]
#[PreserveGlobalState(false)]
final class UploadRequestTest extends TestCase
{
    private const FILE = ['error' => UPLOAD_ERR_OK, 'size' => 1048576];

    protected function setUp(): void
    {
        require_once __DIR__ . '/../inc/actionstate.class.php';
        require_once __DIR__ . '/../inc/proactive.class.php';
        require_once __DIR__ . '/../inc/config.class.php';
        require_once __DIR__ . '/../src/Ticketmailer/UploadRequest.php';
        define('GLPI_PLUGIN_DOC_DIR', sys_get_temp_dir() . '/upload-request-' . bin2hex(random_bytes(12)));
        define('CREATE', 4);
        $GLOBALS['CFG_GLPI']['document_max_size'] = 1;
        function __(string $message, string $domain): string { return $message; }
        class_alias((new class {
            public const READMY = 8;
            public const READALL = 16;
            public function getFromDB(int $id): bool { return $id === 42; }
        })::class, 'Ticket');
        class_alias((new class {
            public static function getLoginUserID(): int { return 7; }
            public static function getCurrentInterface(): string { return 'central'; }
            public static function haveRight(string $name, int $right): bool { return true; }
        })::class, 'Session');
        class_alias((new class {
            public static function getEntitiesForProfileByUser(int $user, int $profile, bool $recursive): array { return [3]; }
        })::class, 'Profile_User');
        class_alias((new class {
            public static bool $allowed = true;
            public static function canUse(Ticket $ticket): bool { return self::$allowed; }
        })::class, 'PluginSuperpowersTimelineAction');
    }

    protected function tearDown(): void
    {
        if (is_dir(GLPI_PLUGIN_DOC_DIR)) {
            $items = new RecursiveDirectoryIterator(GLPI_PLUGIN_DOC_DIR, FilesystemIterator::SKIP_DOTS);
            foreach (new RecursiveIteratorIterator($items, RecursiveIteratorIterator::CHILD_FIRST) as $item) {
                $item->isDir() ? rmdir($item->getPathname()) : unlink($item->getPathname());
            }
            rmdir(GLPI_PLUGIN_DOC_DIR);
        }
    }

    public function testAuthorizationPrecedesFileChecksAndInvalidContextCannotFallBackToTicket(): void
    {
        $request = new UploadRequest();
        $denied = ['status' => 403, 'error' => 'Not allowed.'];
        $ticket = ['tickets_id' => 42];
        self::assertSame($denied, $request->prepare(['tickets_id' => 43], $ticket, null));
        PluginSuperpowersTimelineAction::$allowed = false;
        self::assertSame($denied, $request->prepare($ticket, [], null));
        PluginSuperpowersTimelineAction::$allowed = true;
        $foreign = PluginSuperpowersProactive::createContext(3, 8);
        $unauthorized = PluginSuperpowersProactive::createContext(4, 7);
        $expired = PluginSuperpowersProactive::createContext(3, 7);
        $_SESSION['superpowers_proactive'][$expired['token']]['expires'] = time() - 1;
        foreach ([$foreign, $unauthorized, $expired] as $context) {
            self::assertSame($denied, $request->prepare(['compose_token' => $context['token']], $ticket, null));
        }
        self::assertDirectoryDoesNotExist(GLPI_PLUGIN_DOC_DIR);
    }

    public function testFileErrorsAndConfiguredLimitOnReply(): void
    {
        $token = PluginSuperpowersActionstate::replyToken(42, 7);
        $ticket = ['tickets_id' => 42];
        $post = ['reply_token' => $token];
        $failed = ['status' => 400, 'error' => 'File upload failed.'];
        self::assertSame($failed, (new UploadRequest())->prepare($post, $ticket, null));
        self::assertSame($failed, (new UploadRequest())->prepare($post, $ticket, ['error' => UPLOAD_ERR_PARTIAL]));
        self::assertSame(['status' => 413, 'error' => 'File is too large.'],
            (new UploadRequest())->prepare($post, $ticket, ['size' => 1048577] + self::FILE));
        self::assertDirectoryDoesNotExist(GLPI_PLUGIN_DOC_DIR);
        $path = (new UploadRequest())->prepare($post, $ticket, self::FILE);
        self::assertSame(GLPI_PLUGIN_DOC_DIR . '/superpowers/.outbound/' . $token . '/uploads', $path);
        self::assertDirectoryDoesNotExist(GLPI_PLUGIN_DOC_DIR . '/superpowers/42');
        self::assertDirectoryExists($path);
    }

    public function testReplyRequiresItsOwnOpenActionAndHoldsTheLockUntilUploadCompletes(): void
    {
        $request = new UploadRequest();
        $ticket = ['tickets_id' => 42];
        $legacy = $request->prepare($ticket, [], self::FILE);
        self::assertSame(403, $legacy['status']);
        self::assertStringContainsString('reload the ticket', $legacy['error']);
        self::assertStringContainsString('Drafts', $legacy['error']);
        self::assertDirectoryDoesNotExist(GLPI_PLUGIN_DOC_DIR);
        $expired = PluginSuperpowersActionstate::replyToken(42, 7);
        $_SESSION['superpowers_replies'][$expired]['expires'] = time() - 1;
        foreach (['', $expired, PluginSuperpowersActionstate::replyToken(41, 7),
            PluginSuperpowersActionstate::replyToken(42, 8)] as $invalid) {
            self::assertSame(403, $request->prepare(['reply_token' => $invalid], $ticket, self::FILE)['status']);
        }
        $token = PluginSuperpowersActionstate::replyToken(42, 7);
        $post = ['reply_token' => $token];
        $context = PluginSuperpowersActionstate::replyContext($token, 42, 7);
        $path = $request->prepare($post, $ticket, self::FILE);
        $other = fopen(dirname($path) . '/lock', 'c');
        self::assertFalse(flock($other, LOCK_EX | LOCK_NB));
        unset($request);
        self::assertTrue(flock($other, LOCK_EX | LOCK_NB));
        PluginSuperpowersActionstate::saveState($context, ['phase' => 'sending', 'tickets_id' => 42]);
        fclose($other);
        self::assertSame(409, (new UploadRequest())->prepare($post, $ticket, self::FILE)['status']);
    }

    public function testCleanupExpiresOnlyUnlockedStagingAndKeepsSelectedFilesAndOldDocuments(): void
    {
        $token = PluginSuperpowersActionstate::replyToken(42, 7);
        $post = ['reply_token' => $token, 'tickets_id' => 42];
        $context = PluginSuperpowersActionstate::replyContext($token, 42, 7);
        $request = new UploadRequest();
        $stage = $request->prepare($post, [], self::FILE);
        $target = GLPI_PLUGIN_DOC_DIR . '/superpowers/42';
        mkdir($target, 0700);
        $selected = str_repeat('a', 32) . '.txt';
        $removed = str_repeat('b', 32) . '.img';
        file_put_contents("$stage/$selected", 'sent');
        file_put_contents("$stage/$removed", 'removed');
        file_put_contents("$target/legacy", 'existing');
        $other = PluginSuperpowersActionstate::replyToken(42, 7);
        $second = (new UploadRequest())->prepare(['reply_token' => $other, 'tickets_id' => 42], [], self::FILE);
        self::assertNotSame($stage, $second);
        self::assertFileDoesNotExist("$second/$selected");
        PluginSuperpowersProactive::adoptUploads($context, 42, [['stored' => $selected]]);
        self::assertFileDoesNotExist("$target/$removed");
        $lock = dirname($stage) . '/lock';
        touch($lock, time() - PluginSuperpowersActionstate::TTL - 1);
        clearstatcache();
        PluginSuperpowersActionstate::cleanup();
        self::assertFileExists("$stage/$removed");
        unset($request);
        PluginSuperpowersActionstate::cleanup();
        self::assertDirectoryDoesNotExist(dirname($stage));
        self::assertDirectoryExists($second);
        self::assertSame('sent', file_get_contents("$target/$selected"));
        self::assertSame('existing', file_get_contents("$target/legacy"));
    }

    public function testReplyAndProactiveUploadsWithoutHardlinks(): void
    {
        $process = proc_open([PHP_BINARY, '-d', 'disable_functions=link', __DIR__ . '/fixtures/upload-copy-probe.php', GLPI_PLUGIN_DOC_DIR],
            [1 => ['pipe', 'w'], 2 => ['redirect', 1]], $pipes);
        self::assertIsResource($process);
        $output = stream_get_contents($pipes[1]);
        fclose($pipes[1]);
        self::assertSame(0, proc_close($process), $output);
        self::assertSame('', $output);
    }

    public function testFailedAdoptionLeavesExistingAttachmentsAndRemovesPartialCopies(): void
    {
        $token = PluginSuperpowersActionstate::replyToken(42, 7);
        $context = PluginSuperpowersActionstate::replyContext($token, 42, 7);
        $stage = (new UploadRequest())->prepare(['reply_token' => $token, 'tickets_id' => 42], [], self::FILE);
        $target = GLPI_PLUGIN_DOC_DIR . '/superpowers/42';
        mkdir($target, 0700);
        $first = str_repeat('a', 32);
        $existing = str_repeat('b', 32);
        file_put_contents("$stage/$first", 'first');
        file_put_contents("$stage/$existing", 'new');
        file_put_contents("$target/$existing", 'existing');
        try {
            PluginSuperpowersProactive::adoptUploads($context, 42, [['stored' => $first], ['stored' => $existing]]);
            self::fail('Collision accepted');
        } catch (InvalidArgumentException $error) {
            self::assertSame('The attachments could not be saved. No email was sent.', $error->getMessage());
            self::assertSame('Could not transfer ticket attachment.', $error->getPrevious()->getMessage());
        }
        self::assertFileDoesNotExist("$target/$first");
        self::assertSame('existing', file_get_contents("$target/$existing"));
        self::assertSame('first', file_get_contents("$stage/$first"));
    }

    public function testSubmittedActionPrecedesFileError(): void
    {
        $context = PluginSuperpowersProactive::createContext(3, 7);
        PluginSuperpowersActionstate::saveState($context, ['phase' => 'sent']);
        $request = new UploadRequest();
        self::assertSame(['status' => 409, 'error' => 'This message has already been submitted.'],
            $request->prepare(['compose_token' => $context['token']], [], null));
        self::assertDirectoryDoesNotExist(PluginSuperpowersActionstate::directory($context) . '/uploads');
    }

    public function testCallerRetainsExclusiveLockAfterDirectoryResolution(): void
    {
        $context = PluginSuperpowersProactive::createContext(3, 7);
        $_POST = ['compose_token' => $context['token'], 'tickets_id' => 42];
        $_FILES = ['image' => self::FILE];
        $request = new UploadRequest();
        $path = $request->directoryFor('image');
        $root = PluginSuperpowersActionstate::directory($context);
        self::assertSame($root . '/uploads', $path);
        self::assertDirectoryExists($path);
        $other = fopen($root . '/lock', 'c');
        try {
            self::assertFalse(flock($other, LOCK_EX | LOCK_NB, $blocked));
            self::assertSame(1, $blocked);
            unset($request);
            self::assertTrue(flock($other, LOCK_EX | LOCK_NB));
        } finally {
            fclose($other);
        }
    }
}
