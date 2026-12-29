<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use CronTask;
use Glpi\Kernel\Kernel;
use Session;
use Throwable;

/** Only the admin detail view calls this. Never return paths, SQL values or exceptions. */
final class PerformanceCheck
{
    public static function read(): array
    {
        global $DB;
        $checks = array_fill_keys(['opcacheFull', 'debug', 'cacheWritable', 'generalLog', 'webTasks'], null);
        if (!Session::haveRight('config', UPDATE) || !Session::haveRight('config', READ)) {
            return $checks;
        }

        $checks['debug'] = match ($_SESSION['glpi_use_mode'] ?? null) {
            Session::DEBUG_MODE => true,
            Session::NORMAL_MODE => false,
            default => null,
        };
        $checks['opcacheFull'] = self::probe(static function (): ?bool {
            $status = function_exists('opcache_get_status') ? @opcache_get_status(false) : false;
            return ($status['opcache_enabled'] ?? false) === true && is_bool($status['cache_full'] ?? null)
                ? $status['cache_full'] : null;
        });
        $checks['cacheWritable'] = self::probe(static function (): ?bool {
            // GLPI uses this local root even with a remote core cache. Do not initialize adapters.
            $root = Kernel::getCacheRootDir();
            return @is_dir($root) ? @is_writable($root) : null;
        });
        $checks['generalLog'] = self::probe(static function () use ($DB): ?bool {
            $row = $DB->fetchAssoc($DB->doQuery('SELECT @@GLOBAL.general_log AS enabled'));
            return match ($row['enabled'] ?? null) {
                0, '0' => false,
                1, '1' => true,
                default => null,
            };
        });
        $checks['webTasks'] = self::probe(static fn(): bool => CronTask::mustRunWebTasks());
        return $checks;
    }

    private static function probe(callable $read): ?bool
    {
        try {
            return $read();
        } catch (Throwable) {
            return null;
        }
    }
}
