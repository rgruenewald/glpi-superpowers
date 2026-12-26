<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers\Spam;

use DomainException;
use GlpiPlugin\Superpowers\Modules;
use GlpiPlugin\Superpowers\QuickSettings;
use PluginSuperpowersConfig;
use PluginSuperpowersTimelineAction;
use Session;
use Ticket;

final class Mark
{
    private const SESSION = 'superpowers_mark_spam';

    public static function available(): bool
    {
        try {
            Access::agent();
            return true;
        } catch (DomainException) {
            return false;
        }
    }

    public static function timeline(array $params): void
    {
        PluginSuperpowersTimelineAction::displayActions($params);
        $ticket = $params['item'] ?? null;
        if (!$ticket instanceof Ticket || !self::available() || !$ticket->getID() || !empty($ticket->fields['is_deleted'])
            || !PluginSuperpowersTimelineAction::canUse($ticket)) {
            return;
        }
        $url = PluginSuperpowersConfig::getWebDir() . '/front/mark_spam.php?source=mailer&ids=' . (int) $ticket->getID();
        echo '<a class="btn btn-outline-danger me-2 sp-mark-spam" href="' . htmlspecialchars($url, ENT_QUOTES, 'UTF-8') . '">'
            . '<i class="ti ti-shield-x me-1" aria-hidden="true"></i>'
            . htmlspecialchars(__('Mark as spam', 'superpowers'), ENT_QUOTES, 'UTF-8') . '</a>';
    }

    private static function inspect(int $id, string $source): array
    {
        global $DB;
        $actor = Access::agent();
        $ticket = new Ticket();
        if ($id < 1 || !$ticket->can($id, READ) || !empty($ticket->fields['is_deleted'])
            || !Session::haveAccessToEntity($ticket->fields['entities_id'])) {
            throw new DomainException('denied');
        }
        if ($source === 'mailer') {
            if (!Modules::enabled('mailer') || !PluginSuperpowersTimelineAction::canUse($ticket)) {
                throw new DomainException('denied');
            }
        } else {
            $quick = QuickSettings::context();
            if (!in_array($source, ['row', 'bulk'], true) || empty($quick[$source])
                || !in_array('spam', array_merge($quick['primary'], $quick['more']), true)) {
                throw new DomainException('denied');
            }
        }
        $entity = (int) $ticket->fields['entities_id'];
        $data = $DB->request(['FROM' => Quarantine::SOURCES, 'WHERE' => ['id' => $id, 'entities_id' => $entity]])->current();
        $sender = $data['sender'] ?? '';
        $hasSender = str_contains($sender, '@') && Entries::normalize($sender) === $sender;
        $block = $hasSender && !Entries::protected($sender) && !Entries::matchSender($sender)
            && !countElementsInTable(Entries::TABLE, ['kind' => 'block', 'target' => $sender]);
        $trash = $ticket->can($id, DELETE);
        $name = $ticket->fields['name'];
        $revision = hash('sha256', serialize([$actor, $source, $ticket->fields, $data, $trash, $block]));
        return compact('id', 'entity', 'sender', 'hasSender', 'trash', 'block', 'name', 'revision');
    }

    public static function preview(string $source, string $ids): array
    {
        if (!preg_match('/^[1-9][0-9]{0,9}(?:,[1-9][0-9]{0,9}){0,49}$/D', $ids)) {
            throw new DomainException('selection');
        }
        $selection = explode(',', $ids);
        if (($source !== 'bulk' && count($selection) !== 1) || count(array_unique($selection)) !== count($selection)) {
            throw new DomainException('selection');
        }
        $rows = [];
        foreach ($selection as $id) {
            $rows[$id] = self::inspect((int) $id, $source);
        }
        $token = bin2hex(random_bytes(24));
        $pending = array_slice($_SESSION[self::SESSION] ?? [], -7, null, true);
        $pending[$token] = ['expires' => time() + 600, 'source' => $source, 'rows' => array_column($rows, 'revision', 'id')];
        $_SESSION[self::SESSION] = $pending;
        return compact('rows', 'token', 'source');
    }

    public static function confirm(array $input): int
    {
        global $DB;
        $actor = Access::agent();
        $token = $input['token'] ?? null;
        $pending = is_string($token) ? ($_SESSION[self::SESSION][$token] ?? null) : null;
        $options = $input['options'] ?? null;
        if (!$pending || $pending['expires'] < time() || ($input['confirmed'] ?? '') !== '1' || !is_array($options)
            || !$options || array_diff_key($options, $pending['rows'])) {
            throw new DomainException('selection');
        }
        unset($_SESSION[self::SESSION][$token]);
        ksort($options, SORT_NUMERIC);
        return Ledger::write(static function (Ledger $journal) use ($DB, $pending, $options, $actor): int {
            $changes = [];
            foreach ($options as $id => $choice) {
                if (!is_int($id) || !is_array($choice) || !$choice || array_diff_key($choice, ['trash' => true, 'block' => true])) {
                    throw new DomainException('selection');
                }
                // The audit read may already have pinned a REPEATABLE READ snapshot.
                $select = "SELECT * FROM glpi_tickets WHERE id = $id";
                $current = $DB->fetchAssoc($DB->doQuery($select . ' FOR UPDATE'));
                if (!$current || $current !== $DB->fetchAssoc($DB->doQuery($select))) {
                    throw new DomainException('stale');
                }
                $row = self::inspect($id, $pending['source']);
                if (!hash_equals($pending['rows'][$id], $row['revision'])) {
                    throw new DomainException('stale');
                }
                foreach ($choice as $key => $value) {
                    if ($value !== '1' || !$row[$key]) {
                        throw new DomainException('denied');
                    }
                }
                $changes[$id] = $row;
            }
            $blocked = [];
            foreach ($changes as $id => $row) {
                $sender = $row['sender'];
                $entity = $row['entity'];
                $block = isset($options[$id]['block']);
                $trash = isset($options[$id]['trash']);
                if ($block && !isset($blocked[$sender])) {
                    $blocked[$sender] = Entries::insert($journal, 'block', $sender, __('Marked as spam', 'superpowers'), $entity, $id);
                }
                if ($trash) {
                    $ticket = new Ticket();
                    if (!$ticket->can($id, DELETE) || !$ticket->delete(['id' => $id, '_disablenotif' => true], false)
                        || !countElementsInTable('glpi_tickets', ['id' => $id, 'is_deleted' => 1])) {
                        throw new DomainException('delete');
                    }
                }
                $journal->append('mark', $actor, $entity, $id, compact('block', 'trash'));
            }
            return count($changes);
        });
    }
}
