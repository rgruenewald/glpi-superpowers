<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Core\Settings;

use InvalidArgumentException;
use Throwable;

final class SettingsWriter
{
    // Read after locking, even for first-time writes without a row to lock.
    public static function write(array $input, callable $read, callable $revision, callable $apply, ?callable $restore = null): array
    {
        global $DB;
        if (($input['complete'] ?? '') !== '1' || !$DB->getLock('superpowers.settings')) {
            throw new InvalidArgumentException('stale');
        }
        try {
            $DB->beginTransaction();
            try {
                $before = $read();
                if (($input['revision'] ?? null) !== $revision($before)) {
                    throw new InvalidArgumentException('stale');
                }
                $result = $apply($before);
                $DB->commit();
            } catch (Throwable $error) {
                $DB->rollBack();
                if ($restore !== null && isset($before)) {
                    $restore($before);
                }
                throw $error;
            }
            unset($_SESSION['glpimenu']);
            return $result;
        } finally {
            $DB->releaseLock('superpowers.settings');
        }
    }
}
