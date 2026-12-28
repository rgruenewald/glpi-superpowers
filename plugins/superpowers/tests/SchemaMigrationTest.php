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
    public function changeField(string $table, string $field, string $new, string $type, array $options): bool
    {
        self::$changes[] = $table . '.' . $field;
        return true;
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
    public array $fields = [];
    public bool $invalid = false;
    public bool $failUpdate = false;
    public function listFields(string $table, bool $usecache): array { return $this->fields[$table] ?? []; }
    public function doQuery(string $query): string { return $query; }
    public function numrows(string $query): int { return (int) $this->invalid; }
    public function fieldExists(string $table, string $field): bool { return Migration::$current; }
    public function update(string $table, array $values, array $where): bool
    {
        $this->updates[] = [$table, $values, $where];
        return !$this->failUpdate;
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
    public function resumes_after_ddl_and_never_promotes_real_pending_entries(): void
    {
        global $DB;
        $previous = $DB ?? null;
        $DB = new SchemaMigrationDatabase();
        Migration::$current = true;
        Migration::$changes = [];
        $logs = 'glpi_plugin_superpowers_logs';
        $DB->fields[$logs]['timeline_status'] = [
            'Type' => "enum('pending','recorded','failed')", 'Null' => 'YES', 'Default' => null,
        ];
        try {
            $DB->failUpdate = true;
            self::assertFalse(PluginSuperpowersHook::migrateSchema());
            self::assertSame([], Migration::$changes);
            $DB->failUpdate = false;
            self::assertTrue(PluginSuperpowersHook::migrateSchema());
            self::assertSame([$logs . '.timeline_status'], Migration::$changes);
            self::assertCount(3, $DB->updates);
            foreach ($DB->updates as [, , $where]) {
                self::assertArrayHasKey('timeline_status', $where);
                self::assertNull($where['timeline_status']);
            }
        } finally {
            $DB = $previous;
        }
    }

    #[Test]
    public function upgrades_only_remaining_legacy_columns_and_rejects_unsafe_values(): void
    {
        global $DB;
        $previous = $DB ?? null;
        $DB = new SchemaMigrationDatabase();
        Migration::$current = true;
        Migration::$changes = [];
        $DB->fields['glpi_plugin_superpowers_logs'] = [
            'id' => ['Type' => 'bigint(20) unsigned'],
            'users_id' => ['Type' => 'int(11)'],
            'sent_at' => ['Type' => 'datetime'],
        ];
        try {
            self::assertTrue(PluginSuperpowersHook::migrateSchema());
            self::assertSame(['glpi_plugin_superpowers_logs.users_id', 'glpi_plugin_superpowers_logs.sent_at'], Migration::$changes);
            $DB->invalid = true;
            $this->expectException(RuntimeException::class);
            $this->expectExceptionMessage('Unsafe key or timestamp');
            PluginSuperpowersHook::migrateSchema();
        } finally {
            $DB = $previous;
        }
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
                self::assertContains('glpi_plugin_superpowers_spam_events.hold_message_id', Migration::$changes);
                self::assertContains('glpi_plugin_superpowers_spam_events.idx_hold_message(hold_message_id)', Migration::$changes);
                self::assertContains('glpi_plugin_superpowers_logs.status', Migration::$changes);
                self::assertContains('glpi_plugin_superpowers_logs.idx_followup(followups_id)', Migration::$changes);
                self::assertSame(1, array_count_values(Migration::$changes)['glpi_plugin_superpowers_configs.open_reply_on_ticket']);
                self::assertContains('glpi_plugin_superpowers_logs.timeline_status', Migration::$changes);
                self::assertContains('glpi_plugin_superpowers_configs.hide_native_answer', Migration::$changes);
                self::assertContains('glpi_plugin_superpowers_spam_cursors.cycle_max_uid', Migration::$changes);
                self::assertSame([
                    ['glpi_plugin_superpowers_logs', ['timeline_status' => 'recorded'], ['timeline_status' => null, 'status' => ['sent', 'failed']]],
                    ['glpi_plugin_superpowers_logs', ['timeline_status' => 'pending'], ['timeline_status' => null, 'status' => 'pending']],
                ], $DB->updates);
            }
        } finally {
            $DB = $previous;
        }
    }
}
