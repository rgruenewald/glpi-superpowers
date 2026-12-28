<?php
/**
 * inc/hook.class.php — static helpers for the lifecycle
 * hooks defined in hook.php. Kept separate so the hook
 * functions stay small and the helpers are unit-testable.
 */
class PluginSuperpowersHook
{
    public static function installSchema(): bool
    {
        global $DB;
        try {
            // GLPI loads the plugin's fixed, idempotent greenfield DDL.
            return $DB->runFile(__DIR__ . '/../sql/install.sql') && self::migrateSchema()
                && GlpiPlugin\Superpowers\Spam\Ledger::initialize()
                && GlpiPlugin\Superpowers\Spam\Retention::register();
        } catch (Throwable $error) {
            Toolbox::logInFile('php-errors', 'superpowers install: ' . $error->getMessage());
            return false;
        }
    }

    public static function migrateSchema(): bool
    {
        global $DB;
        $logs = 'glpi_plugin_superpowers_logs';
        $configs = 'glpi_plugin_superpowers_configs';
        $migration = new Migration(PLUGIN_SUPERPOWERS_VERSION);
        self::upgradeColumnTypes($migration);
        if (!$DB->fieldExists($logs, 'followups_id')) {
            $migration->changeField($logs, 'status', 'status', "ENUM('pending','sent','failed') NOT NULL", ['nodefault' => true]);
        }
        $migration->addField($logs, 'followups_id', 'INT UNSIGNED NULL');
        $migration->addField($logs, 'timeline_error', 'TEXT NULL');
        $migration->addField($logs, 'mailbox_override', 'bool');
        $migration->addField($logs, 'mailbox_matches', 'MEDIUMTEXT NULL');
        $migration->addField($logs, 'new_conversation', 'bool');
        $migration->addField($logs, 'sender_email', 'VARCHAR(255) NULL');
        $migration->addKey($logs, 'followups_id', 'idx_followup');
        // DDL commits independently. NULL identifies legacy rows even after a crash;
        // the delivery path explicitly writes pending and must never be backfilled.
        $timeline = "ENUM('pending','recorded','failed')";
        $backfill = $migration->addField($logs, 'timeline_status', $timeline . ' NULL DEFAULT NULL');
        $migration->addField($configs, 'timeline_newest_first', 'bool', ['value' => 1]);
        $migration->addField($configs, 'open_reply_on_ticket', 'bool', ['value' => 1]);
        $migration->addField($configs, 'recipient_autocomplete_show_email', 'bool', ['value' => 1]);
        $migration->addField($configs, 'notificationtemplates_id', 'INT UNSIGNED NULL');
        $migration->addField($configs, 'hide_native_answer', 'bool');
        // Derive the lookup from signed details for both existing and future holds.
        $events = 'glpi_plugin_superpowers_spam_events';
        $migration->addField($events, 'hold_message_id', 'BIGINT UNSIGNED GENERATED ALWAYS AS ('
            . "CASE WHEN action = 'hold' THEN CAST(JSON_EXTRACT(details, '$.message') AS UNSIGNED) END) STORED");
        $migration->addKey($events, 'hold_message_id', 'idx_hold_message');
        $migration->addField('glpi_plugin_superpowers_spam_cursors', 'cycle_max_uid', 'INT UNSIGNED NOT NULL DEFAULT 0');
        $migration->executeMigration();
        $field = $DB->listFields($logs, false)['timeline_status'] ?? null;
        if ($backfill || ($field['Null'] ?? '') === 'YES') {
            if (!$DB->update($logs, ['timeline_status' => 'recorded'], ['timeline_status' => null, 'status' => ['sent', 'failed']])
                || !$DB->update($logs, ['timeline_status' => 'pending'], ['timeline_status' => null, 'status' => 'pending'])) {
                return false;
            }
            $finish = new Migration(PLUGIN_SUPERPOWERS_VERSION);
            if (!$finish->changeField($logs, 'timeline_status', 'timeline_status', $timeline . " NOT NULL DEFAULT 'pending'", ['nodefault' => true])) {
                return false;
            }
            $finish->executeMigration();
        }
        return true;
    }

