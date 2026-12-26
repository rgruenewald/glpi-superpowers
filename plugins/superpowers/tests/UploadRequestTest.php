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
        $request = new UploadRequest();
        $ticket = ['tickets_id' => 42];
        $failed = ['status' => 400, 'error' => 'File upload failed.'];
        self::assertSame($failed, $request->prepare([], $ticket, null));
        self::assertSame($failed, $request->prepare([], $ticket, ['error' => UPLOAD_ERR_PARTIAL]));
        self::assertSame(['status' => 413, 'error' => 'File is too large.'],
            $request->prepare([], $ticket, ['size' => 1048577] + self::FILE));
        self::assertDirectoryDoesNotExist(GLPI_PLUGIN_DOC_DIR);
        $path = $request->prepare([], $ticket, self::FILE);
        self::assertSame(GLPI_PLUGIN_DOC_DIR . '/superpowers/42', $path);
        self::assertDirectoryExists($path);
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
