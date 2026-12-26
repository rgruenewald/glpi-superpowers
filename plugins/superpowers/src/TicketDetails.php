<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use CommonITILActor;
use DomainException;
use Glpi\Exception\Http\AccessDeniedHttpException;
use InvalidArgumentException;
use Session;
use Ticket;

final class TicketDetails
{
    public const FEATURES = [
        'worklist' => true,
        'recent' => true,
        'queue_search' => true,
        'queue_tools' => true,
        'group_name' => true,
        'direct_actions' => true,
        'compact_dates' => true,
        'compact_mail' => true,
        'logs' => false,
        'agenda' => true,
        'agenda_open' => true,
        'short_plan' => true,
        'private_task' => true,
        'more_task' => false,
        'title' => true,
        'active_outline' => true,
        'knowledge' => true,
        'remember' => true,
    ];

    public const ACTIONS = [
        'reply' => 'bar', 'note' => 'bar', 'task' => 'bar', 'solution' => 'menu',
        'document' => 'bar', 'validation' => 'menu', 'alternative' => 'menu',
    ];

    public const LAYOUT = [
        'groups' => ['item-main' => 'open', 'actors' => 'open', 'items' => 'closed', 'linked_itilobjects' => 'closed', 'service-levels' => 'closed'],
        'fields' => ['status' => 'show', 'priority' => 'show', 'itilcategories_id' => 'show', 'type' => 'show', 'entity' => 'show',
            'urgency' => 'more', 'impact' => 'more', 'requesttypes_id' => 'more', 'date' => 'more', 'locations_id' => 'more',
            'actiontime' => 'more', 'externalid' => 'more'],
    ];

    public static function validateLayout(mixed $raw): string
    {
        $data = is_string($raw) && strlen($raw) < 3000 ? json_decode($raw, true) : null;
        if (!is_array($data) || array_diff_key($data, self::LAYOUT + ['actions' => []])) {
            throw new InvalidArgumentException('detail_layout');
        }
        $parts = self::LAYOUT;
        if (array_key_exists('actions', $data)) {
            $parts['actions'] = self::ACTIONS;
        }
        foreach ($parts as $key => $defaults) {
            $rows = $data[$key] ?? null;
            if (!is_array($rows) || count($rows) !== count($defaults) || array_diff_key($rows, $defaults)) {
                throw new InvalidArgumentException('detail_layout');
            }
            foreach ($rows as $state) {
                if ($state !== 'hide' && !in_array($state, $defaults, true)) {
                    throw new InvalidArgumentException('detail_layout');
                }
            }
        }
        return json_encode($data, JSON_THROW_ON_ERROR);
    }

    public static function validateFeatures(mixed $raw): string
    {
        if (!is_array($raw) || array_diff_key($raw, self::FEATURES)) {
            throw new InvalidArgumentException('detail_features');
        }
        $features = self::features();
        foreach ($raw as $key => $value) {
            if (!in_array($value, ['0', '1'], true)) {
                throw new InvalidArgumentException('detail_features');
            }
            $features[$key] = $value === '1';
        }
        return json_encode($features, JSON_THROW_ON_ERROR);
    }

    public static function features(): array
    {
        $saved = json_decode(WorkspaceSettings::get('detail_features'), true);
        return is_array($saved) ? array_filter(array_intersect_key($saved, self::FEATURES), 'is_bool') + self::FEATURES : self::FEATURES;
    }

    public static function layout(): array
    {
        $layout = json_decode(WorkspaceSettings::get('detail_layout'), true) ?: self::LAYOUT;
        return $layout + ['actions' => self::ACTIONS];
    }

