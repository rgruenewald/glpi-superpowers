<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use CommonITILActor;
use ITILFollowup;
use MailCollector;
use Ticket;
use User;

/** Extra attribution only. GLPI still renders names and decides which entries are visible. */
final class TimelineAuthors
{
    private const TABLE = 'glpi_plugin_superpowers_senders';

    public static function register(): void
    {
        global $PLUGIN_HOOKS;
        // Mailgate runs without an interactive profile. Compose rather than replace
        // the existing private-note and notification callbacks.
        foreach ([Ticket::class, ITILFollowup::class] as $type) {
            $previous = $PLUGIN_HOOKS['item_add']['superpowers'][$type] ?? null;
            $PLUGIN_HOOKS['item_add']['superpowers'][$type] = static function ($item) use ($previous): void {
                self::capture($item);
                if ($previous !== null) {
                    $previous($item);
                }
            };
        }
        if (Board::canUseDetails()) {
            $PLUGIN_HOOKS['pre_show_item']['superpowers'] = [self::class, 'entry'];
        }
    }

    private static function email(mixed $value): ?string
    {
        return is_string($value) && strlen($value) <= 254 && filter_var($value, FILTER_VALIDATE_EMAIL) ? $value : null;
    }

    private static function capture(Ticket|ITILFollowup $item): void
    {
        global $DB;
        $from = self::email($item->input['_head']['from'] ?? null);
        if (!$from || empty($item->input['_mailgate']) || !$item->getID()
            || ($item instanceof ITILFollowup && $item->getField('itemtype') !== Ticket::class)) {
            return;
        }
        // _head and _mailgate alone are not proof: a normal form can post them.
        // Only a direct add by GLPI 12's collector qualifies, never a nested add.
        $frames = debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS, 12);
        foreach ($frames as $index => $frame) {
            if ($frame['function'] === 'add') {
                $caller = $frames[$index + 1] ?? [];
                if (($caller['class'] ?? '') !== MailCollector::class
                    || !in_array($caller['function'], ['addItemFromMessage', 'deleteOrImportSeveralEmails', 'collect'], true)) {
                    return;
                }
                try {
                    $DB->insert(self::TABLE, [
                        'tickets_id' => (int) ($item instanceof Ticket ? $item->getID() : $item->getField('items_id')),
                        'followups_id' => $item instanceof Ticket ? 0 : (int) $item->getID(),
                        'email' => $from,
                    ]);
                } catch (\Throwable) {
                    // A metadata failure must never cause mailgate to re-import the message.
                    \Toolbox::logInFile('php-errors', 'Superpowers: could not record timeline sender.');
                }
                return;
            }
        }
    }

    public static function purge(Ticket|ITILFollowup $item): void
    {
        global $DB;
        if ($item->getID() && $DB->tableExists(self::TABLE)) {
            $key = $item instanceof Ticket ? 'tickets_id' : 'followups_id';
            $DB->delete(self::TABLE, [$key => (int) $item->getID()]);
        }
    }

    private static function account(int $id): ?string
    {
        $user = new User();
        if (!$user->can($id, READ) || !($address = self::email($user->getDefaultEmail()))) {
            return null;
        }
        return $address;
    }

    /** Fallback for older entries: only a distinct GLPI collector source indicates mail. */
    private static function mailSource(int $type, bool $reply): string
    {
        static $sources = [];
        if (!$type) {
            return '';
        }
        $source = $reply ? 'mailfollowup' : 'mail';
        if (!isset($sources[$source])) {
            $mail = (int) \RequestType::getDefault($source);
            $manual = (int) \RequestType::getDefault($reply ? 'followup' : 'helpdesk');
            $sources[$source] = $manual === $mail ? 0 : $mail;
        }
        return $type === $sources[$source] ? 'in' : '';
    }

    /** Called only after Board has checked ticket access. A requester is not proof of authorship. */
    public static function request(Ticket $ticket): array
    {
        global $DB;
        if ($DB->tableExists(self::TABLE)) {
            $row = $DB->request(['FROM' => self::TABLE, 'WHERE' => [
                'tickets_id' => $ticket->getID(), 'followups_id' => 0,
            ]])->current();
            if ($from = self::email($row['email'] ?? null)) {
                return ['value' => $from, 'source' => __('Sender', 'superpowers'), 'direction' => 'in'];
            }
        }
        $direction = self::mailSource((int) $ticket->getField('requesttypes_id'), false);
        if ($creator = $ticket->getRecipientUserID()) {
            return ['value' => self::account($creator), 'source' => __('Email'), 'direction' => $direction];
        }
        $requesters = $ticket->getUsers(CommonITILActor::REQUESTER);
        if (count($requesters) === 1 && ($address = self::email(reset($requesters)['alternative_email'] ?? null))) {
            return ['value' => $address, 'source' => __('Requester', 'superpowers'), 'direction' => $direction];
        }
        return ['value' => null, 'source' => '', 'direction' => $direction];
    }

    /** Fetch once per rendered ticket; never serialize a map of hidden followups to the browser. */
    private static function addresses(Ticket $ticket): array
    {
        global $DB;
        static $cache;
        $cache ??= new \WeakMap();
        if (isset($cache[$ticket])) {
            return $cache[$ticket];
        }
        $addresses = [];
        foreach (['glpi_plugin_superpowers_logs' => 'sender_email', self::TABLE => 'email'] as $table => $column) {
            if (!$DB->tableExists($table)) {
                continue;
            }
            foreach ($DB->request([
                'SELECT' => ['followups_id', $column], 'FROM' => $table,
                'WHERE' => ['tickets_id' => $ticket->getID(), 'followups_id' => ['>', 0]],
            ]) as $row) {
                $addresses[$row['followups_id']] = [self::email($row[$column]), $table === self::TABLE ? 'in' : 'out'];
            }
        }
        return $cache[$ticket] = $addresses;
    }

    public static function entry(array $params): void
    {
        $item = $params['item'] ?? null;
        $ticket = $params['options']['parent'] ?? null;
        if (!$item instanceof ITILFollowup || !$ticket instanceof Ticket || !$item->getID()
            || $item->getField('itemtype') !== Ticket::class || (int) $item->getField('items_id') !== (int) $ticket->getID()
        ) {
            return;
        }
        [$address, $direction] = self::addresses($ticket)[$item->getID()] ?? [null, ''];
        if (!$direction) {
            $direction = self::mailSource((int) $item->getField('requesttypes_id'), true);
        }
        $author = (int) $item->getField('users_id');
        $source = $address ? __('Sender', 'superpowers') : __('Email');
        if (!$address && $author && !$item->getField('is_private')) {
            // A profile address is not proof of the historical From header.
            static $accounts;
            $accounts ??= new \WeakMap();
            $accounts[$ticket] ??= [];
            if (!array_key_exists($author, $accounts[$ticket])) {
                $accounts[$ticket][$author] = self::account($author);
            }
            $address = $accounts[$ticket][$author];
        }
        if (($address || $direction || !$author) && $item->canViewItem()) {
            echo '<span hidden class="sp-entry-author" data-direction="' . $direction
                . '" data-source="' . htmlescape($address ? $source : '') . '">'
                . htmlescape($address ?? ($author ? '' : __('Unknown', 'superpowers'))) . '</span>';
        }
    }
}
