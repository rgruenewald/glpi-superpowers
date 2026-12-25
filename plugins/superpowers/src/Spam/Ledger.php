<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Spam;

use GLPIKey;
use RuntimeException;
use Throwable;

/** Separate tamper-evident journal. The encrypted key survives GLPI key rotation.
 * Restoring the entire database to an older snapshot requires an external witness to detect.
 */
final class Ledger
{
    public const STATE = 'glpi_plugin_superpowers_spam_state';
    public const EVENTS = 'glpi_plugin_superpowers_spam_events';

    private function __construct(private int $sequence, private string $seal, private readonly string $key) {}

    public static function initialize(): bool
    {
        global $DB;
        if (countElementsInTable(self::STATE, ['id' => 1])) {
            return true;
        }
        if (countElementsInTable(self::EVENTS)) {
            return false;
        }
        $key = bin2hex(random_bytes(32));
        $encrypted = (new GLPIKey())->encrypt($key);
        return $encrypted !== '' && $DB->insert(self::STATE, [
            'id' => 1, 'signing_key' => $encrypted, 'seal' => self::origin($key),
        ]);
    }

    private static function origin(string $key): string
    {
        return hash_hmac('sha256', 'superpowers/spam/v1', $key);
    }

    private static function head(): self
    {
        global $DB;
        $row = $DB->request(['FROM' => self::STATE, 'WHERE' => ['id' => 1]])->current();
        $key = (new GLPIKey())->decrypt($row['signing_key'] ?? null);
        if (!is_string($key) || !preg_match('/^[a-f0-9]{64}$/D', $key)) {
            throw new RuntimeException('Spam journal unavailable');
        }
        return new self((int) $row['sequence_no'], $row['seal'], $key);
    }

    /** Serialize policy decisions and journal writes under the same row lock. */
    public static function write(callable $change, ?callable $needed = null): mixed
    {
        global $DB;
        $DB->beginTransaction();
        try {
            $DB->doQuery('SELECT id FROM ' . self::STATE . ' WHERE id=1 FOR UPDATE');
            // Read-only eligibility check under the same lock as settings changes.
            if ($needed !== null && !$needed()) {
                $DB->commit();
                return 0;
            }
            if (!self::verifyChain()) {
                throw new RuntimeException('Spam journal damaged');
            }
            $journal = self::head();
            $before = $journal->sequence;
            $result = $change($journal);
            if ($before === $journal->sequence || !$DB->update(self::STATE, [
                'sequence_no' => $journal->sequence, 'seal' => $journal->seal,
            ], ['id' => 1, 'sequence_no' => $before]) || $DB->affectedRows() !== 1) {
                throw new RuntimeException('Spam journal not advanced');
            }
            $DB->commit();
            return $result;
        } catch (Throwable $error) {
            $DB->rollBack();
            throw $error;
        }
    }

    public function append(string $action, int $actor, int $entity, int $ticket, array $details): void
    {
        global $DB;
        $row = [
            'id' => ++$this->sequence, 'event_time' => time(), 'users_id' => $actor,
            'entities_id' => $entity, 'tickets_id' => $ticket, 'action' => $action,
            'details' => json_encode($details, JSON_THROW_ON_ERROR),
        ];
        $this->seal = $this->sign($this->seal, $row);
        if (!$DB->insert(self::EVENTS, $row + ['seal' => $this->seal])) {
            throw new RuntimeException('Spam event not recorded');
        }
    }

    private function sign(string $prior, array $row): string
    {
        return hash_hmac('sha256', json_encode([
            $prior, (int) $row['id'], (int) $row['event_time'], (int) $row['users_id'],
            (int) $row['entities_id'], (int) $row['tickets_id'], $row['action'], $row['details'],
        ], JSON_THROW_ON_ERROR), $this->key);
    }

    public static function intact(): bool
    {
        global $DB;
        // Hold the same head row writers lock until both reads have finished,
        // even on installations using READ COMMITTED.
        $DB->beginTransaction();
        try {
            $DB->doQuery('SELECT id FROM ' . self::STATE . ' WHERE id=1 LOCK IN SHARE MODE');
            $valid = self::verifyChain();
            $DB->commit();
            return $valid;
        } catch (Throwable $error) {
            $DB->rollBack();
            throw $error;
        }
    }

    private static function verifyChain(): bool
    {
        global $DB;
        $head = self::head();
        $prior = self::origin($head->key);
        $sequence = 0;
        // Keyset pages bound the buffered result without trusting cached checkpoints.
        do {
            $start = $sequence;
            $query = ['FROM' => self::EVENTS, 'ORDER' => 'id ASC', 'LIMIT' => 1000];
            if ($start > 0) {
                $query['WHERE'] = ['id' => ['>', $start]];
            }
            foreach ($DB->request($query) as $row) {
                if ((int) $row['id'] !== ++$sequence || !hash_equals($head->sign($prior, $row), $row['seal'])) {
                    return false;
                }
                $prior = $row['seal'];
            }
        } while ($sequence - $start === 1000);
        return $sequence === $head->sequence && hash_equals($head->seal, $prior);
    }
}
