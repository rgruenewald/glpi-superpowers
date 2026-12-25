<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Spam;

use CronTask;

/** Retention continues independently of enrollment, connectivity and collection. */
final class Retention
{
    public static function register(): bool
    {
        return (new CronTask())->getFromDBbyName(self::class, 'SpamRetention')
            || CronTask::register(self::class, 'SpamRetention', 3600);
    }

    public static function cronInfo($name): array
    {
        return ['description' => __('Delete expired quarantine messages', 'superpowers')];
    }

    public static function cronSpamRetention(CronTask $task): int
    {
        $total = Quarantine::expire();
        $task->addVolume($total);
        return $total === 1000 ? -1 : (int) ($total > 0);
    }
}
