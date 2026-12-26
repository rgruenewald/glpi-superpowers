<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Spam;

use DomainException;
use Session;

final class Entries
{
    public const TABLE = 'glpi_plugin_superpowers_spam_entries';

    /** Exact mailbox or exact DNS domain. Never match a suffix, alias or display name. */
    public static function normalize(string $target): string
    {
        $value = strtolower(trim($target, ' '));
        $mail = str_contains($value, '@');
        $domain = $mail ? substr($value, strrpos($value, '@') + 1) : $value;
        if (strlen($value) > 254 || !str_contains($domain, '.') || str_ends_with($domain, '.')
            || !filter_var($domain, FILTER_VALIDATE_DOMAIN, FILTER_FLAG_HOSTNAME)
            || filter_var($domain, FILTER_VALIDATE_IP)
            || ($mail && (!filter_var($value, FILTER_VALIDATE_EMAIL) || str_contains($value, '"')))) {
            throw new DomainException('invalid');
        }
        return $value;
    }

    private static function active(string $kind, string $target): ?array
    {
        global $DB;
        return $DB->request(['FROM' => self::TABLE, 'WHERE' => [
            'kind' => $kind, 'target' => $target, 'removed_at' => null,
        ]])->current() ?: null;
    }

    // Separate kinds keep literal stars in existing mailbox entries literal.
    private static function pattern(string $input): string
    {
        $value = strtolower(trim($input, ' '));
        if (substr_count($value, '@') !== 1 || substr_count($value, '*') > 6 || str_contains($value, '**')) {
            throw new DomainException('invalid');
        }
        [, $domain] = explode('@', $value);
        $labels = explode('.', $domain);
        // Require an explicit domain name, not just a public suffix such as *.com.
        if (count($labels) < 2 || str_contains($labels[count($labels) - 2], '*')
            || (str_contains($domain, '*') && !preg_match('/^(?:\*\.)?[a-z0-9.-]+\.(?:[a-z0-9-]+|\*)$/D', $domain))
            || (str_starts_with($domain, '*.') && str_ends_with($domain, '.*'))) {
            throw new DomainException('invalid');
        }
        self::normalize(str_replace('*', 'x', $value));
        return $value;
    }

    private static function wildcard(string $kind, string $sender): ?int
    {
        global $DB;
        [$local, $domain] = explode('@', $sender);
        foreach ($DB->request(['SELECT' => ['id', 'target'], 'FROM' => self::TABLE,
            'WHERE' => ['kind' => $kind . '_glob', 'removed_at' => null], 'ORDER' => 'id ASC']) as $row) {
            [$mask, $host] = explode('@', $row['target']);
            $matches = $host === $domain
                || (str_starts_with($host, '*.') && str_ends_with($domain, substr($host, 1)))
                || (str_ends_with($host, '.*') && substr($domain, 0, strrpos($domain, '.')) === substr($host, 0, -2));
            // Only * is special. Match literal segments in order without regex backtracking.
            if (!$matches) {
                continue;
            }
            $parts = explode('*', $mask);
            $first = array_shift($parts);
            if (!$parts) {
                if ($first === $local) {
                    return (int) $row['id'];
                }
                continue;
            }
            $last = array_pop($parts);
            $offset = strlen($first);
            foreach ($parts as $part) {
                $pos = strpos($local, $part, min(strlen($local), $offset));
                if ($pos === false) {
                    continue 2;
                }
                $offset = $pos + strlen($part);
            }
            if (str_starts_with($local, $first) && str_ends_with($local, $last) && $offset + strlen($last) <= strlen($local)) {
                return (int) $row['id'];
            }
        }
        return null;
    }

    public static function protected(string $target): bool
    {
        $target = self::normalize($target);
        return self::active('protect', $target) !== null || (str_contains($target, '@')
            && (self::active('protect', explode('@', $target)[1]) !== null || self::wildcard('protect', $target) !== null));
    }

    /** Server-side collector decision; never expose matching rows to a mail sender. */
    public static function matchSender(string $sender): ?int
    {
        $sender = self::normalize($sender);
        if (!str_contains($sender, '@') || self::protected($sender)) {
            return null;
        }
        $entry = self::active('block', $sender) ?? self::active('block', explode('@', $sender)[1]);
        return $entry ? (int) $entry['id'] : self::wildcard('block', $sender);
    }

    public static function add(string $kind, string $target, string $reason): int
    {
        return Ledger::write(static function (Ledger $journal) use ($kind, $target, $reason): int {
            return self::insert($journal, $kind, $target, $reason, (int) Session::getActiveEntity(), 0);
        });
    }

    public static function insert(Ledger $journal, string $kind, string $target, string $reason, int $entity, int $ticket): int
    {
        global $DB;
        $actor = Access::agent();
        $glob = !$ticket && str_contains($target, '*');
        $target = $glob ? self::pattern($target) : self::normalize($target);
        $storedKind = $glob ? $kind . '_glob' : $kind;
        $reason = trim($reason);
        if (!in_array($kind, ['protect', 'block'], true) || mb_strlen($reason) > 255 || !Session::haveAccessToEntity($entity)
            || (($glob || $kind === 'protect' || !str_contains($target, '@')) && !Access::administrator())) {
            throw new DomainException('denied');
        }
        if ($kind === 'block' && ($glob ? self::active('protect_glob', $target) !== null : self::protected($target))) {
            throw new DomainException('protected');
        }
        if (countElementsInTable(self::TABLE, ['kind' => $storedKind, 'target' => $target])) {
            throw new DomainException('exists');
        }
        if (!$DB->insert(self::TABLE, [
            'kind' => $storedKind, 'target' => $target, 'users_id' => $actor, 'entities_id' => $entity,
            'tickets_id' => $ticket, 'created_at' => time(), 'reason' => $reason,
        ])) {
            throw new DomainException('failed');
        }
        $entry = (int) $DB->insertId();
        $journal->append($kind, $actor, $entity, $ticket, compact('entry', 'target', 'reason'));
        return $entry;
    }

    public static function change(int $entry, string $action): void
    {
        global $DB;
        Ledger::write(static function (Ledger $journal) use ($entry, $action, $DB): void {
            $actor = Access::agent();
            $row = $DB->request(['FROM' => self::TABLE, 'WHERE' => ['id' => $entry]])->current();
            if (!$row || !in_array($action, ['remove', 'restore', 'purge'], true)
                || (($action === 'remove') !== ($row['removed_at'] === null))
                || (($action !== 'remove' || $row['kind'] !== 'block' || !str_contains($row['target'], '@')) && !Access::administrator())) {
                throw new DomainException('denied');
            }
            $target = $row['target'];
            if ($action === 'restore' && (($row['kind'] === 'block' && self::protected($target))
                || ($row['kind'] === 'block_glob' && self::active('protect_glob', $target) !== null))) {
                throw new DomainException('protected');
            }
            $ok = $action === 'purge' ? $DB->delete(self::TABLE, ['id' => $entry])
                : $DB->update(self::TABLE, ['removed_at' => $action === 'remove' ? time() : null], ['id' => $entry]);
            if (!$ok || $DB->affectedRows() !== 1) {
                throw new DomainException('failed');
            }
            $journal->append(str_starts_with($row['kind'], 'protect') ? 'protect_' . $action : $action, $actor, (int) $row['entities_id'], (int) $row['tickets_id'], compact('entry', 'target'));
        });
    }
}