    public static function context(Ticket $ticket, string $root): array
    {
        $id = (int) $ticket->getID();
        $features = self::features();
        $user = Session::getLoginUserID();
        if ($features['worklist'] && $features['recent']) {
            $recent = $_SESSION['superpowers_recent_tickets'][$user] ?? [];
            $_SESSION['superpowers_recent_tickets'][$user] = array_slice(
                array_values(array_unique([$id, ...$recent])), 0, 10
            );
        } else {
            unset($_SESSION['superpowers_recent_tickets'][$user]);
        }
        $editable = self::editable($ticket);
        $data = [
            'id' => $id, 'user' => Session::getLoginUserID(), 'root' => $root, 'layout' => self::layout(),
            'features' => $features,
            'claim' => $editable && self::claimable($ticket),
            'guide' => WorkspaceSettings::get('guide_' . Language::current()) ?: WorkspaceSettings::get('guide_en'),
            'name' => $editable ? $ticket->fields['name'] : null,
            'revision' => $editable ? self::revision($ticket, $relations) : null,
        ];
        if ($editable && WorkspaceSettings::get('forwarded_requester') === '1') {
            $candidate = ForwardedRequester::candidate($ticket, $data['revision']);
            if ($candidate !== null) {
                unset($candidate['id']);
                $data['forwardedRequester'] = $candidate;
            }
        }
        if (TicketActivity::enabled('details')) {
            $data['activity'] = TicketActivity::state($ticket);
        }
        if ($editable && in_array((string) ($_SESSION['glpiactiveprofile']['id'] ?? 0), explode(',', WorkspaceSettings::get('transfer_profiles')), true)) {
            $data['transfer'] = TicketTransfer::choices($ticket, TicketTransfer::assignments($id, $relations));
        }
        return $data;
    }

    public static function canUpdate(): bool
    {
        return Session::haveRight(Ticket::$rightname, UPDATE);
    }

    private static function editable(Ticket $ticket): bool
    {
        return self::canUpdate() && !$ticket->isDeleted() && !$ticket->isSolved(true)
            && $ticket->can($ticket->getID(), UPDATE);
    }

    private static function claimable(Ticket $ticket): bool
    {
        return $ticket->canAssignToMe() && !self::assignedToMe($ticket);
    }

    private static function assignedToMe(Ticket $ticket): bool
    {
        foreach ($ticket->getActorsForType(CommonITILActor::ASSIGN) as $actor) {
            if ($actor['itemtype'] === 'User' && (int) $actor['items_id'] === (int) Session::getLoginUserID()) {
                return true;
            }
        }
        return false;
    }

    private static function revision(Ticket $ticket, ?array &$relations = null): string
    {
        global $DB;
        $relations = [];
        foreach (['glpi_tickets_users', 'glpi_groups_tickets', 'glpi_suppliers_tickets'] as $table) {
            $relations[$table] = iterator_to_array($DB->request(['FROM' => $table, 'WHERE' => ['tickets_id' => $ticket->getID()], 'ORDERBY' => 'id']), false);
        }
        return hash('sha256', serialize([$ticket->fields, ...array_values($relations)]));
    }

