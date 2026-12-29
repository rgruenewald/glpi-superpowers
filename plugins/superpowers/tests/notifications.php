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
        public array $parents = [4 => 0];
        public array $parentReads = [];
        public array $users = [11 => [], 12 => ['language' => 'fr_FR'], 13 => ['language' => 'de_DE'], 14 => []];
        public array $userReads = [];
        public int $preferenceReads = 0;
        public int $preferenceRows = 0;
        public array $grants = [['entities_id' => 0, 'is_recursive' => 1]];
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
            if ($q['FROM'] === User::getTable()) {
                $id = $q['WHERE']['id'] ?? null;
                check(is_int($id) && $id > 0 && $q == [
                    'SELECT' => ['id', 'language'], 'FROM' => User::getTable(), 'WHERE' => ['id' => $id], 'LIMIT' => 1,
                ], 'single assigned user projection');
                $this->userReads[] = $id;
                return new ArrayIterator(isset($this->users[$id]) ? [['id' => $id] + $this->users[$id]] : []);
            }
            $user = $q['WHERE']['users_id'] ?? null;
            if ($q['FROM'] === Preferences::TABLE) {
                ++$this->preferenceReads;
                $rows = $this->rows[$user] ?? [];
                if (isset($q['WHERE']['entities_id'])) {
                    $rows = array_filter($rows, fn($row) => in_array($row['entities_id'], $q['WHERE']['entities_id'], true));
                }
                if (isset($q['LIMIT'])) {
                    $rows = array_slice($rows, 0, $q['LIMIT']);
                }
                $this->preferenceRows += count($rows);
                if (isset($q['SELECT'])) {
                    $rows = array_map(fn($row) => array_intersect_key($row, array_flip($q['SELECT'])), $rows);
                }
                return new ArrayIterator($rows);
            }
            if ($q['FROM'] === 'entities' && !is_array($q['WHERE']['id'])) {
                $id = $q['WHERE']['id'];
                $this->parentReads[] = $id;
                return new ArrayIterator(isset($this->parents[$id]) ? [['entities_id' => $this->parents[$id]]] : []);
            }
            if ($q['FROM'] === 'entities') {
                check(($q['SELECT'] ?? null) === ['id', 'completename', 'entities_id'], 'entity projection');
                $rows = [];
                foreach ($this->entities as $row) {
                    if (in_array($row['id'], $q['WHERE']['id'], true)) {
                        $row['entities_id'] = $row['id'] === 0 ? -1 : $this->parents[$row['id']];
                        $rows[] = array_intersect_key($row, array_flip($q['SELECT']));
                    }
                }
                return new ArrayIterator($rows);
            }
            if ($q['FROM'] === 'glpi_profiles_users') {
                $grants = in_array($user, [11, 12, 13], true) ? $this->grants : [];
                if (($q['LIMIT'] ?? null) === 1) { // Queue profile existence check.
                    return new ArrayIterator(array_slice($grants, 0, 1));
                }
                check(($q['SELECT'] ?? null) === ['entities_id', 'is_recursive'], 'grant projection');
                return new ArrayIterator(array_map(fn($row) => array_intersect_key($row, array_flip($q['SELECT'])), $grants));
            }
            return new ArrayIterator(match ($q['FROM']) {
                'glpi_notifications' => $this->rules,
                'glpi_notificationtemplates' => [[
                    'id' => 42, 'name' => 'Example', 'language' => '', 'subject' => 'Test',
                    'content_text' => 'Test', 'content_html' => '',
                ]],
            });
        }
        private ?array $backup = null;
        public int $writes = 0;
        public ?Closure $onLock = null;
        public function doQuery(string $sql): array {
            check($this->backup !== null && preg_match('/^SELECT id FROM glpi_users WHERE id = ([0-9]+) FOR UPDATE$/', $sql, $m), 'lock user in transaction');
            if ($this->onLock) {
                ($this->onLock)();
                $this->onLock = null;
                $this->backup = $this->rows;
            }
            return isset($this->users[$m[1]]) ? ['id' => $m[1]] : [];
        }
        public function fetchAssoc(array $row): array { return $row; }
        public ?int $failOnWrite = null;
        public function insert($table, $row): bool {
            $key = array_intersect_key($row, ['users_id' => 1, 'entities_id' => 1]);
            check(!isset($this->rows[$key['users_id']][$key['entities_id']]) && !array_diff_key(Preferences::DEFAULTS, $row), 'complete new override');
            return $this->update($table, array_diff_key($row, $key), $key);
        }
        public function update($table, $fields, $where): bool
        {
            if (++$this->writes === $this->failOnWrite) {
                return false;
            }
            $current = $this->rows[$where['users_id']][$where['entities_id']] ?? [];
            check($fields && !array_intersect_assoc($fields, $current), 'write changed columns only');
            foreach (array_keys($fields + $where) as $column) {
                check($this->fieldExists($table, $column), 'unknown column: ' . $column);
            }
            $this->rows[$where['users_id']][$where['entities_id']] = $fields + $where + $current;
            return true;
        }
        public function delete($table, $where): void { unset($this->rows[$where['users_id']][$where['entities_id']]); }
        public function beginTransaction(): void {
            check($this->backup === null, 'no nested preference transactions');
            $this->backup = $this->rows;
        }
        public function commit(): void { $this->backup = null; }
        public function rollBack(): void { $this->rows = $this->backup; $this->backup = null; }
    };
    class User {
        public array $fields = [];
        public static function getTable(): string { return 'glpi_users'; }
        public function getFromDB($id): bool {
            throw new RuntimeException('full assigned user read: ' . $id);
        }
    }
    class Ticket extends User {
        public function getFromDB($id): bool { return $id > 0; }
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
        public static array $calls = [];
        public static ?Closure $afterAdd = null;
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
            $this->target[$email] = $data + ['email' => $email, 'username' => '', 'language' => 'de_DE'];
            self::$calls[] = $data;
            if (self::$afterAdd !== null) {
                (self::$afterAdd)($id, $this);
            }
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
        public static ?Closure $afterQueue = null;
        public function sendNotification(array $mail): bool {
            self::$last = $mail;
            self::$queue[] = [$mail['event'], (int) $mail['to']];
            if (self::$afterQueue !== null) {
                (self::$afterQueue)();
            }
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
    $DB->parentReads = [];
    $form = preferenceForm();
    check($DB->parentReads === [], 'fully visible path to root needs no individual reads');
    check(substr_count($form, ' checked') === 2 && !str_contains($form, '<small'), 'inherit switches without origin labels');
    check(str_contains($form, 'data-sp-presets') && substr_count($form, '1/4') === 2, 'effective totals');
    $before = $DB->rows;
    check(substr_count($form, 'name="original" value="0:11000,4:01000"') === 2, 'both forms carry visible state and inheritance');
    $original = [0 => '11000', 4 => '01000'];
    $new = ['complete' => '1', 'notify_new' => '1'];
    // A committed response was lost. Undo the same switch against the old baseline.
    foreach ([['complete' => '1'], $new] as $initial) {
        $baseline = [0 => isset($initial['notify_new']) ? '11000' : '10000'];
        $DB->rows[11][0]['notify_new'] = (int) isset($initial['notify_new']);
        $opposite = isset($initial['notify_new']) ? ['complete' => '1'] : $new;
        check(Preferences::save(11, [0 => $opposite], $baseline), 'first edit committed');
        $DB->rows[11][0]['notify_unassigned'] = 1;
        check(Preferences::save(11, [0 => $initial + ['edited' => ['notify_new' => '1']]], $baseline)
            && Preferences::all(11)[0]['notify_new'] === (int) isset($initial['notify_new'])
            && Preferences::all(11)[0]['notify_unassigned'] === 1, 'undo lost response without reverting another tab');
        $DB->rows = $before;
    }
    $DB->onLock = function () use ($DB) {
        $DB->rows[11][0]['notify_unassigned'] = 1; // Another tab committed while we waited.
    };
    $writes = $DB->writes;
    check(Preferences::save(11, [0 => $new + ['notify_assignment' => '1'], 4 => $new], $original)
        && $DB->writes === $writes + 1 && array_sum(Preferences::all(11)[0]) === 3 && !isset($DB->rows[11][4]),
        'merge independent switches and leave untouched inherited rows alone');
    check(Preferences::save(11, [0 => $new + ['notify_assignment' => '1']], $original)
        && $DB->writes === $writes + 1, 'same intent is idempotent');
    check(Preferences::save(11, [4 => $new + ['notify_assigned' => '1']], $original)
        && array_sum(Preferences::all(11)[4]) === 4, 'edit inherited child against latest parent');
    $merged = $DB->rows;
    check(Preferences::applyPreset(11, [0, 4], 'off', null, [0 => '11101', 4 => '01000']) === null
        && $DB->rows === $merged, 'stale bulk preset cannot partially overwrite another tab');
    check(Preferences::applyPreset(11, [4], 'inherit', null, $original) === null && $DB->rows === $merged,
        'stale inherit cannot delete a new override');
    $DB->rows = $before;
    check(Preferences::save(11, [0 => ['complete' => '1'], 4 => $new + ['notify_assignment' => '1']],
        [0 => '11000', 4 => '11000']) === null && $DB->rows === $before, 'removed override stays inherited on stale edit');
    $DB->failOnWrite = $DB->writes + 2;
    try {
        Preferences::save(11, [0 => $optIn, 4 => ['complete' => '1']], $original);
        throw new RuntimeException('partial update accepted');
    } catch (RuntimeException $error) {
        check($error->getMessage() === 'Cannot save notification preferences' && $DB->rows === $before, 'roll back first write on second failure');
    }
    $DB->failOnWrite = null;
    $DB->onLock = function () use ($DB) { $DB->grants = []; };
    $initialGrants = $DB->grants;
    check(Preferences::save(11, [0 => $optIn], $original) === false && $DB->rows === $before, 'recheck grants after lock');
    $DB->grants = $initialGrants;
    $DB->preferenceReads = 0;
    check(!Preferences::applyPreset(11, [], 'off_all', 'stale') && $DB->rows === $before, 'reject stale scope');
    check(!Preferences::applyPreset(11, [0, 999], 'mine') && !Preferences::applyPreset(11, [], 'inbox')
        && !Preferences::applyPreset(11, [4], 'unknown') && $DB->rows === $before, 'reject invalid selections without partial edits');
    check($DB->preferenceReads === 0 && !$DB->parentReads, 'reject invalid presets before reading preferences');
    $mine = ['notify_assigned' => 1, 'notify_assignment' => 1] + Preferences::DEFAULTS;
    foreach ([['4'], ['4', 4]] as $selection) {
        $DB->preferenceReads = 0;
        $DB->parentReads = [];
        check(Preferences::applyPreset(11, $selection, 'mine'), 'apply to one inheriting child');
        check($DB->preferenceReads === 1 && $DB->parentReads === [],
            'single target reads: ' . $DB->preferenceReads . ' preferences, ' . count($DB->parentReads) . ' parents');
        check(Preferences::all(11)[4] == $mine && $DB->rows[11][0] === $before[11][0], 'only child changes');
        $DB->rows = $before;
    }
    $DB->preferenceReads = 0;
    $DB->parentReads = [];
    check(Preferences::applyPreset(11, ['0'], 'mine') && $DB->preferenceReads === 1 && !$DB->parentReads
        && Preferences::all(11)[0] == $mine, 'root preset reads preferences once without a parent');
    check(Preferences::applyPreset(11, ['4'], 'mine') && !isset($DB->rows[11][4]), 'matching child stays inherited');
    $DB->rows = $before;
    $DB->parents = [4 => 6, 6 => 0];
    $hidden = ['users_id' => 11, 'entities_id' => 6] + Preferences::DEFAULTS;
    $DB->rows[11][6] = $hidden;
    check(Preferences::applyPreset(11, ['0', '4'], 'mine') && Preferences::all(11)[0] == $mine
        && Preferences::all(11)[4] == $mine && $DB->rows[11][6] === $hidden, 'hidden override breaks selected ancestry');
    $DB->parents = [4 => 0];
    $DB->rows = $before;
    check(Preferences::applyPreset(11, ['0', '4'], 'mine'), 'apply to multiple entities');
    check(!isset(Preferences::all(11)[4]) && Preferences::effective(Preferences::all(11), 4) == ['notify_assigned' => 1, 'notify_assignment' => 1] + Preferences::DEFAULTS, 'only mine');
    check(Preferences::applyPreset(11, [4], 'off') && array_sum(Preferences::all(11)[4]) === 0, 'selected off');
    check(Preferences::applyPreset(11, [4], 'inherit') && !isset(Preferences::all(11)[4]), 'remove override');
    check(Preferences::applyPreset(11, [0], 'inbox') && Preferences::effective(Preferences::all(11), 4)['notify_unassigned'] === 1,
        'inherit inbox');
    check(Preferences::applyPreset(11, [], 'off_all') && array_sum(Preferences::effective(Preferences::all(11), 4)) === 0
        && !isset(Preferences::all(11)[4]) && Preferences::all(13)[0]['notify_new'] === 1, 'all off preserves inheritance and other users');
    $DB->rows = $before;
    $grants = $DB->grants;
    $DB->grants = [['entities_id' => 0, 'is_recursive' => 0]];
    check(Preferences::entities(11) === [0 => 'Root & Co'], 'nonrecursive root excludes children');
    $DB->preferenceReads = 0;
    check(Preferences::applyPreset(11, [], 'off_all', Preferences::entityScope(11, Preferences::entities(11)))
        && $DB->preferenceReads === 1 && Preferences::all(11)[0] == Preferences::DEFAULTS, 'off_all with one target');
    $DB->rows = $before;
    Preferences::save(11, [4 => $optIn]);
    check(!Preferences::applyPreset(11, [4], 'mine') && $DB->rows === $before, 'deny child writes');
    $DB->grants = [['entities_id' => 4, 'is_recursive' => 0]];
    $root = $DB->entities[0];
    unset($DB->entities[0]);
    $form = preferenceForm();
    check(substr_count($form, ' checked') === 1 && !str_contains($form, 'Root') && !str_contains($form, 'prefs[0]'), 'hide inaccessible source');
    $DB->grants[] = ['entities_id' => 5, 'is_recursive' => 0];
    $DB->entities[] = ['id' => 5, 'completename' => 'Team B'];
    $DB->parents = [4 => 6, 5 => 6, 6 => 7, 7 => 0];
    $DB->parentReads = [];
    $form = preferenceForm();
    check(substr_count($form, ' checked') === 2 && !str_contains($form, 'prefs[0]')
        && !str_contains($form, 'prefs[6]') && !str_contains($form, 'prefs[7]'), 'inherit hidden path without listing it');
    check($DB->parentReads === [6, 7], 'shared path read once per tab');
    $DB->parentReads = [];
    check(Preferences::applyPreset(11, [4, 5], 'mine'), 'apply to siblings under hidden ancestors');
    check($DB->parentReads === [6, 7], 'selection and save share one locked hierarchy snapshot');
    check(Preferences::all(11)[4] == $mine && Preferences::all(11)[5] == $mine, 'both siblings updated');
    $DB->rows = $before;
    $DB->parents[4] = 0;
    unset($DB->parents[7]);
    check(substr_count(preferenceForm(), ' checked') === 1, 'moved child inherits root on the next render');
    $DB->parents[4] = 6;
    $DB->parentReads = [];
    check(!str_contains(preferenceForm(), ' checked'), 'missing node is not root on the next render');
    check($DB->parentReads === [6, 7], 'missing parent read once');
    $DB->parents[7] = 6;
    $DB->parentReads = [];
    check(!str_contains(preferenceForm(), ' checked'), 'cycle falls back to defaults');
    check($DB->parentReads === [6, 7], 'cycle nodes read once');
    $DB->parents = [4 => 0];
    unset($DB->entities[2]);
    $DB->entities[0] = $root;
    $DB->grants = $grants;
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
    foreach (['', '0:0000', '0:01000,0:11000', '0:0000x', '4:00000', ['0:00000']] as $invalid) {
        submitInvalidPreferences(['inline_save' => '1', 'prefs' => [0 => $optIn], 'original' => $invalid]);
    }
    foreach (['1', ['unknown' => '1'], ['notify_new' => '0'], ['notify_new' => ['1']]] as $edited) {
        submitInvalidPreferences(['inline_save' => '1', 'original' => '0:11000', 'prefs' => [0 => $optIn + ['edited' => $edited]]]);
    }
    submitInvalidPreferences(['complete' => '1', 'prefs' => [0 => $optIn]]);
    submitInvalidPreferences(['complete' => '1', 'preset' => 'mine', 'entities' => [4], 'entity_scope' => '']);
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
    $_POST = ['complete' => '1', 'original' => '0:11000,4:01000', 'prefs' => [0 => ['complete' => '1'], 4 => $optIn]];
    try {
        require __DIR__ . '/../front/preferences.php';
        throw new RuntimeException('stale form reported success; root notify_new=' . Preferences::all(11)[0]['notify_new']);
    } catch (DeniedPreferencesRequest) {
        check($DB->rows === $before, 'stale form must not partially update the root');
    } finally {
        $DB->entities[1] = $team;
    }
    $_POST = ['complete' => '1', 'original' => '0:11000,4:11000', 'prefs' => [0 => ['complete' => '1'], 4 => $optIn]];
    require __DIR__ . '/../front/preferences.php';
    check(Session::$message === ERROR && $DB->rows === $before, 'fallback reports conflict rather than saving a stale override');
    $_POST = ['complete' => '1', 'original' => '0:11000', 'prefs' => [0 => ['complete' => '1']]];
    require __DIR__ . '/../front/preferences.php';
    check(Session::$message === INFO && array_sum(Preferences::all(11)[0]) === 0, 'unchecked switches still disable notifications');
    $DB->rows = $before;
    $_POST = [];
    unset($_SERVER['REQUEST_METHOD']);
    function submitAllOff(string $form): int {
        preg_match('/name="entity_scope" value="([^"]+)"/', $form, $scope);
        $_SERVER['REQUEST_METHOD'] = 'POST';
        preg_match('/name="original" value="([^"]+)"/', $form, $original);
        $_POST = ['preset' => 'off_all', 'complete' => '1', 'entity_scope' => $scope[1] ?? '', 'original' => $original[1]];
        require __DIR__ . '/../front/preferences.php';
        $_POST = [];
        unset($_SERVER['REQUEST_METHOD']);
        return Session::$message;
    }
    check(submitAllOff($form) === ERROR && $DB->rows === $before, 'all off must not disable a newly available unlisted parent');
    $staleForm = preferenceForm();
    $DB->rows[11][0]['notify_assigned'] = 1;
    check(submitAllOff($staleForm) === ERROR && array_sum(Preferences::all(11)[0]) === 2, 'off_all reports changed switches');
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
    $DB->parents = [4 => 6, 6 => 7, 7 => 0];
    $DB->rows[12][6] = ['entities_id' => 6] + Preferences::DEFAULTS;
    $DB->rows[13][7] = ['entities_id' => 7, 'notify_new' => 1] + Preferences::DEFAULTS;
    $DB->parentReads = [];
    Notifications::added($ticket);
    expectQueue('new', [13]);
    check($DB->parentReads === [4, 6], 'shared path with per-user overrides');
    $DB->parents[6] = 0;
    $DB->parentReads = [];
    Notifications::added($ticket);
    expectQueue('new', []);
    check($DB->parentReads === [4, 6], 'fresh path on next notification');
    $saved = $DB->rows;
    foreach ([12, 13] as $user) {
        $DB->rows[$user] = [];
        for ($i = 100; $i < 600; ++$i) {
            $DB->rows[$user][$i] = ['entities_id' => $i] + Preferences::DEFAULTS;
        }
        $DB->rows[$user][0] = ['entities_id' => 0, 'notify_new' => 1] + Preferences::DEFAULTS;
    }
    $DB->rows[12][6] = ['entities_id' => 6] + Preferences::DEFAULTS;
    $DB->preferenceReads = $DB->preferenceRows = 0;
    Notifications::added($ticket);
    expectQueue('new', [13]);
    check($DB->preferenceReads <= 4 && $DB->preferenceRows <= 36, 'bounded reads including late inherited opt-out');
    $DB->rows = $saved;
    // A queue hook can move the ticket entity before the next recipient.
    $DB->rows[12][6]['notify_new'] = 1;
    $DB->rows[13][6] = $DB->rows[12][6];
    NotificationMailing::$afterQueue = static function () use ($DB): void {
        $DB->parents[4] = 0;
    };
    Notifications::added($ticket);
    expectQueue('new', [12]);
    NotificationMailing::$afterQueue = null;
    unset($DB->rows[12][6], $DB->rows[13][6], $DB->rows[13][7]);
    $DB->parents = [4 => 0];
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
    NotificationTargetTicket::$afterAdd = static function (int $id, NotificationTargetTicket $target): void {
        NotificationTargetTicket::$afterAdd = null;
        $target->addToRecipientsList(['users_id' => 13]); // Muted.
        $target->addToRecipientsList(['users_id' => 11]); // Not assigned.
    };
    Notifications::added($reply);
    expectQueue('add_followup', [12]);
    Ticket::$assigned = [['users_id' => 13, 'use_notification' => 0]];
    $DB->userReads = NotificationTargetTicket::$calls = [];
    Notifications::added($reply);
    expectQueue('muted assignee does not turn a reply into an unassigned broadcast', []);
    check(!$DB->userReads && !NotificationTargetTicket::$calls, 'muted assignment bypasses users and profiles');

    $users = $DB->users;
    Ticket::$assigned = array_map(fn($id) => ['users_id' => $id, 'use_notification' => 1], [13, 12, 11]);
    NotificationTargetTicket::$afterAdd = static function (int $id) use ($DB): void {
        if ($id === 13) {
            $DB->users[12]['language'] = 'it_IT';
        }
    };
    Notifications::added($reply);
    expectQueue('add_followup', [13, 12, 11]);
    check($DB->userReads === [13, 12, 11] && NotificationTargetTicket::$calls === [
        ['users_id' => 13, 'language' => 'de_DE'],
        ['users_id' => 12, 'language' => 'it_IT'],
        ['users_id' => 11, 'language' => ''],
    ], 'read current language after each recipient hook, defaulting to empty');

    $grants = $DB->grants;
    NotificationMailing::$afterQueue = static function () use ($DB): void {
        $DB->grants = [];
    };
    Notifications::added($reply);
    expectQueue('add_followup', [13]);
    NotificationMailing::$afterQueue = null;
    $DB->grants = $grants;
    $DB->userReads = NotificationTargetTicket::$calls = [];
    NotificationTargetTicket::$afterAdd = static function (int $id) use ($DB): void {
        if ($id === 13) {
            unset($DB->users[12]);
        }
    };
    Notifications::added($reply);
    expectQueue('add_followup', [13, 11]);
    check($DB->userReads === [13, 12, 11] && array_column(NotificationTargetTicket::$calls, 'users_id') === [13, 11],
        'skip user removed by preceding hook and continue');
    NotificationTargetTicket::$afterAdd = null;
    $DB->users = $users;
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