    /** Only change legacy columns. GLPI may already have converted some of them. */
    private static function upgradeColumnTypes(Migration $migration): void
    {
        global $DB;
        $definitions = [
            'glpi_plugin_superpowers_logs' => [
                'id' => 'BIGINT UNSIGNED NOT NULL AUTO_INCREMENT',
                'tickets_id' => 'INT UNSIGNED NOT NULL',
                'users_id' => 'INT UNSIGNED NOT NULL',
                'followups_id' => 'INT UNSIGNED NULL',
                'sent_at' => 'TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP',
            ],
            'glpi_plugin_superpowers_configs' => [
                'entities_id' => 'INT UNSIGNED NOT NULL',
                'notificationtemplates_id' => 'INT UNSIGNED NULL',
            ],
            'glpi_plugin_superpowers_reply_policies' => [
                'id' => 'INT UNSIGNED NOT NULL AUTO_INCREMENT',
                'entities_id' => 'INT UNSIGNED NOT NULL DEFAULT 0',
                'profiles_id' => 'INT UNSIGNED NULL',
            ],
        ];
        foreach ($definitions as $table => $columns) {
            $fields = $DB->listFields($table, false);
            $invalid = [];
            foreach ($columns as $name => $definition) {
                // Older installations may still need addField() below.
                if (!isset($fields[$name])) {
                    continue;
                }
                $type = strtolower($fields[$name]['Type']);
                if ($name === 'sent_at') {
                    if ($type !== 'datetime') {
                        continue;
                    }
                    // Validate in the same DB session/time zone as the ALTER.
                    $invalid[] = 'UNIX_TIMESTAMP(sent_at) IS NULL OR UNIX_TIMESTAMP(sent_at) NOT BETWEEN 1 AND 2147483647'
                        . ' OR FROM_UNIXTIME(UNIX_TIMESTAMP(sent_at)) <> sent_at';
                } else {
                    if (str_contains($type, 'unsigned')) {
                        continue;
                    }
                    $invalid[] = $name . ' < 0';
                }
                $migration->changeField($table, $name, $name, $definition, ['nodefault' => true]);
            }
            // Fail before executing any queued ALTER, even in non-strict SQL mode.
            if ($invalid !== []) {
                $result = $DB->doQuery('SELECT 1 FROM ' . $table . ' WHERE ' . implode(' OR ', $invalid) . ' LIMIT 1');
                if ($DB->numrows($result) !== 0) {
                    throw new RuntimeException("Unsafe key or timestamp in $table; review data before upgrading");
                }
            }
        }
    }

    public static function uninstallSchema(): bool
    {
        $migration = new Migration(PLUGIN_SUPERPOWERS_VERSION);
        try {
            if (!CronTask::unregister('superpowers')) {
                return false;
            }
            foreach (['logs', 'configs', 'reply_policies', 'readmarks', 'senders', 'spam_state', 'spam_events', 'spam_entries', 'spam_sources', 'spam_messages', 'spam_cursors'] as $table) {
                $migration->dropTable('glpi_plugin_superpowers_' . $table);
            }
            return true;
        } catch (Throwable $error) {
            Toolbox::logInFile('php-errors', 'superpowers uninstall: ' . $error->getMessage());
            return false;
        }
    }

    /**
     * Recursive removal of a directory and everything
     * below it. Best-effort: failures are swallowed
     * because uninstall must succeed even if some
     * uploaded files are locked.
     */
    public static function rmdirRecursive(string $dir): void
    {
        // RecursiveDirectoryIterator follows a symlink passed as its root.
        if (is_link($dir)) {
            @unlink($dir);
            return;
        }
        if (!is_dir($dir)) {
            return;
        }
        $iter = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator(
                $dir,
                RecursiveDirectoryIterator::SKIP_DOTS,
            ),
            RecursiveIteratorIterator::CHILD_FIRST,
        );
        foreach ($iter as $file) {
            !$file->isLink() && $file->isDir() ? @rmdir($file->getPathname()) : @unlink($file->getPathname());
        }
        @rmdir($dir);
    }

    /**
     * Resolve a user-supplied path under a trusted root
     * and reject anything that escapes the root via `..`
     * segments or symlinks. Returns the canonical path
     * or null if the path is unsafe / missing.
     *
     * Centralised so the security check is auditable
     * in one place (review-advice: HIGH).
     */
    public static function safeResolveUnder(string $root, string $relative): ?string
    {
        $root_real = realpath($root);
        if ($root_real === false) {
            return null;
        }
        $candidate = $root . '/' . ltrim($relative, '/');
        $resolved  = realpath($candidate);
        if ($resolved === false) {
            return null;
        }
        if (!str_starts_with($resolved, $root_real . DIRECTORY_SEPARATOR)
            && $resolved !== $root_real
        ) {
            return null;
        }
        return $resolved;
    }

    /**
     * Determine a MIME type from a server-controlled file path.
     *
     * Client-provided MIME values are never trusted for attachment metadata
     * or outbound message parts.
     */
    public static function trustedMime(string $path, string $fallback = 'application/octet-stream'): string
    {
        if (!is_file($path) || !function_exists('mime_content_type')) {
            return $fallback;
        }

        $mime = @mime_content_type($path);
        return is_string($mime) && $mime !== '' ? $mime : $fallback;
    }

}