    private static function actors(array $rows): array
    {
        $result = [];
        foreach ($rows as $row) {
            if (!is_array($row) || !in_array($row['itemtype'] ?? null, ['Group', 'User', 'Supplier'], true)
                || !is_scalar($row['items_id'] ?? null) || !ctype_digit((string) $row['items_id'])) {
                throw new DomainException('actor');
            }
            $entry = ['itemtype' => $row['itemtype'], 'items_id' => (int) $row['items_id']];
            if ($entry['itemtype'] !== 'Group') {
                $email = $row['alternative_email'] ?? '';
                if (!is_string($email) || ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL))) {
                    throw new DomainException('actor');
                }
                $entry['alternative_email'] = $email;
                $entry['use_notification'] = (int) !empty($row['use_notification']);
            }
            $result[] = $entry;
        }
        sort($result);
        return $result;
    }

    private static function team(Ticket $ticket): array
    {
        $result = [];
        foreach (['requester' => CommonITILActor::REQUESTER, 'observer' => CommonITILActor::OBSERVER, 'assign' => CommonITILActor::ASSIGN] as $role => $type) {
            $result[$role] = self::actors($ticket->getActorsForType($type));
        }
        return $result;
    }

    private static function changes(Ticket $ticket, array $fields): array
    {
        $input = ['id' => $ticket->getID()];
        foreach ($fields as $key => $value) {
            if ($key === 'name') {
                if (!is_string($value) || trim($value) === '' || mb_strlen($value) > 255 || preg_match('/[[:cntrl:]]/', $value)) {
                    throw new DomainException('field');
                }
                $input['name'] = $value;
                continue;
            }
            if ($key === '_actors') {
                $team = self::team($ticket);
                if (!is_array($value) || count($value) !== 3 || !$ticket->canAdminActors()) {
                    throw new DomainException('actor');
                }
                foreach ($team as $role => $before) {
                    if (!is_array($value[$role] ?? null)) {
                        throw new DomainException('actor');
                    }
                    $after = self::actors($value[$role]);
                    if ($role === 'assign' && $after !== $before && !$ticket->canAssign()) {
                        $own = array_filter($after, static fn($actor) => $actor['itemtype'] === 'User' && $actor['items_id'] === Session::getLoginUserID());
                        if (!$ticket->canAssignToMe() || !$own || array_values(array_diff_key($after, $own)) !== $before) {
                            throw new DomainException('actor');
                        }
                    }
                    $input['_actors'][$role] = $after;
                }
                continue;
            }
            if (!isset(self::LAYOUT['fields'][$key]) || $key === 'entity' || !is_string($value)
                || ($key !== 'externalid' && $key !== 'date' && !ctype_digit($value))) {
                throw new DomainException('field');
            }
            if (($key === 'status' && !Ticket::isAllowedStatus($ticket->fields['status'], (int) $value))
                || ($key === 'priority' && !Session::haveRight(Ticket::$rightname, Ticket::CHANGEPRIORITY))) {
                throw new DomainException('field');
            }
            // GLPI's CommonITILObject::pre_updateInDB preserves seconds within the same minute.
            if ($key === 'date' && preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:[0-5]\d$/D', $value)
                && substr($value, 0, 16) === substr((string) $ticket->fields['date'], 0, 16)) {
                $value = $ticket->fields['date'];
            }
            $input[$key] = $value;
        }
        if ((isset($input['type']) || isset($input['itilcategories_id']))
            && !Ticket::isCategoryValid($input + $ticket->fields)) {
            throw new DomainException('field');
        }
        return $input;
    }

    public static function save(int $id, string $revision, array $fields): array
    {
        if (!Board::canUseDetails() || !$fields) {
            throw new AccessDeniedHttpException();
        }
        return self::write($id, $revision, $fields);
    }

    /** The overview may claim or add private text, never submit arbitrary detail fields. */
    public static function quick(int $id, string $action, string $revision, string $note): array
    {
        $settings = QuickSettings::context();
        if (!$settings || (!$settings['row'] && !$settings['bulk']) || Session::getCurrentInterface() !== 'central'
            || !in_array($action, [...$settings['primary'], ...$settings['more']], true)
            || !in_array($action, ['claim', 'note'], true)) {
            throw new AccessDeniedHttpException();
        }
        $ticket = new Ticket();
        if ($id < 1 || !$ticket->can($id, READ)
            || ($action === 'note' && (!self::editable($ticket) || !TicketTransfer::canNote($ticket)))) {
            throw new AccessDeniedHttpException();
        }
        if ($action === 'claim' && !self::claimable($ticket)) {
            if ($revision === '' && self::assignedToMe($ticket)) {
                return ['unavailable' => __('Assigned to you', 'superpowers')];
            }
            throw new AccessDeniedHttpException();
        }
        if ($revision === '') {
            return ['revision' => self::revision($ticket)];
        }
        if ($action === 'note' && ($note === '' || mb_strlen($note) > 4000)) {
            throw new DomainException('note');
        }
        return $action === 'claim' ? self::write($id, $revision, ['_claim' => true])
            : self::write($id, $revision, [], $note);
    }

    private static function write(int $id, string $revision, array $fields, ?string $note = null): array
    {
        global $DB;
        $ticket = new Ticket();
        // Only the exact self-assignment payload uses GLPI's narrower permission.
        $claim = $fields === ['_claim' => true] && $note === null;
        if ($id < 1 || !$ticket->can($id, READ) || !($claim ? self::claimable($ticket) : self::editable($ticket))) {
            throw new AccessDeniedHttpException();
        }
        $DB->beginTransaction();
        try {
            foreach (['glpi_tickets' => 'id', 'glpi_tickets_users' => 'tickets_id', 'glpi_groups_tickets' => 'tickets_id', 'glpi_suppliers_tickets' => 'tickets_id'] as $table => $column) {
                $DB->doQuery("SELECT id FROM $table WHERE $column = $id FOR UPDATE");
            }
            $ticket = new Ticket();
            if (!$ticket->can($id, READ) || !($claim ? self::claimable($ticket) : self::editable($ticket))
                || !hash_equals(self::revision($ticket), $revision)) {
                throw new DomainException('conflict');
            }
            if ($note !== null) {
                if (!TicketTransfer::canNote($ticket, $note)) {
                    throw new AccessDeniedHttpException();
                }
                $status = (int) $ticket->fields['status'];
                TicketTransfer::addPrivateNote($id, $note);
                if (!$ticket->getFromDB($id) || (int) $ticket->fields['status'] !== $status) {
                    throw new DomainException('note');
                }
                $DB->commit();
                return ['noted' => $id];
            }
            if (array_key_exists('_confirmForwardedRequester', $fields)) {
                $candidate = ForwardedRequester::candidate($ticket, $revision);
                if ($candidate === null || $fields !== ['_confirmForwardedRequester' => $candidate['confirmation']]) {
                    throw new DomainException('conflict');
                }
                $team = self::team($ticket);
                $team['requester'][] = [
                    'itemtype' => 'User', 'items_id' => $candidate['id'],
                    'alternative_email' => $candidate['id'] ? '' : $candidate['email'], 'use_notification' => 1,
                ];
                $fields = ['_actors' => $team];
            }
            $previous = $claim ? $ticket->getActorsForType(CommonITILActor::ASSIGN) : [];
            $input = $claim ? ['id' => $id, '_users_id_assign' => (int) Session::getLoginUserID()]
                : self::changes($ticket, $fields);
            if (!$ticket->update($ticket->enforceReadonlyFields($input)) || !$ticket->getFromDB($id)) {
                throw new DomainException('update');
            }
            if ($claim) {
                $owners = $ticket->getActorsForType(CommonITILActor::ASSIGN);
                if (!self::assignedToMe($ticket) || count($owners) !== count($previous) + 1) {
                    throw new DomainException('conflict');
                }
                foreach ($previous as $actor) {
                    if (!in_array($actor, $owners, true)) {
                        throw new DomainException('conflict');
                    }
                }
            }
            foreach ($claim ? [] : array_keys($fields) as $key) {
                if ($key === '_actors' ? self::team($ticket) !== $input['_actors'] : (string) $ticket->fields[$key] !== $input[$key]) {
                    throw new DomainException('update');
                }
            }
            $result = ['revision' => self::revision($ticket, $relations), 'status' => $ticket->fields['status'], 'priority' => $ticket->fields['priority']];
            if (in_array((string) ($_SESSION['glpiactiveprofile']['id'] ?? 0), explode(',', WorkspaceSettings::get('transfer_profiles')), true)
                && !$ticket->isSolved(true) && $ticket->can($id, READ)) {
                $result['transferRevision'] = TicketTransfer::revision($ticket, TicketTransfer::assignments($id, $relations));
            }
            $DB->commit();
            return $result;
        } catch (\Throwable $e) {
            $DB->rollBack();
            throw $e;
        }
    }
}
