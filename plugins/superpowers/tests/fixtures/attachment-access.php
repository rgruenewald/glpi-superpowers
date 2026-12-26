<?php

use GlpiPlugin\Superpowers\Modules;

// Run the real controllers in separate CLI processes: both exit after readfile().
if (PHP_SAPI !== 'cli') {
    exit;
}
const GLPI_ROOT = __DIR__;
const GLPI_PLUGIN_DOC_DIR = __DIR__ . '/attachments';
$GLOBALS['DB'] = new stdClass();
define('SCENARIO', $argv[2]);

class CommonGLPI {}
class ActiveMailer
{
    public static function active(string $module): bool
    {
        return $module === 'mailer';
    }
}
class_alias(ActiveMailer::class, Modules::class);

class Session
{
    public static function checkLoginUser(): void {}

    public static function haveAccessToEntity(int $entity): bool
    {
        return $entity === 7 && SCENARIO !== 'no-entity';
    }
}

class Ticket extends CommonGLPI
{
    public function getFromDB(int $id): bool
    {
        return $id === 42 && SCENARIO !== 'missing';
    }

    public function getField(string $field): int
    {
        return $field === 'entities_id' ? 7 : 0;
    }

    public function canViewItem(): bool
    {
        return SCENARIO !== 'no-view';
    }
}

class PluginSuperpowersConfig
{
    public static function displayRightError(): never
    {
        exit(13);
    }
}

class PluginSuperpowersAudit
{
    public static function find(int $id): ?array
    {
        return $id === 5 ? ['tickets_id' => 42, 'attachments' => '[{"id":"abc","stored":"example.txt"}]'] : null;
    }

    public static function decodeJson(string $json): array
    {
        return json_decode($json, true, flags: JSON_THROW_ON_ERROR);
    }
}

class PluginSuperpowersHistory
{
    public static function resolveAttachment(Ticket $ticket, int $id): ?array
    {
        return $id === 9 ? [
            'path' => GLPI_PLUGIN_DOC_DIR . '/superpowers/42/example.txt',
            'mime' => 'text/plain',
            'filename' => 'example.txt',
        ] : null;
    }
}

require __DIR__ . '/../../inc/logtab.class.php';
require __DIR__ . '/../../inc/hook.class.php';
if ($argv[1] === 'download') {
    $_GET = ['log_id' => 5, 'attachment_id' => 'abc'];
    require __DIR__ . '/../../front/download.php';
} else {
    $_GET = ['tickets_id' => 42, 'documents_id' => 9];
    require __DIR__ . '/../../front/history_attachment.php';
}
