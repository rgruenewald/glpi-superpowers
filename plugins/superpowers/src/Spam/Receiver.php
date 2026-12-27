<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Spam;

use Config;
use DomainException;
use GlpiPlugin\Superpowers\Modules;
use MailCollector;
use Toolbox;

/** Resolve unique receiver endpoints and derive quarantine scope from GLPI rules. Never infer scope from To or From. */
final readonly class Receiver
{
    public function __construct(public int $id, public int $entity, public string $binding,
        public bool $unread, public int $days, public bool $excluded = false) {}

    public static function unfiltered(array $protocols): array
    {
        if (Modules::selected()['spam'] || !self::configured()) {
            return $protocols;
        }
        return $protocols + ['spimap' => ['label' => 'Superpowers IMAP',
            'protocol' => \Laminas\Mail\Protocol\Imap::class, 'storage' => \Laminas\Mail\Storage\Imap::class]];
    }

    public static function configured(): array
    {
        global $DB;
        $names = [];
        foreach ($DB->request(['SELECT' => ['id', 'name', 'host'], 'FROM' => 'glpi_mailcollectors']) as $row) {
            if (preg_match('~^\{[^/]+/spimap(?:/|\})~i', $row['host'])) {
                $names[] = $row['name'] . ' #' . $row['id'];
            }
        }
        return $names;
    }

    public static function pending(): bool
    {
        global $DB;
        $ids = [];
        foreach ($DB->request(['SELECT' => ['id', 'host'], 'FROM' => 'glpi_mailcollectors']) as $row) {
            if (preg_match('~^\{[^/]+/spimap(?:/|\})~i', $row['host'])) {
                $ids[] = (int) $row['id'];
            }
        }
        if (!$ids) {
            return false;
        }
        foreach ($DB->request([
            'SELECT' => ['id'], 'FROM' => Quarantine::TABLE,
            'WHERE' => [
                'mailcollectors_id' => $ids,
                'state' => ['importing', 'delete', 'archive', 'copied', 'refused_done', 'refused_copied'],
            ],
            'LIMIT' => 1,
        ]) as $message) {
            return true;
        }
        return false;
    }

    public static function settings(): array
    {
        $config = Config::getConfigurationValues(Modules::CONTEXT, ['spam']);
        $settings = json_decode($config['spam'] ?? '{}', true);
        return is_array($settings) ? $settings : [];
    }

    public static function binding(array $row): string
    {
        return hash('sha256', serialize([(int) $row['id'], $row['host'], $row['login'], (int) $row['requester_field']]));
    }

    public static function resolve(array $params, bool $refused = false): self
    {
        global $DB;
        $matches = [];
        foreach ($DB->request(['FROM' => 'glpi_mailcollectors', 'WHERE' => ['login' => $params['user']]]) as $row) {
            $host = Toolbox::parseMailServerConnectString($row['host']);
            $folder = $host['mailbox'] ?: 'INBOX';
            if ($refused) {
                if (empty($row['refused']) || strcasecmp($folder, $row['refused']) === 0) {
                    continue;
                }
                $folder = $row['refused'];
                // GLPI rebuilds the refused-folder connection string without
                // preserving implicit certificate validation. Never downgrade it.
                if ($host['validate-cert'] === false) {
                    continue;
                }
            }
            if ($host['type'] === 'spimap' && $params['user'] === $row['login']
                && $host['address'] === $params['host'] && (int) $host['port'] === (int) $params['port']
                && mb_convert_encoding($folder, 'UTF7-IMAP', 'UTF-8') === ($params['folder'] ?? 'INBOX')) {
                $matches[] = $row;
            }
        }
        if (count($matches) !== 1 || !in_array($params['ssl'] ?? '', ['TLS', 'SSL'], true) || !empty($params['novalidatecert'])) {
            throw new DomainException('receiver');
        }
        return self::enrolled($matches[0]);
    }

    /** GLPI stops at the first matching mail rule. Prove a single destination
     * without calling buildTicket(), which can write users and attachments.
     * Accept fixed assignments and refusals up to a dedicated receiver rule
     * or GLPI's default catch-all. Unknown/dynamic actions fail closed. */
    public static function fixedRoute(int $receiver, int $entity, bool $manualRelease = false): bool
    {
        return self::destination($receiver, $manualRelease) === $entity;
    }

    public static function destination(int $receiver, bool $manualRelease = false): ?int
    {
        global $DB;
        $entity = null;
        $covered = null;
        $rules = $DB->request(['SELECT' => ['id', 'ranking'], 'FROM' => 'glpi_rules', 'WHERE' => [
            'sub_type' => 'RuleMailCollector', 'is_active' => 1,
        ], 'ORDER' => 'ranking ASC']);
        foreach (self::batches($rules) as $batch) {
            if ($covered !== null && $batch[0]['ranking'] > $covered) {
                return $entity;
            }
            $criteria = self::grouped('glpi_rulecriterias', array_column($batch, 'id'), ['criteria', 'condition', 'pattern']);
            $candidates = [];
            foreach ($batch as $rule) {
                $rows = $criteria[$rule['id']] ?? [];
                $only = count($rows) === 1 ? $rows[0] : null;
                $dedicated = $only && $only['criteria'] === 'mailcollector' && (int) $only['condition'] === \Rule::PATTERN_IS;
                if ($dedicated && (string) $only['pattern'] !== (string) $receiver) {
                    continue;
                }
                $candidates[$rule['id']] = [$rule['ranking'], $dedicated || ($only && $only['criteria'] === 'subject'
                    && (int) $only['condition'] === \Rule::REGEX_MATCH && $only['pattern'] === '/.*/')];
            }
            $actions = self::grouped('glpi_ruleactions', array_keys($candidates), ['field', 'action_type', 'value']);
            foreach ($candidates as $id => [$ranking, $covers]) {
                if ($covered !== null && $ranking > $covered) {
                    return $entity;
                }
                $assigned = false;
                foreach ($actions[$id] ?? [] as $action) {
                    // Only ReleaseCollector rejects with-response rules without sending mail.
                    if ($action['field'] === '_refuse_email_no_response'
                        || ($manualRelease && $action['field'] === '_refuse_email_with_response')) {
                        continue;
                    }
                    if ($action['field'] !== 'entities_id' || $action['action_type'] !== 'assign'
                        || !ctype_digit((string) $action['value']) || ($entity !== null && (int) $action['value'] !== $entity)) {
                        return null;
                    }
                    $entity = (int) $action['value'];
                    $assigned = true;
                }
                if ($assigned && $covers) {
                    $covered = $ranking;
                }
            }
        }
        return $covered !== null ? $entity : null;
    }

    /** Keep the first match cheap, then bound read-ahead within this decision. */
    private static function batches(iterable $rules): iterable
    {
        $batch = [];
        $limit = 1;
        foreach ($rules as $rule) {
            $batch[] = $rule;
            if (count($batch) === $limit) {
                yield $batch;
                $batch = [];
                $limit = 32;
            }
        }
        if ($batch) {
            yield $batch;
        }
    }

    private static function grouped(string $table, array $ids, array $fields): array
    {
        global $DB;
        if (!$ids) {
            return [];
        }
        $groups = [];
        foreach ($DB->request(['SELECT' => ['rules_id', ...$fields], 'FROM' => $table, 'WHERE' => ['rules_id' => $ids]]) as $row) {
            $groups[$row['rules_id']][] = $row;
        }
        return $groups;
    }

    public static function distinctFolders(array $row): bool
    {
        $host = Toolbox::parseMailServerConnectString($row['host']);
        $folders = [$host['mailbox'] ?: 'INBOX'];
        foreach (['accepted', 'refused'] as $field) {
            if (($row[$field] ?? '') !== '') {
                $folders[] = $row[$field];
            }
        }
        return count(array_unique(array_map('mb_strtolower', $folders))) === count($folders);
    }

    /** Do not carry an exception or entity assignment across configuration changes. */
    public function assertCurrent(): void
    {
        global $DB;
        $row = $DB->request(['FROM' => 'glpi_mailcollectors', 'WHERE' => ['id' => $this->id]])->current();
        if (!$row || !Modules::active('spam') || self::enrolled($row) != $this) {
            throw new DomainException('receiver');
        }
    }

    public static function enrolled(array $row, bool $manualRelease = false): self
    {
        $id = (int) $row['id'];
        $settings = self::settings();
        $route = $settings['receivers'][$id] ?? [];
        $days = $settings['days'] ?? 30;
        $entity = self::destination($id, $manualRelease);
        $binding = self::binding($row);
        $bound = ($route['binding'] ?? '') === $binding && ($route['entity'] ?? null) === $entity;
        $host = Toolbox::parseMailServerConnectString($row['host']);
        if (empty($row['is_active']) || !self::distinctFolders($row) || $host['type'] !== 'spimap'
            || !($host['ssl'] || $host['tls']) || $host['validate-cert'] === false || (int) $host['port'] < 1
            || (int) $row['requester_field'] !== MailCollector::REQUESTER_FIELD_FROM
            || !is_int($entity) || $entity < 0 || !countElementsInTable('glpi_entities', ['id' => $entity])
            || !is_int($days) || $days < 1 || $days > 365) {
            throw new DomainException('receiver');
        }
        return new self($id, $entity, $binding,
            (bool) $row['collect_only_unread'], $days, $bound && !empty($route['excluded']));
    }
}
