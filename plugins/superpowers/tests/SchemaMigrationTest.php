<?php

declare(strict_types=1);

use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/../setup.php';
require_once __DIR__ . '/../inc/hook.class.php';

final class Migration
{
    public static array $changes = [];
    public static bool $current = false;

    public function __construct(string $version) {}
    public function changeField(string $table, string $field, string $new, string $type, array $options): void
    {
        self::$changes[] = $table . '.' . $field;
    }
    public function addField(string $table, string $field, string $type, array $options = []): bool
    {
        if (self::$current) {
            return false;
        }
        self::$changes[] = $table . '.' . $field;
        return true;
    }
    public function addKey(string $table, string $field, string $key): void
    {
        if (!self::$current) {
            self::$changes[] = $table . '.' . $key . '(' . $field . ')';
        }
    }
    public function executeMigration(): void {}
}

final class SchemaMigrationDatabase
{
    public array $updates = [];
    public function fieldExists(string $table, string $field): bool { return Migration::$current; }
    public function update(string $table, array $values, array $where): bool
    {
        $this->updates[] = [$table, $values, $where];
        return true;
    }
}

final class SchemaMigrationTest extends TestCase
{
    #[Test]
    public function upgrades_a_v1_schema_and_only_backfills_existing_terminal_mail(): void
    {
        $this->verifyMigration(false);
    }

    #[Test]
    public function does_not_backfill_again_when_the_current_schema_is_present(): void
    {
        $this->verifyMigration(true);
    }

    #[Test]
    public function uninstall_removes_directory_links_without_deleting_their_targets(): void
    {
        $base = sys_get_temp_dir() . '/superpowers-uninstall-' . bin2hex(random_bytes(12));
        $root = $base . '/superpowers';
        $external = $base . '/other';
        mkdir($external, 0700, true);
        try {
            file_put_contents($external . '/keep', 'other data');
            symlink($external, $root);
            PluginSuperpowersHook::rmdirRecursive($root);
            self::assertFileExists($external . '/keep');
            self::assertFalse(is_link($root));

            mkdir($root, 0700);
            symlink($external, $root . '/nested');
            PluginSuperpowersHook::rmdirRecursive($root);
            self::assertFileExists($external . '/keep');
            self::assertDirectoryDoesNotExist($root);
        } finally {
            if (is_link($root)) {
                unlink($root);
            } elseif (is_dir($root)) {
                @unlink($root . '/nested');
                rmdir($root);
            }
            @unlink($external . '/keep');
            rmdir($external);
            rmdir($base);
        }
    }

    private function verifyMigration(bool $current): void
    {
        global $DB;
        $previous = $DB ?? null;
        $DB = new SchemaMigrationDatabase();
        Migration::$current = $current;
        Migration::$changes = [];
        try {
            self::assertTrue(PluginSuperpowersHook::migrateSchema());
            if ($current) {
                self::assertSame([], Migration::$changes);
                self::assertSame([], $DB->updates);
            } else {
                self::assertContains('glpi_plugin_superpowers_logs.status', Migration::$changes);
                self::assertContains('glpi_plugin_superpowers_logs.idx_followup(followups_id)', Migration::$changes);
                self::assertSame(1, array_count_values(Migration::$changes)['glpi_plugin_superpowers_configs.open_reply_on_ticket']);
                self::assertContains('glpi_plugin_superpowers_logs.timeline_status', Migration::$changes);
                self::assertContains('glpi_plugin_superpowers_configs.hide_native_answer', Migration::$changes);
                self::assertSame([['glpi_plugin_superpowers_logs', ['timeline_status' => 'recorded'], ['status' => ['sent', 'failed']]]], $DB->updates);
            }
        } finally {
            $DB = $previous;
        }
    }
}
