<?php
// Run standalone with PHP 8.3+. No GLPI bootstrap, network or mail transport.
declare(strict_types=1);

namespace {
    use GlpiPlugin\Superpowers\Notifications;
    use GlpiPlugin\Superpowers\Preferences;
    use GlpiPlugin\Superpowers\NotificationSettings;

    class_alias(TestModules::class, GlpiPlugin\Superpowers\Modules::class);
    class TestModules {
        public static function enabled(string $key): bool { return $key === 'notifications'; }
    }
    require __DIR__ . '/../src/Language.php';
    require __DIR__ . '/../src/NotificationSettings.php';
    require __DIR__ . '/../src/AgentTemplates.php';
    require __DIR__ . '/../src/Preferences.php';
    require __DIR__ . '/../src/Notifications.php';
    const UPDATE = 2;
    class CommonGLPI {}
    class Preference extends CommonGLPI {}
    require __DIR__ . '/../src/PreferenceTab.php';
    function htmlescape(string $text): string { return htmlspecialchars($text); }
    class Session {
        public static function getLoginUserID(): int { return 11; }
        public static function checkLoginUser(): void {}
        public static int $message;
        public static function addMessageAfterRedirect($text, $force, $type): void { self::$message = $type; }
    }
    class Html { public static function redirect($url): void {} }
    const GLPI_ROOT = __DIR__, ERROR = 1, INFO = 2;
    class CommonITILActor { public const ASSIGN = 2; }
    class Entity { public static function getTable(): string { return 'entities'; } }
    class Plugin {
        public static function loadLang(...$args): void {}
        public static function isPluginActive(string $plugin): bool {
            check($plugin === 'superpowers', 'unexpected plugin dependency');
            return true;
        }
    }
    class Config {
        public static array $values = [];
        public static function getConfigurationValues($context, $keys = []): array { return self::$values[$context] ?? []; }
        public static function setConfigurationValues($context, $values): void { self::$values[$context] = $values; }
    }
    class NotificationSetting { public const ATTACH_NO_DOCUMENT = 0; }
    class Notification_NotificationTemplate { public const MODE_MAIL = 'mailing'; }
    class NotificationEventMailing {}
    class Profile {
        public static function haveUserRight($id, ...$args): bool { return $id === 15; }
        public static bool $available = true;
        public function find($criteria, $order): array { return self::$available ? [['id' => 7, 'name' => 'Synthetic']] : []; }
    }
    function __($text, $domain) { return $text; }
    function getEntitiesRestrictCriteria(...$args) { return []; }
    function getSonsOf($table, $id) { return [4 => 4]; }
    $TRANSLATE = new class {
        private string $locale = 'en_GB';
        public function getLocale(): string { return $this->locale; }
        public function setLocale($lang): void { $this->locale = $lang; }
    };
    $CFG_GLPI = ['root_doc' => '', 'use_notifications' => 1, 'notifications_mailing' => 1];
    $DB = new class {
        public array $rows = [];
        public array $rules = [];
        public array $entities = [['id' => 0, 'completename' => 'Root & Co'], ['id' => 4, 'completename' => 'Team']];
        public function tableExists($table): bool { return $table === 'glpi_plugin_superpowers_notification_preferences'; }
        public function listFields($table): array {
            return array_fill_keys(array_keys(Preferences::DEFAULTS), ['Default' => '0']);
        }
        public function fieldExists($table, $field): bool {
            return $this->tableExists($table) && in_array($field, [
                'id', 'users_id', 'entities_id', 'notify_new', 'notify_unassigned', 'notify_assigned', 'notify_assignment',
            ], true);
        }
        public function request($q): ArrayIterator
        {
            $user = $q['WHERE']['users_id'] ?? null;
            return new ArrayIterator(match ($q['FROM']) {
                'entities' => isset($q['WHERE']['id']) && is_array($q['WHERE']['id'])
                    ? $this->entities
                    : [['entities_id' => 0]],
                'glpi_profiles_users' => in_array($user, [11, 12, 13], true) ? [['entities_id' => 0, 'is_recursive' => 1]] : [],
                'glpi_notifications' => $this->rules,
                'glpi_notificationtemplates' => [[
                    'id' => 42, 'name' => 'Example', 'language' => '', 'subject' => 'Test',
                    'content_text' => 'Test', 'content_html' => '',
                ]],
                Preferences::TABLE => $this->rows[$user] ?? [],
            });
        }
        public function updateOrInsert($table, $fields, $where): void
        {
            foreach (array_keys($fields + $where) as $column) {
                check($this->fieldExists($table, $column), 'unknown column: ' . $column);
            }
            $this->rows[$where['users_id']][$where['entities_id']] = $fields + $where;
        }
        public function delete($table, $where): void { unset($this->rows[$where['users_id']][$where['entities_id']]); }
        public function beginTransaction(): void {}
        public function commit(): void {}
    };
    class User {
        public array $fields = [];
        public function getFromDB($id): bool { return $id > 0; }
    }
    class Ticket extends User {
        public static array $assigned = [];
        public array $input = [];
        public array $fields = ['entities_id' => 4, 'users_id_recipient' => 11];
        public function getID(): int { return 21; }
        public function isDeleted(): bool { return false; }
        public function getUsers($type): array { return self::$assigned; }
    }
    class Ticket_User {
        public function __construct(public array $fields, public array $input = []) {}
    }
    class ITILFollowup {
        public function __construct(public array $fields, public array $input = []) {}
    }
    class NotificationTargetTicket {
        public array $target = [];
        public static array $extraProfileRecipients = [];
        public function setMode($mode): self { return $this; }
        public function setEvent($event): void {}
        public function setAllowResponse($allow): void {}
        public function addForProfile($profile): void {
            foreach ([11, 12, 13, 12] as $id) { $this->addToRecipientsList(['users_id' => $id]); }
            // GLPI invokes ADD_RECIPIENT_TO_TARGET after resolving the profile.
            foreach (self::$extraProfileRecipients as $id) {
                $this->addToRecipientsList(['users_id' => $id, 'email' => $id . '+alias@example.invalid']);
            }
        }
        public function addToRecipientsList($data): void {
            $id = $data['users_id'];
            // GLPI mailing targets are keyed by normalized email, not user ID.
            $email = $data['email'] ?? $id . '@example.invalid';
            $this->target[$email] = ['users_id' => $id, 'email' => $email, 'username' => '', 'language' => 'de_DE'];
        }
        public function getSender(): array { return ['email' => 'test@example.invalid']; }
        public function getReplyTo(): array { return $this->getSender(); }
        public function getUrlBase(): string { return 'https://example.invalid'; }
        public function getSubjectPrefix(): string { return '[Ticket] '; }
        public function getMessageID(): string { return 'test'; }
    }
    class NotificationTemplate {
        public array $fields = ['itemtype' => Ticket::class];
        public static array $translations = [];
        public function getFromDB($id): bool { return $id === 42; }
        public function getByLanguage($language): array|false {
            // GLPI returns just one row, preferring an exact match to the default.
            return self::$translations[$language] ?? self::$translations[''] ?? false;
        }
        public static function process($text, $tags, $html = false): string { return strtr($text, $tags); }
    }
    class NotificationMailing {
        public static array $last = [];
        public static array $queue = [];
        public function sendNotification(array $mail): bool {
            self::$last = $mail;
            self::$queue[] = [$mail['event'], (int) $mail['to']];
            return true;
        }
    }
    function check(bool $ok, string $message): void {
        if (!$ok) { throw new RuntimeException($message); }
    }
    function expectQueue(string $event, array $users): void {
        check(NotificationMailing::$queue === array_map(fn($id) => ['agentnotifications_' . $event, $id], $users), $event);
        NotificationMailing::$queue = [];
    }
    // Reinstall over the existing preference fields, without rewriting rows.
    $existing = [12 => [4 => ['users_id' => 12, 'entities_id' => 4, 'notify_new' => 0, 'notify_unassigned' => 0,
        'notify_assigned' => 1, 'notify_assignment' => 1]]];
    $DB->rows = $existing;
    Preferences::install();
    Preferences::install();
    check($DB->rows === $existing && Preferences::all(12)[4]['notify_new'] === 0, 'preserve existing preference');
    $ticket = new Ticket();
    Notifications::added($ticket);
    expectQueue('default off', []);
    $input = ['notifications' => '1', 'agent_profiles' => ['7']];
    $DB->rules = [['id' => 8]];
    NotificationSettings::save($input);
    check(NotificationSettings::enabled('notifications') && $DB->rules === [['id' => 8]], 'native rules unchanged');
    check(isset(Config::$values['plugin:superpowers']['notifications']), 'settings context');
    Notifications::added($ticket);
    expectQueue('no implicit subscription', []);
    check(array_sum(Preferences::effective([], 4)) === 0, 'all notification types default off');
    $optIn = ['complete' => '1'] + array_fill_keys(array_keys(Preferences::DEFAULTS), '1');
    Preferences::save(13, [0 => $optIn]);
    Notifications::added($ticket);
    expectQueue('new', [13]);
    function preferenceForm(): string {
        ob_start();
        GlpiPlugin\Superpowers\PreferenceTab::displayTabContentForItem(new Preference());
        return ob_get_clean();
    }
    $form = preferenceForm();
    check(!str_contains($form, ' checked'), 'default switches off');
    check(substr_count($form, 'scope="col"') === 5 && substr_count($form, '<td ') === 8, 'entity and four switches');
    check(substr_count($form, '[complete]') === 2 && !str_contains($form, 'data-superpowers-reset'), 'row markers without reset');
    $DB->rows[11][0] = ['users_id' => 11, 'entities_id' => 0, 'notify_new' => 1] + Preferences::DEFAULTS;
    $form = preferenceForm();
    check(substr_count($form, ' checked') === 2 && !str_contains($form, '<small'), 'inherit switches without origin labels');
    check(str_contains($form, 'data-sp-presets') && substr_count($form, '1/4') === 2, 'effective totals');
    $before = $DB->rows;
    check(!Preferences::applyPreset(11, [0, 999], 'mine') && !Preferences::applyPreset(11, [], 'inbox')
        && !Preferences::applyPreset(11, [4], 'unknown') && $DB->rows === $before, 'reject invalid selections without partial edits');
    check(Preferences::applyPreset(11, ['0', '4'], 'mine'), 'apply to multiple entities');
    check(!isset(Preferences::all(11)[4]) && Preferences::effective(Preferences::all(11), 4) == ['notify_assigned' => 1, 'notify_assignment' => 1] + Preferences::DEFAULTS, 'only mine');
    check(Preferences::applyPreset(11, [4], 'off') && array_sum(Preferences::all(11)[4]) === 0, 'selected off');
    check(Preferences::applyPreset(11, [4], 'inherit') && !isset(Preferences::all(11)[4]), 'remove override');
    check(Preferences::applyPreset(11, [0], 'inbox') && Preferences::effective(Preferences::all(11), 4)['notify_unassigned'] === 1,
        'inherit inbox');
    check(Preferences::applyPreset(11, [], 'off_all') && array_sum(Preferences::effective(Preferences::all(11), 4)) === 0
        && !isset(Preferences::all(11)[4]) && Preferences::all(13)[0]['notify_new'] === 1, 'all off preserves inheritance and other users');
    $DB->rows = $before;
    $root = $DB->entities[0];
    unset($DB->entities[0]);
    $form = preferenceForm();
    check(substr_count($form, ' checked') === 1 && !str_contains($form, 'Root') && !str_contains($form, 'prefs[0]'), 'hide inaccessible source');
    $DB->entities[0] = $root;
    class InvalidPreferencesRequest extends RuntimeException {}
    class_alias(InvalidPreferencesRequest::class, Glpi\Exception\Http\BadRequestHttpException::class);
    function submitInvalidPreferences(array $post): void {
        $_SERVER['REQUEST_METHOD'] = 'POST';
        $_POST = $post;
        try {
            require __DIR__ . '/../front/preferences.php';
            throw new RuntimeException('malformed preferences accepted');
        } catch (InvalidPreferencesRequest) {
            // Expected HTTP 400.
        } finally {
            $_POST = [];
            unset($_SERVER['REQUEST_METHOD']);
        }
    }
    // PHP can truncate the fallback POST exactly after a complete row.
    submitInvalidPreferences(['prefs' => [0 => ['complete' => '1']]]);
    check($DB->rows === $before, 'truncated fallback must not save the first row');
    check(strrpos($form, 'name="complete"') > strrpos($form, '[complete]'), 'form marker follows all rows');
    submitInvalidPreferences([]);
    submitInvalidPreferences(['prefs' => '']);
    foreach ([
        ['notify_new' => ['1'], 'complete' => '1'],
        ['notify_new' => '', 'complete' => '1'],
        ['notify_new' => '1'],
        ['complete' => '1', 'inherit' => ['1']],
    ] as $invalid) {
        submitInvalidPreferences(['complete' => '1', 'prefs' => [0 => ['complete' => '1'], 4 => $invalid]]);
        submitInvalidPreferences(['inline_save' => '1', 'prefs' => [0 => $invalid]]);
        check($DB->rows === $before, 'invalid preference must not switch off notifications or partially save');
    }
    $_SERVER['REQUEST_METHOD'] = 'POST';
    class DeniedPreferencesRequest extends RuntimeException {}
    class_alias(DeniedPreferencesRequest::class, Glpi\Exception\Http\AccessDeniedHttpException::class);
    // The fallback form still contains Team after the agent has lost access to it.
    $team = $DB->entities[1];
    unset($DB->entities[1]);
    $_POST = ['complete' => '1', 'prefs' => [0 => ['complete' => '1'], 4 => $optIn]];
    try {
        require __DIR__ . '/../front/preferences.php';
        throw new RuntimeException('stale form reported success; root notify_new=' . Preferences::all(11)[0]['notify_new']);
    } catch (DeniedPreferencesRequest) {
        check($DB->rows === $before, 'stale form must not partially update the root');
    } finally {
        $DB->entities[1] = $team;
    }
    $_POST = ['complete' => '1', 'prefs' => [0 => ['complete' => '1']]];
    require __DIR__ . '/../front/preferences.php';
    check(Session::$message === INFO && array_sum(Preferences::all(11)[0]) === 0, 'unchecked switches still disable notifications');
    $DB->rows = $before;
    $_POST = [];
    unset($_SERVER['REQUEST_METHOD']);
    function submitAllOff(string $form): int {
        preg_match('/name="entity_scope" value="([^"]+)"/', $form, $scope);
        $_SERVER['REQUEST_METHOD'] = 'POST';
        $_POST = ['preset' => 'off_all', 'complete' => '1', 'entity_scope' => $scope[1] ?? ''];
        require __DIR__ . '/../front/preferences.php';
        $_POST = [];
        unset($_SERVER['REQUEST_METHOD']);
        return Session::$message;
    }
    check(submitAllOff($form) === ERROR && $DB->rows === $before, 'all off must not disable a newly available unlisted parent');
    check(submitAllOff(preferenceForm()) === INFO && array_sum(Preferences::all(11)[0]) === 0, 'all off after refreshing the list');
    unset($DB->rows[11]);
    Profile::$available = false;
    check(preferenceForm() === '', 'no settings without a selected profile');
    Preferences::save(11, [0 => $optIn]);
    check(!isset($DB->rows[11]), 'cannot save without a selected profile');
    NotificationSettings::save(['notifications' => '1']);
    check(NotificationSettings::get('agent_profiles') === '7', 'preserve unavailable profile');
    Notifications::added($ticket);
    expectQueue('unavailable profile', []);
    NotificationSettings::save(['notifications' => '1', 'templates' => array_fill_keys(array_keys(Preferences::DEFAULTS), '42')]);
    check(NotificationSettings::get('agent_profiles') === '7' && NotificationSettings::get('template_notify_new') === '42',
        'save templates without losing unavailable profiles');
    Profile::$available = true;
    NotificationSettings::loadSnapshot(['notifications' => json_encode(['notifications' => '1', 'agent_profiles' => '7,8'])]);
    NotificationSettings::save($input + ['templates' => array_fill_keys(array_keys(Preferences::DEFAULTS), '42')]);
    check(NotificationSettings::get('agent_profiles') === '7,8' && Preferences::profiles() === [7],
        'preserve missing profiles without granting access');
    // A native template can change after the module readiness check.
    $default = ['language' => '', 'subject' => 'Alert ##ticket.id##',
        'content_text' => 'Open ##ticket.url##', 'content_html' => '<p>Ticket ##ticket.id##</p>'];
    NotificationTemplate::$translations = ['' => $default, 'de_DE' => [
        'language' => 'de_DE', 'subject' => '##ticket.content##',
    ] + $default];
    Notifications::added($ticket);
    check(NotificationMailing::$last['_notificationtemplates_id'] === 42
        && NotificationMailing::$last['subject'] === '[Ticket] Alert 21'
        && NotificationMailing::$last['content_text'] === 'Open https://example.invalid/front/ticket.form.php?id=21'
        && NotificationMailing::$last['content_html'] === '<p>Ticket 21</p>',
        'unusable localized row skipped the valid default template');
    NotificationTemplate::$translations['de_DE']['subject'] = 'Hinweis ##ticket.id##';
    Notifications::added($ticket);
    check(NotificationMailing::$last['subject'] === '[Ticket] Hinweis 21', 'prefer usable translation');
    NotificationTemplate::$translations['fr_FR'] = ['language' => 'fr_FR', 'subject' => 'Nouveau ticket ##ticket.id##'] + $default;
    foreach (['fr_CA' => 'Nouveau ticket 21', 'fr_BE' => 'Nouveau ticket 21', 'nl_NL' => 'Alert 21'] as $locale => $subject) {
        $message = GlpiPlugin\Superpowers\AgentTemplates::render(42, $locale, 21, 'https://example.invalid');
        check($message['subject'] === $subject, 'template fallback for ' . $locale);
    }
    NotificationTemplate::$translations = ['' => ['subject' => '##ticket.content##'] + $default];
    Notifications::added($ticket);
    check(NotificationMailing::$last['_notificationtemplates_id'] === 0
        && NotificationMailing::$last['subject'] === '[Ticket] New ticket', 'unsafe default must use short notice');
    expectQueue('new', [13, 13, 13]);
    NotificationSettings::loadSnapshot(['notifications' => json_encode(['notifications' => '1', 'agent_profiles' => '7'])]);
    try {
        NotificationSettings::save(['notifications' => '1']);
        throw new RuntimeException('accepted clearing all valid recipients');
    } catch (InvalidArgumentException $expected) {
    }
    Preferences::save(12, [4 => ['complete' => '1', 'inherit' => '1']]);
    check(Preferences::all(12) === [], 'restore inheritance after upgrade');
    $DB->rules = [['id' => 9]];
    NotificationSettings::save($input);
    Preferences::save(11, [0 => $optIn]);
    Preferences::save(12, [0 => ['notify_unassigned' => '0'] + $optIn]);
    Preferences::save(13, [0 => ['notify_new' => '0'] + $optIn]);
    Notifications::added($ticket);
    expectQueue('new', [12]);
    $collected = clone $ticket;
    $collected->fields['users_id_recipient'] = 0;
    $_SESSION['mailcollector_user'] = '12@example.invalid';
    Notifications::added($collected);
    expectQueue('new', [11, 12]);
    $_SESSION['mailcollector_user'] = '12';
    Notifications::added($collected);
    expectQueue('new', [11]);
    unset($_SESSION['mailcollector_user']);
    check($TRANSLATE->getLocale() === 'en_GB', 'locale leaked');
    $reply = new ITILFollowup(['items_id' => 21, 'itemtype' => Ticket::class, 'users_id' => 16, 'is_private' => 0]);
    Notifications::added($reply);
    expectQueue('add_followup', [11, 13]);
    Preferences::save(12, [0 => $optIn]);
    $reply->input['_disablenotif'] = 1;
    Notifications::added($reply);
    $reply->input = [];
    $reply->fields['is_private'] = 1;
    Notifications::added($reply);
    $reply->fields['is_private'] = 0;
    foreach ([12, 15] as $internal) {
        $reply->fields['users_id'] = $internal;
        Notifications::added($reply);
    }
    expectQueue('private, internal or suppressed', []);
    $reply->fields['users_id'] = 16;
    Ticket::$assigned = [['users_id' => 12, 'use_notification' => 1], ['users_id' => 13, 'use_notification' => 0]];
    Notifications::added($reply);
    expectQueue('add_followup', [12]);
    Ticket::$assigned = [['users_id' => 13, 'use_notification' => 0]];
    Notifications::added($reply);
    expectQueue('muted assignee does not turn a reply into an unassigned broadcast', []);
    Ticket::$assigned = [['users_id' => 12, 'use_notification' => 1]];
    $CFG_GLPI['notifications_mailing'] = 0;
    Notifications::added($reply);
    Notifications::added($ticket);
    expectQueue('mailing disabled', []);
    $CFG_GLPI['notifications_mailing'] = 1;
    $DB->rows[14] = $DB->rows[12];
    NotificationTargetTicket::$extraProfileRecipients = [12];
    Notifications::added($ticket);
    check(count(NotificationMailing::$queue) === 1, 'profile hook alias queued twice: ' . json_encode(NotificationMailing::$queue));
    expectQueue('new', [12]);
    NotificationTargetTicket::$extraProfileRecipients = [14];
    Notifications::added($ticket);
    expectQueue('new', [12]);
    Ticket::$assigned = [];
    Notifications::added($reply);
    expectQueue('add_followup', [11, 12, 13]);
    NotificationTargetTicket::$extraProfileRecipients = [];
    Ticket::$assigned = [['users_id' => 14, 'use_notification' => 1]];
    Notifications::added($reply);
    expectQueue('saved opt-in without profile', []);
    Ticket::$assigned = [['users_id' => 12, 'use_notification' => 1]];
    $ticket->input = ['_users_id_assign' => [11, 12, 13]];
    Notifications::prepare($ticket);
    foreach ([11, 12, 13, 13] as $id) {
        $assignment = new Ticket_User(['type' => 2, 'tickets_id' => 21, 'users_id' => $id, 'use_notification' => 1],
            ['_from_object' => true, '_disablenotif' => true]);
        $assignment->input += $assignment->fields + ['items_id' => $id];
        Notifications::beforeActor($assignment);
        Notifications::added($assignment);
    }
    expectQueue('assign_user', [12, 13]);
    $ticket->input['_disablenotif'] = 1;
    Notifications::prepare($ticket);
    Notifications::added($assignment);
    Notifications::added($ticket);
    expectQueue('suppressed', []);
    Preferences::save(12, [0 => ['complete' => '1'], 4 => ['complete' => '1'] + array_fill_keys(array_keys(Preferences::DEFAULTS), '1'),
        99 => ['complete' => '1']]);
    check(array_keys($DB->rows[12]) === [0], 'do not freeze inherited preferences or write outside grants');
    check(array_sum(Preferences::effective(Preferences::all(12), 4)) === 0, 'all off inherited');
    Notifications::added($reply);
    expectQueue('disabled replies', []);
    Preferences::save(12, [4 => ['complete' => '1', 'notify_assigned' => '1']]);
    Notifications::added($reply);
    expectQueue('add_followup', [12]);
    Preferences::save(12, [4 => ['complete' => '1', 'inherit' => '1']]);
    Notifications::added($reply);
    NotificationSettings::save([]);
    $ticket->input = [];
    Notifications::added($ticket);
    expectQueue('reset or disabled', []);
    echo "Upgrade, settings, notification routing and inheritance passed.\n";
}
