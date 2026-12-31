<?php
/** Registration matrix without a GLPI installation. */
declare(strict_types=1);

namespace Glpi\Plugin {
    final class Hooks
    {
        public const ITEM_PURGE = 'item_purge';
        public const PRE_ITEM_UPDATE = 'pre_item_update';
        public const POST_PREPAREUPDATE = 'post_prepareupdate';
        public const PRE_ITEM_ADD = 'pre_item_add';
        public const ITEM_ADD = 'item_add';
        public const ADD_CSS = 'add_css';
        public const ADD_JAVASCRIPT = 'add_javascript';
        public const ADD_HEADER_TAG = 'add_header_tag';
        public const POST_INIT = 'post_init';
    }
}

namespace Glpi\Toolbox {
    final class FrontEnd {
        public static function getVersionCacheKey(string $version): string { return 'cache-' . $version; }
    }
}

namespace Glpi\UI {
    final class ThemeManager {
        public static function getInstance(): self { return new self(); }
        public function getCoreThemes(): array { return []; }
    }
}

namespace Glpi\Dashboard {
    class Dashboard {
        public static function getAll(...$args): array { return ['mini_tickets'=>'Tickets']; }
    }
    class Grid {
        public static function canViewSpecificicDashboard($key): bool { return $key === 'mini_tickets'; }
    }
}

namespace {
    require __DIR__ . '/../src/Language.php';
    require __DIR__ . '/../src/Core/Settings/SettingsSnapshot.php';
    require __DIR__ . '/../src/Core/Settings/SettingsSections.php';
    require __DIR__ . '/../src/Core/Integration/PageAssets.php';
    require __DIR__ . '/../src/Core/Access/ProfileSelection.php';
    require __DIR__ . '/../src/Core/Settings/SettingsWriter.php';
    require __DIR__ . '/../src/Navigation/NavigationSettings.php';
    use GlpiPlugin\Superpowers\Branding;
    use GlpiPlugin\Superpowers\Modules;

    use GlpiPlugin\Superpowers\SharedSearchRemoval;
    require __DIR__ . '/../src/SharedSearchRemoval.php';
    const PURGE = 8, CREATE = 4;
    function htmlescape(string $text): string { return htmlspecialchars($text); }
    function getEntitiesRestrictCriteria(...$args): array { return []; }
    require __DIR__ . '/../setup.php';
    require __DIR__ . '/../hook.php';
    require __DIR__ . '/../src/Spam/Quarantine.php';
    require __DIR__ . '/../src/Spam/Receiver.php';
    foreach (['Modules', 'WorkspaceSettings', 'TicketDetails', 'TimelineAuthors', 'TicketActivity', 'StandardFilters', 'Branding', 'Navigation', 'Board', 'Notifications', 'Preferences', 'NotificationSettings', 'AgentTemplates', 'KnowledgeSettings', 'TicketRules', 'TicketRuleSettings', 'Performance'] as $class) {
        require __DIR__ . '/../src/' . $class . '.php';
    }
    class PluginSuperpowersProactive {
        public static function canUse(int $entity): bool { return false; }
    }
    const READ = 1;
    const UPDATE = 2;
    require __DIR__ . '/../inc/config.class.php';
    function __($text, $domain) { return $text; }
    class Session {
        public static bool $readsAllTickets = false;
        public static bool $readsConfig = false;
        public static function getNewCSRFToken(): string { return 'synthetic'; }
        public static function getLoginUserID(): int { return 1; }
        public static function getCurrentInterface(): string { return 'central'; }
        public static function haveRight($key, $right): bool { return ($key === 'followup' && ITILFollowup::$visible) || ($key === 'ticket' && $right === Ticket::READALL && self::$readsAllTickets) || ($key === 'ticket' && Ticket::$record && $right === UPDATE) || ($key === 'config' && ($right === UPDATE || ($right === READ && self::$readsConfig))) || ($key === 'bookmark_public' && $right === READ && SavedSearch::$record); }
    }
    class Html {
        public static function hidden(string $name, array $options): string { return ''; }
        public static function generateMenuSession(): array { return $_SESSION['glpimenu'] ?? []; }
    }
    class SavedSearch {
        public static string $rightname = 'bookmark_public';
        public static array $record = [];
        public array $fields;
        public static function getTable(): string { return 'glpi_savedsearches'; }
        public function can(int $id, int $right): bool {
            $this->fields = self::$record;
            return $id === $this->fields['id'] && $right === PURGE;
        }
        public function delete(array $input, bool $force): bool { self::$record = []; return true; }
    }
    class Profile_User {
        public static int $profileReads = 0;
        public static array $entities = [1, '2'];
        public static function getUserEntities(int $user): array { return [1, 2, 3]; }
        public static function getEntitiesForProfileByUser(int $user, int $profile, bool $recursive): array {
            ++self::$profileReads;
            return $user === 1 && $profile === 5 && $recursive ? self::$entities : [];
        }
    }
    class User { public function getID(): int { return 12; } }
    class Entity {
        public static function getTable(): string { return 'glpi_entities'; }
        public function getID(): int { return 34; }
    }
    class ITILFollowup {
        public array|false $input = [];
        public static string $rightname = 'followup';
        public const SEEPRIVATE = 1, SEEPUBLIC = 2;
        public static bool $visible = false, $create = false;
        public function can(int $id, int $right, array &$input): bool {
            check($id === -1 && $right === CREATE && $input['itemtype'] === Ticket::class
                && $input['items_id'] === 7 && $input['is_private'] === 1, 'specific private followup CREATE check');
            return self::$create && (new Ticket())->canAddFollowups();
        }
    }
    class CommonITILActor { public const ASSIGN = 2; }
    class Ticket_User {
        public static array $rows = [];
        public static int $reads = 0;
        public function find($where, $order): array {
            check($where === ['tickets_id'=>7, 'type'=>CommonITILActor::ASSIGN] && $order === 'id', 'ordered assignments');
            ++self::$reads;
            return self::$rows[static::class] ?? [];
        }
    }
    class Group_Ticket extends Ticket_User {}
    class CommonITILObject { public const TIMELINE_ORDER_REVERSE = 'reverse', TIMELINE_ORDER_NATURAL = 'natural'; }
    class Ticket {
        public static array $record = [];
        public function getFromDB(int $id): bool {
            if ($id === 7 && self::$record) {
                $this->fields = self::$record;
                return true;
            }
            return $id === 42;
        }
        public function isDeleted(): bool { return false; }
        public function isSolved(bool $closed): bool { return false; }
        public function enforceReadonlyFields(array $input): array { return $input; }
        public function canAssignToMe(): bool { return false; }
        public static ?Closure $afterUpdate = null;
        public function update(array $input): bool {
            self::$record = $input + self::$record;
            if (self::$afterUpdate) {
                (self::$afterUpdate)();
            }
            return true;
        }
        public function getField(string $field): int { return $field === 'id' ? $this->getID() : ($field === 'entities_id' ? 1 : 0); }
        public static string $rightname = 'ticket';
        public const READALL = 1024;
        public function canAddFollowups(): bool { return true; } // Requested approver
        public static function getMergedTickets(int $id): array { return []; }
        public static function isCategoryValid(array $input): bool {
            // Category 9 accepts incidents only.
            return (int) $input['itilcategories_id'] !== 9 || (int) $input['type'] === 1;
        }
        public array $fields = [];
        public function getID(): int { return 7; }
        public function getEntityID(): int { return 1; }
        public function can(int $id, int $right): bool { return ($id === 7 || ($id === 42 && $right === READ)) && $this->getFromDB($id); }
        public static function canCreate(): bool { return true; }
        public static function canView(): bool { return true; }
    }
    class Plugin {
        public const ACTIVATED = 1;
        public static string $legacy = '';
        public function find(array $criteria): array {
            return $criteria['state'] === self::ACTIVATED && in_array(self::$legacy, $criteria['directory'], true)
                ? [['directory' => self::$legacy]] : [];
        }
        public static int $checks = 0;
        public static function isPluginActive($key): bool {
            ++self::$checks;
            return $key === 'superpowers' || $key === self::$legacy;
        }
        public static function registerClass(...$args): void {}
    }
    class SolutionType {
        public function find(array $criteria, string $order): array { return [['id' => 3, 'name' => 'Duplicate']]; }
    }
    class Profile {
        public function find(array $criteria, string $order): array {
            return ($criteria === [] || $criteria === ['interface' => 'central']) ? [['id' => 5, 'name' => 'Agent'], ['id' => 6, 'name' => 'Tech'], ['id' => 7, 'name' => 'Observer']] : [];
        }
    }
    class Config {
        public static function setConfigurationValues($context, array $values): void { self::$values = $values + self::$values; }
        public static array $values = [];
        public static int $templateDefaultReads = 0;
        public static int $brandingReads = 0;
        public static function getConfigurationValues($context, $keys = []): array {
            if (in_array('branding', $keys, true)) {
                ++self::$brandingReads;
            }
            if (in_array('agent_template_defaults', $keys, true)) {
                ++self::$templateDefaultReads;
            }
            return self::$values;
        }
    }
    $DB = new class {
        public function tableExists(string $table): bool { return $table !== 'glpi_plugin_superpowers_configs'; }
        public array $deletes = [];
        public function delete(string $table, array $where): void { $this->deletes[] = [$table, $where]; }
        public bool $transaction = false;
        public bool $locked = false;
        public int $lockAttempts = 0;
        public function getLock(string $name): bool {
            ++$this->lockAttempts;
            return !$this->locked && ($this->locked = true);
        }
        public function releaseLock(string $name): void { $this->locked = false; }
        public function beginTransaction(): void { $this->transaction = true; }
        public function commit(): void { $this->transaction = false; }
        public function rollBack(): void { $this->transaction = false; }
        public function doQuery(string $sql): void { check($this->locked && $this->transaction, 'lock before row reads'); }
        public int $entityReads = 0;
        public array $entityIds = [1,2,3];
        public array $extraSearches = [];
        public array $relations = ['glpi_tickets_users'=>[], 'glpi_groups_tickets'=>[], 'glpi_suppliers_tickets'=>[]];
        public array $relationReads = [];
        public array $collectors = [];
        public array $messages = [];
        public int $pendingReads = 0;
        public int $matchQueries = 0;
        public function request($query): array|ArrayIterator {
            $table = $query['FROM'] ?? '';
            if ($table === 'glpi_plugin_superpowers_senders') {
                return new ArrayIterator([['email'=>'sender@example.test']]);
            }
            if (is_string($table) && isset($this->relations[$table])) {
                check($query === ['FROM'=>$table, 'WHERE'=>['tickets_id'=>7], 'ORDERBY'=>'id'], 'full ordered relation rows');
                $this->relationReads[] = $table;
                return $this->relations[$table];
            }
            if (($query['FROM'] ?? '') === 'glpi_notificationtemplates') {
                return [['id'=>42, 'name'=>'Ticket', 'language'=>'', 'subject'=>'Update', 'content_text'=>'Ticket', 'content_html'=>'']];
            }
            if ($table === 'glpi_mailcollectors') { return $this->collectors; }
            if ($table === 'glpi_plugin_superpowers_spam_messages') {
                ++$this->pendingReads;
                check($query['SELECT'] === ['id'] && $query['LIMIT'] === 1, 'bounded pending check');
                foreach ($this->messages as [$collector, $state]) {
                    if (in_array($collector, $query['WHERE']['mailcollectors_id'], true)
                        && in_array($state, $query['WHERE']['state'], true)) {
                        return [['id' => 1]];
                    }
                }
                return [];
            }
            if (($query['FROM'] ?? '') === 'glpi_entities') {
                ++$this->entityReads;
                return array_map(static fn($id) => ['id'=>$id, 'name'=>"Site $id", 'completename'=>"Site $id", 'entities_id'=>0], $this->entityIds);
            }
            if (($query['FROM'] ?? '') === 'glpi_savedsearches' && $query['SELECT'] === ['id', 'query']) {
                ++$this->matchQueries;
            }
            return SavedSearch::$record ? [...$this->extraSearches, SavedSearch::$record] : [];
        }
    };
    function check(bool $valid, string $reason): void {
        if (!$valid) {
            throw new RuntimeException($reason);
        }
    }
    $receiver = GlpiPlugin\Superpowers\Spam\Receiver::class;
    $DB->collectors = [['id' => 101, 'host' => '{mail/imap}']];
    $DB->messages = [[101, 'archive'], [1, 'released']];
    check(!$receiver::pending() && !$DB->pendingReads, 'no pending lookup for native IMAP');
    foreach (range(1, 100) as $id) {
        $DB->collectors[] = ['id' => $id, 'host' => '{mail/SPIMAP/ssl}'];
    }
    check(!$receiver::pending() && $DB->pendingReads === 1, 'one lookup excludes unrelated or completed imports');
    foreach (['importing', 'delete', 'archive', 'copied', 'refused_done', 'refused_copied'] as $state) {
        $DB->pendingReads = 0;
        $DB->messages = [[100, $state]];
        check($receiver::pending() && $DB->pendingReads === 1, 'last receiver prevents disabling: ' . $state);
    }
    $DB->collectors = $DB->messages = [];
    foreach ([[], ['complete' => '1', 'module' => 'unknown', 'enabled' => '1'],
              ['complete' => '1', 'module' => 'workspace', 'enabled' => 'yes']] as $invalid) {
        try {
            Modules::save('toggle', $invalid);
            throw new RuntimeException('Invalid toggle accepted');
        } catch (InvalidArgumentException $expected) {
            check(!$DB->transaction && !Config::$values, 'rejected toggle left a transaction or settings behind');
        }
    }
    $CFG_GLPI = ['root_doc' => ''];
    $_SERVER['REQUEST_URI'] = '/front/ticket.form.php?id=42';
    $_GET = ['id' => 42];
    $_SESSION['glpiactiveprofile']['id'] = 5;
    plugin_init_superpowers();
    $base = $PLUGIN_HOOKS;
    check(array_keys($base) === ['csrf_compliant', 'secured_fields', 'config_page', 'mail_server_protocols', 'item_purge']
        && $base['secured_fields']['superpowers'] === [
            'glpi_plugin_superpowers_spam_state.signing_key', 'glpi_plugin_superpowers_spam_messages.payload',
        ]
        && array_keys($base['item_purge']['superpowers']) === [Ticket::class, User::class, ITILFollowup::class, Entity::class],
        'only administration, key rotation, transport compatibility and purge hooks on a clean install');
    $base['item_purge']['superpowers'][Ticket::class](new Ticket());
    check($DB->deletes === [
        ['glpi_plugin_superpowers_readmarks', ['tickets_id' => 7]],
        ['glpi_plugin_superpowers_senders', ['tickets_id' => 7]],
        ['glpi_plugin_superpowers_spam_sources', ['id' => 7]],
        ['glpi_plugin_superpowers_logs', ['tickets_id' => 7]],
    ], 'Ticket purge must clean up read marks, sender source and mailer logs with modules disabled');
    $_SERVER['REQUEST_URI'] = '/plugins/superpowers/front/config.php?section=navigation';
    $PLUGIN_HOOKS = [];
    plugin_init_superpowers();
    foreach (['modules', 'autosave'] as $name) {
        $file = "js/$name.js";
        $revision = hash_file('sha256', __DIR__ . '/../public/' . $file);
        check(in_array("$file?rev=$revision", $PLUGIN_HOOKS['add_javascript']['superpowers'], true), 'fresh settings script: ' . $name);
    }
    $_SERVER['REQUEST_URI'] = '/front/ticket.form.php?id=42';
    Config::$values = [
        'workspace' => '{"navigation":"1","details":"1","logo":"tickets","agent_profiles":"5"}',
        'notifications' => '{"notifications":"1","agent_profiles":"5"}',
        'agent_template_defaults' => json_encode(array_fill_keys(array_keys(GlpiPlugin\Superpowers\AgentTemplates::SUBJECTS), 42)),
        'knowledge' => '{"knowledge":"1"}',
    ];
    // A native note form may still be open when an administrator disables the mailer.
    $_POST = ['_superpowers_internal_note' => '1', '_superpowers_expected_status' => '2', 'is_private' => '1'];
    for ($mask = 0; $mask < (1 << count(Modules::KEYS)); ++$mask) {
        $active = [];
        foreach (Modules::KEYS as $bit => $key) {
            $active[$key] = (bool) ($mask & (1 << $bit));
        }
        Config::$values['modules'] = json_encode($active);
        $PLUGIN_HOOKS = [];
        Plugin::$checks = Config::$brandingReads = 0;
        $locks = $DB->lockAttempts;
        plugin_init_superpowers();
        // Incomplete legacy selections must be read again under the writer lock.
        check(Config::$brandingReads === 1 + ($DB->lockAttempts - $locks), "one branding read per settings snapshot (mask $mask)");
        check(Modules::selected()['spam'] === $active['spam'], 'independent spam selection');
        check(Plugin::$checks <= 1, 'at most one activation check without predecessors');
        $purge = $PLUGIN_HOOKS['item_purge']['superpowers'];
        $DB->deletes = [];
        $purge[User::class](new User());
        check($DB->deletes === [
            ['glpi_plugin_superpowers_readmarks', ['users_id' => 12]],
            ['glpi_plugin_superpowers_notification_preferences', ['users_id' => 12]],
        ], "User purge must remove read marks and preferences (mask $mask)");
        $DB->deletes = [];
        $purge[Entity::class](new Entity());
        check($DB->deletes === [
            ['glpi_plugin_superpowers_notification_preferences', ['entities_id' => 34]],
        ], "Entity purge must remove preferences (mask $mask)");
        check((($_SESSION['glpitimeline_order'] ?? null) === 'reverse') === $active['mailer'], 'ticket timeline follows mailer activation');
        $scripts = $PLUGIN_HOOKS['add_javascript']['superpowers'] ?? [];
        $css = $PLUGIN_HOOKS['add_css']['superpowers'] ?? [];
        check(in_array('js/logo.js', $scripts, true) === $active['navigation'], 'independent logo');
        $detailsScript = 'js/details.js';
        $editor = 'js/workspace/editor.js?rev=' . hash_file('sha256', __DIR__ . '/../public/js/workspace/editor.js');
        check(in_array($editor, $scripts, true) === $active['workspace'], 'fresh workspace action bar');
        check(in_array($detailsScript, $scripts, true) === $active['workspace'], 'workspace');
        check(in_array('js/header.js', $scripts, true) === $active['navigation'], 'global header follows navigation');
        $links = array_column(array_column($PLUGIN_HOOKS['add_header_tag']['superpowers'] ?? [], 'properties'), 'href');
        check(in_array('/plugins/superpowers/' . $detailsScript . '?v=cache-' . PLUGIN_SUPERPOWERS_VERSION, $links, true) === $active['workspace'], 'preload only enabled ticket scripts');
        $fields = '/plugins/superpowers/js/workspace/fields.js?v=cache-' . PLUGIN_SUPERPOWERS_VERSION;
        check(count(array_keys($links, $fields, true)) === (int) ($active['performance'] && $active['workspace']), 'preload only registered detail fields with performance');
        check(!str_contains(implode(',', $links), 'workspace/search.js'), 'no list preload on forms');
        check(!in_array('css/compact.css', $css, true), 'legacy appearance never overrides native table spacing');
        check(in_array('public/js/compose-dock.js', $scripts, true) === $active['mailer'], 'mailer');
        $uploads = 'public/js/compose-attachments.js';
        $revision = hash_file('sha256', __DIR__ . '/../' . $uploads);
        check(in_array("$uploads?rev=$revision", $scripts, true) === $active['mailer'], 'fresh upload client');
        check(!in_array($uploads, $scripts, true), 'no stale upload client');
        check(!in_array('css/knowledge.css', $css, true), 'no article CSS on tickets');
        $protocols = $PLUGIN_HOOKS['mail_server_protocols']['superpowers']([]);
        check(isset($protocols['spimap']) === $active['spam'] && !isset($protocols['imap']), 'opt-in IMAP');
        $beforeSpam = static fn($handler) => $active['spam'] ? (new ReflectionFunction($handler))->getStaticVariables()['previous'] : $handler;
        $callbacks = $PLUGIN_HOOKS['item_add']['superpowers'] ?? [];
        foreach ([Ticket::class, ITILFollowup::class] as $type) {
            if ($active['workspace']) {
                check(($callbacks[$type] ?? null) instanceof Closure, 'sender capture');

                $callbacks[$type] = (new ReflectionFunction($callbacks[$type]))->getStaticVariables()['previous'];
            }
            $callbacks[$type] = $beforeSpam($callbacks[$type] ?? null);
            check(!($callbacks[$type] instanceof Closure), 'no additional sender capture');
        }
        check(isset($callbacks[Ticket::class]) === $active['notifications'], 'queue');
        $guard = $PLUGIN_HOOKS['pre_item_add']['superpowers'][ITILFollowup::class] ?? null;
        $beforeUpdate = $PLUGIN_HOOKS['pre_item_update']['superpowers'][Ticket::class] ?? null;
        check(isset($PLUGIN_HOOKS['item_update']['superpowers'][Ticket::class]) === $active['rules'], 'independent ticket rules');
        $original = static function ($handler) use ($active) {
            return $active['rules'] ? (new ReflectionFunction($handler))->getStaticVariables()['previous'] : $handler;
        };
        if (!$active['mailer']) {
            $note = new ITILFollowup();
            $note->input = $_POST;
            if ($guard !== null) {
                $guard($note);
            }
            check($note->input === false, 'reject stale internal note after mailer shutdown');
            $note->input = ['content' => 'Native reply'];
            $guard($note);
            check($note->input === ['content' => 'Native reply'], 'leave native followups alone');
        } else {
            check($original($guard) === 'plugin_superpowers_force_internal_note_private', 'keep active note validation');
        }
        if ($active['mailer'] && $active['notifications']) {
            check($original($beforeUpdate) === 'plugin_superpowers_before_update', 'update collision');
            check($callbacks[ITILFollowup::class] === 'plugin_superpowers_followup_added', 'followup collision');
        }
    }
    $_POST = [];
    // Exercise the composed callbacks with isolated module spies, not just their registration shape.
    $probe = proc_open([PHP_BINARY, __DIR__ . '/fixtures/hook-order.php'], [], $pipes);
    check(is_resource($probe) && proc_close($probe) === 0, 'hook callback order');
    $interruption = new LogicException('interrupted registration');
    try {
        Modules::register(static function () use ($interruption): void {
            throw $interruption;
        });
        throw new RuntimeException('registration swallowed the exception');
    } catch (LogicException $error) {
        check($error === $interruption, 'propagate registration errors');
    }
    Plugin::$legacy = 'ticketboard';
    check(!Modules::enabled('mailer'), 'no registration snapshot after exception');
    Plugin::$legacy = '';
    check(Modules::enabled('mailer'), 'live state after conflict clears');
    $baseline = Config::$values;
    $save = static fn($section, $input) => Modules::save($section, $input + ['complete'=>'1', 'revision'=>Modules::revision()]);
    check(!Modules::selected([])['performance'], 'performance defaults off');
    $diagnosis = proc_open([PHP_BINARY, __DIR__ . '/fixtures/performance-check.php'], [], $pipes);
    check(is_resource($diagnosis) && proc_close($diagnosis) === 0, 'read-only performance checks');
    $save('toggle', ['module'=>'performance', 'enabled'=>'0']);
    check(GlpiPlugin\Superpowers\Performance::options()['idle'] === '15', 'workspace interval unchanged by default');
    foreach (['0', '16', ['60']] as $invalid) {
        try {
            $save('performance', ['idle'=>$invalid]);
            check(false, 'invalid idle interval accepted');
        } catch (InvalidArgumentException) {
        }
    }
    $save('performance', ['refresh'=>'1', 'measure'=>'1', 'idle'=>'60']);
    check(GlpiPlugin\Superpowers\Performance::options()['idle'] === '60', 'workspace interval persisted');
    check(!Modules::active('performance'), 'performance settings never activate hooks');
    try {
        $save('performance', ['measure'=>['1']]);
        throw new RuntimeException('invalid measurement flag accepted');
    } catch (InvalidArgumentException) {
    }
    $checkEditors = static function (): void {
        global $PLUGIN_HOOKS;
        $previous = $_GET;
        foreach (['workspace'=>true, 'workspace&tab=overview'=>true, 'searches'=>true, 'searches&tab=overview'=>true,
            'searches&tab=details'=>false, 'workspace&tab=profiles'=>false, 'profiles'=>false, 'performance'=>false] as $route=>$expected) {
            parse_str('section=' . $route, $_GET);
            foreach (['/plugins/superpowers/front/config.php', '/front/config.php'] as $path) {
                $PLUGIN_HOOKS = [];
                $_SERVER['REQUEST_URI'] = $path . '?section=' . $route;
                plugin_init_superpowers();
                $editor = $expected && str_contains($path, '/superpowers/');
                foreach (['add_javascript'=>'js/search-groups.js', 'add_css'=>'css/search-groups.css'] as $hook=>$asset) {
                    check(in_array($asset, $PLUGIN_HOOKS[$hook]['superpowers'] ?? [], true) === $editor, "$asset on $path: $route");
                }
            }
        }
        $_GET = $previous;
    };
    $checkEditors();
    $save('toggle', ['module'=>'performance', 'enabled'=>'1']);
    $checkEditors();
    foreach (['central.php'=>2, 'ticket.php'=>2, 'ticket.form.php'=>1, 'search.php'=>1, 'knowbaseitem.php'=>1, 'user.php'=>0] as $route=>$count) {
        $PLUGIN_HOOKS = [];
        $_SERVER['REQUEST_URI'] = '/front/' . $route;
        plugin_init_superpowers();
        $scripts = $PLUGIN_HOOKS['add_javascript']['superpowers'] ?? [];
        check(count(preg_grep('~^js/performance-~', $scripts)) === $count, 'performance assets: ' . $route);
        check(!str_contains(json_encode($PLUGIN_HOOKS), 'superpowers-timing'), 'no timing panel without config read');
    }
    Session::$readsConfig = true;
    foreach ([true, false] as $measure) {
        $save('performance', $measure ? ['measure'=>'1'] : []);
        $PLUGIN_HOOKS = [];
        $_SERVER['REQUEST_URI'] = '/front/central.php';
        plugin_init_superpowers();
        check(str_contains(json_encode($PLUGIN_HOOKS), 'superpowers-timing') === $measure, 'admin timing panel follows measurement');
        check(in_array('js/performance-timing.js', $PLUGIN_HOOKS['add_javascript']['superpowers'] ?? [], true) === $measure, 'timing script follows measurement');
    }
    Session::$readsConfig = false;
    $_SESSION['glpilanguage'] = 'de_DE';
    $plain = ['js/logo.js', 'js/branding.js', 'js/performance-timing.js'];
    $PLUGIN_HOOKS = ['add_javascript' => ['superpowers' => $plain]];
    GlpiPlugin\Superpowers\Core\Integration\PageAssets::finish(false);
    check($PLUGIN_HOOKS['add_javascript']['superpowers'] === $plain, 'no dictionary for locale-independent scripts');
    $PLUGIN_HOOKS['add_javascript']['superpowers'][] = 'js/header.js';
    GlpiPlugin\Superpowers\Core\Integration\PageAssets::finish(false);
    check(str_starts_with($PLUGIN_HOOKS['add_javascript']['superpowers'][0], 'js/locales/de.js?rev='), 'mixed pages still translate before scripts run');
    unset($_SESSION['glpilanguage']);
    $_SERVER['REQUEST_URI'] = '/front/ticket.form.php?id=42';
    Config::$values = $baseline;
    $save('toggle', ['module'=>'rules', 'enabled'=>'0']);
    $settings = ['observer'=>'wait', 'rejection'=>'close', 'protect_date'=>'1', 'date_profiles'=>['5'], 'reject_types'=>['3']];
    $save('rules', $settings);
    check(!Modules::active('rules'), 'editing rules does not activate them');
    foreach (['observer'=>'yes', 'reject_types'=>['9'], 'date_profiles'=>['abc'], 'close_types'=>'3'] as $key => $invalid) {
        $before = Config::$values;
        try {
            $save('rules', [$key => $invalid] + $settings);
            throw new RuntimeException('invalid rule accepted');
        } catch (InvalidArgumentException $expected) {
            check($before === Config::$values, 'reject invalid rules atomically');
        }
    }
    $save('toggle', ['module'=>'rules', 'enabled'=>'1']);
    check(Modules::active('rules') && GlpiPlugin\Superpowers\TicketRuleSettings::get('reject_types') === '3', 'retained rules');
    Config::$values = $baseline;
    $confirm = static function ($section, $input, $key) use ($save) {
        $before = Config::$values;
        try {
            $save($section, $input);
            throw new RuntimeException('silent shutdown: ' . $key);
        } catch (InvalidArgumentException $expected) {
            check($expected->getMessage() === 'confirm:' . $key && Config::$values === $before, 'confirm before writing ' . $key);
        }
        $save($section, $input + ['confirm_disable'=>$key]);
    };
    $enable = static fn($module) => $save('toggle', ['module'=>$module, 'enabled'=>'1']);
    Config::$values = $baseline;
    foreach (['workspace'=>'details', 'interface'=>'navigation', 'knowledge'=>'knowledge', 'mailer'=>'mailer'] as $key=>$feature) {
        Config::$values = $baseline;
        if ($key === 'interface') {
            Config::$values['workspace'] = '{"layout_saved":"1","navigation":"1","profiles_navigation":"5","details":"1","profiles_details":"5"}';
        }
        $confirm('audience', ['feature'=>$feature, 'profiles'=>[]], $key);
        check(!Modules::selected()[$key] && !Modules::enabled($key), 'last function stops module: ' . $key);
        check(Modules::selected()['notifications'], 'unrelated modules stay on');
        try {
            $enable($key);
            throw new RuntimeException('incomplete activation: ' . $key);
        } catch (InvalidArgumentException $expected) {
            check($expected->getMessage() === 'incomplete', 'explain activation refusal');
        }
        $save('audience', ['feature'=>$feature, 'profiles'=>['5']]);
        check(!Modules::selected()[$key], 'profiles alone do not enable ' . $key);
        match ($feature) {
            'navigation' => $save('layout', ['menu_source'=>'custom', 'header_mode'=>'compact']),
            'details' => $save('details', ['details'=>'1']),
            'knowledge' => $save('knowledge', ['article_view'=>'1']),
            default => null,
        };
        check(Modules::selected()[$key] === ($key !== 'mailer'), 'explicit feature activates ' . $key);
        $enable($key);
        check(Modules::active($key), 'explicit reactivation');
    }
    Config::$values = $baseline;
    Config::$values['workspace'] = '{"navigation":"1","agent_profiles":"5","overview":"0","details":"0","profiles_overview":""}';
    Config::$values['modules'] = '{}';
    $before = Modules::selected();
    $mini = 'default_dashboard_mini_ticket';
    Config::$values[$mini] = 'disabled';
    $save('overview', ['overview'=>'0', 'show_mini'=>'1', 'original_default'=>'disabled']);
    check(Modules::active('workspace') && Config::$values[$mini] === 'mini_tickets', 'mini dashboard alone activates workspace');
    $save('toggle', ['module'=>'workspace', 'enabled'=>'0']);
    check(!Modules::active('workspace') && Config::$values[$mini] === 'mini_tickets', 'manual shutdown preserves GLPI dashboard');
    $enable('workspace');
    $confirm('overview', ['overview'=>'0', 'show_mini'=>'0', 'original_default'=>'mini_tickets'], 'workspace');
    check(!Modules::active('workspace') && Config::$values[$mini] === 'disabled', 'confirmed shutdown disables last feature');
    $save('overview', ['overview'=>'1', 'setup_profiles'=>['overview'=>['5']]]);
    check(Modules::selected() === array_replace($before, ['workspace'=>true]) && Modules::active('workspace'), 'first view and profile activate only workspace');
    $save('overview', ['overview'=>'1', 'show_mini'=>'1', 'original_default'=>'disabled']);
    $save('overview', ['overview'=>'0', 'show_mini'=>'1', 'original_default'=>'mini_tickets']);
    check(Modules::active('workspace'), 'dashboard keeps workspace active without views');
    $save('overview', ['overview'=>'1', 'show_mini'=>'0', 'original_default'=>'mini_tickets']);
    check(Modules::active('workspace'), 'overview replaces dashboard without shutdown');
    $save('toggle', ['module'=>'workspace', 'enabled'=>'0']);
    $save('overview', ['overview'=>'1', 'show_mini'=>'0']);
    check(!Modules::selected()['workspace'], 'editing an existing view respects manual shutdown');
    $save('details', ['details'=>'1', 'setup_profiles'=>['details'=>['5']]]);
    check(Modules::active('workspace'), 'turning on another view activates workspace');
    foreach (['navigation','landing','logo','overview','details'] as $feature) {
        Config::$values = $baseline;
        Config::$values['workspace'] = '{"navigation":"1","landing":"1","logo":"tickets","start_saved":"1","layout_saved":"1","overview":"1","details":"1","agent_profiles":"5"}';
        $save('audience', ['feature'=>$feature,'profiles'=>['5']]);
        $confirm('audience', ['feature'=>$feature,'profiles'=>[]], 'feature:' . $feature);
        check(Modules::active('navigation') && Modules::active('workspace'), 'feature reset only: ' . $feature);
        check(GlpiPlugin\Superpowers\WorkspaceSettings::get($feature) === ($feature === 'logo' ? 'default' : '0'), 'reset to standard: ' . $feature);
    }
    Config::$values = $baseline;
    $confirm('audience', ['feature'=>'navigation', 'profiles'=>[]], 'feature:navigation');
    check(Modules::selected()['notifications'], 'unrelated modules stay on');
    check(Config::$values['workspace'] !== $baseline['workspace'], 'feature reset is persisted');
    $save('audience', ['feature'=>'navigation', 'profiles'=>['5']]);
    check(GlpiPlugin\Superpowers\WorkspaceSettings::effective('navigation') !== '1', 'feature remains off until explicitly enabled');
    Config::$values = $baseline;
    $save('audience', ['feature'=>'landing', 'profiles'=>[], 'confirm_disable'=>'feature:landing']);
    $save('start', ['landing'=>'1', 'setup_profiles'=>['landing'=>['5']]]);
    check(Modules::active('navigation') && GlpiPlugin\Superpowers\WorkspaceSettings::allows('landing')
        && GlpiPlugin\Superpowers\WorkspaceSettings::effective('landing') === '1', 'first profile and landing page saved together');
    foreach (['mailer'=>['5'], 'landing'=>['999']] as $feature=>$profiles) {
        $before = Config::$values;
        try {
            $save('start', ['landing'=>'1', 'setup_profiles'=>[$feature=>$profiles]]);
            throw new RuntimeException('invalid setup profile accepted');
        } catch (InvalidArgumentException $expected) {
            check($before === Config::$values, 'reject cross-module or unknown profiles');
        }
    }
    Config::$values = $baseline;
    $save('overview', ['overview'=>'1']);
    $save('details', ['details'=>'0']);
    check(Modules::active('workspace'), 'remaining valid view needs no confirmation');
    $confirm('overview', ['overview'=>'0'], 'workspace');
    Config::$values = $baseline;
    Config::$values['workspace'] = '{"navigation":"1","layout_saved":"1","profiles_navigation":"5","details":"1","profiles_details":"5"}';
    Config::$values['branding'] = '{"shape":"rectangle","image":"","light":"default","dark":"default","light_colors":{"text":"#111111"}}';
    $confirm('layout', ['menu_source'=>'standard', 'header_mode'=>'compact'], 'interface');
    check(!Modules::active('navigation'), 'unused colors do not keep navigation active');
    try {
        $enable('interface');
        throw new RuntimeException('default branding counted as active');
    } catch (InvalidArgumentException $expected) {
        check($expected->getMessage() === 'incomplete', 'default branding cannot enable the module');
    }
    $save('branding', ['shape'=>'circle', 'logo_action'=>'keep', 'light'=>'default', 'dark'=>'default']);
    check(Modules::active('navigation'), 'first custom branding activates interface');
    $save('toggle', ['module'=>'interface', 'enabled'=>'0']);
    $save('start', ['landing'=>'1', 'setup_profiles'=>['landing'=>['5']]]);
    check(Modules::active('navigation'), 'enabling landing activates interface');
    foreach (['image'=>'logo', 'shape'=>'rounded', 'light'=>'custom', 'dark'=>'sp-monokai'] as $field=>$value) {
        Config::$values['branding'] = json_encode([$field=>$value] + ['shape'=>'rectangle']);
        $enable('interface');
        check(Modules::active('navigation'), 'active branding: ' . $field);
    }
    Config::$values = $baseline;
    $confirm('knowledge', ['article_view'=>'0'], 'knowledge');
    check(!Modules::active('knowledge'), 'native articles turn off the reading module');
    $confirm('details', ['details'=>'0'], 'workspace');
    check(!Modules::selected()['workspace'], 'no view disables workspace');
    Config::$values = $baseline;
    $confirm('notifications', ['recipients'=>[]], 'notifications');
    check(!Modules::active('notifications') && Modules::active('workspace'), 'last recipient removed');
    Config::$values = $baseline;
    Config::$values['notifications'] = '{"notifications":"1","agent_profiles":"5","template_notify_new":"99"}';
    check(!Modules::active('notifications'), 'invalid template blocks queue');
    Config::$values = $baseline;
    Config::$values['notifications'] = '{"notifications":"1","agent_profiles":[5]}';
    check(!Modules::active('notifications') && Modules::active('workspace'), 'invalid recipient list blocks only notifications');
    Config::$values = $baseline;
    Config::$values['workspace'] = '{"details":true,"profiles_details":"5"}';
    check(!Modules::active('workspace') && Modules::active('mailer'), 'non-string switch does not enable a view');
    Config::$values = $baseline;
    Config::$values['workspace'] = '{"overview":"1","profiles_mailer":[5],"agent_profiles":"5"}';
    check(!Modules::active('mailer') && Modules::active('workspace'), 'malformed explicit audience is not unrestricted');
    check(!Modules::selected()['mailer'], 'invalid audience shutdown persisted');
    Config::$values = $baseline;
    Config::$values['workspace'] = '{"details":"1","agent_profiles":5}';
    check(!Modules::active('workspace'), 'invalid legacy audience blocks details');
    Config::$values = $baseline;
    Config::$values['agent_template_defaults'] = '42';
    check(!Modules::active('notifications') && Modules::active('workspace'), 'scalar template defaults block only notifications');
    Config::$values = $baseline;
    Config::$values['workspace'] = '{"logo":"tickets","overview":"1","profiles_overview":"5,999","details":"1","profiles_details":"5"}';
    $confirm('audience', ['feature'=>'overview', 'profiles'=>[]], 'feature:overview');
    check(Modules::active('workspace') && GlpiPlugin\Superpowers\WorkspaceSettings::get('overview') === '0', 'orphaned profile must not prevent reset');
    Config::$values['workspace'] = '{"overview":"1","profiles_overview":"999","details":"1","profiles_details":"5"}';
    Modules::register(static function ($active) {
        check(!$active['workspace'] && $active['mailer'], 'missing overview profile stops entire workspace only');
    });
    check(!Modules::selected()['workspace'], 'external invalidation persisted');
    Config::$values = $baseline;
    Modules::formSnapshot();
    $defaults = ['shape' => 'rectangle', 'logo_action' => 'keep', 'light' => 'default', 'dark' => 'default'];
    $custom = ['light' => 'custom', 'shape' => 'circle', 'light_colors' => array_fill_keys(['menu','text','primary','accent','background'], '#123456')] + $defaults;
    $revision = Modules::revision();
    Modules::save('branding', $custom + ['complete'=>'1', 'revision'=>$revision]);
    check(Modules::revision() !== $revision, 'branding participates in revision');
    check(Branding::read()['light_colors']['menu'] === '#123456', 'custom colors persisted');
    foreach ([['light_colors'=>[]], ['light'=>'other'], ['shape'=>'bad'], ['logo_action'=>'replace', 'logo_png'=>'AAAA'], ['light_colors'=>['menu'=>'bad'] + $custom['light_colors']]] as $invalid) {
        try {
            Branding::save($invalid + $custom);
            throw new RuntimeException('invalid branding accepted');
        } catch (InvalidArgumentException $expected) {
            check($expected->getMessage() === 'branding' || $expected->getMessage() === 'image', 'invalid branding rejected');
        }
    }
    Branding::save(['light'=>'sp-github', 'dark'=>'sp-dracula'] + $defaults);
    check(Branding::read()['light'] === 'sp-github' && Branding::read()['light_colors']['menu'] === '#123456', 'preset preserves custom colors');
    $appearance = Branding::appearance();
    check($appearance['light'] === 'custom' && $appearance['light_colors']['menu'] === '#24292f', 'light preset resolved');
    check($appearance['dark'] === 'custom' && $appearance['dark_colors']['primary'] === '#bd93f9', 'dark preset resolved');
    try {
        Branding::save(['light'=>'sp-dracula'] + $defaults);
        throw new RuntimeException('dark preset accepted for light mode');
    } catch (InvalidArgumentException $expected) {
        check(Branding::read()['light'] === 'sp-github', 'wrong mode rejected');
    }
    Branding::save(['reset_branding'=>'1']);
    check(Branding::read() === [], 'clear overrides');
    $workspace = \GlpiPlugin\Superpowers\WorkspaceSettings::class;
    check($workspace::allows('landing') && $workspace::allows('details'), 'legacy profile inherited independently');
    check(count($workspace::shortcuts()) === 4, 'default shortcuts');
    $computer = 'm' . hash('fnv1a64', '/front/computer.php');
    $_SESSION['glpimenu'] = [['content' => [['page' => '/front/computer.php']]]];
    $workspace::save('layout', ['menu_source' => 'custom', 'header_mode' => 'expanded', 'menu_items' => "help,$computer,tickets"]);
    check($workspace::shortcuts() === ['help', $computer, 'tickets'], 'menu order');
    $_SESSION['glpimenu'] = [];
    $workspace::save('layout', ['menu_source' => 'standard', 'header_mode' => 'expanded', 'menu_items' => '']);
    check($workspace::headerMode() === 'standard' && $workspace::get('compact_header') === '0', 'native keeps density');
    check(count($workspace::shortcuts()) === 3, 'native keeps menu');
    foreach (['tickets,tickets', 'https://example.com', 'm0000000000000000', 'tickets', ['help']] as $invalid) {
        try {
            $workspace::save('layout', ['menu_source' => 'custom', 'header_mode' => 'compact', 'menu_items' => $invalid]);
            throw new RuntimeException('invalid menu accepted');
        } catch (InvalidArgumentException $expected) {
            check(count($workspace::shortcuts()) === 3, 'invalid menu unchanged');
        }
    }
    $_SESSION['glpimenu'] = [['content' => [['page' => '/front/computer.php']]]];
    $workspace::save('layout', ['menu_source' => 'custom', 'header_mode' => 'compact', 'menu_items' => '']);
    check($workspace::shortcuts() === [], 'empty menu');
    $workspace::save('layout', ['edit_shortcuts' => '1', 'shortcuts' => ['tickets', 'help']]);
    foreach (['compact' => ['1','1'], 'standard' => ['0','0'], 'expanded' => ['1','0']] as $mode => $flags) {
        $workspace::save('layout', ['header_mode' => $mode]);
        check([$workspace::get('navigation'), $workspace::get('compact_header')] === $flags, 'mode ' . $mode);
        check($workspace::headerMode() === $mode, 'read mode ' . $mode);
        check($workspace::allows('navigation'), 'profile retained');
    }
    try {
        $workspace::save('layout', ['header_mode' => 'bad']);
        throw new RuntimeException('invalid mode saved');
    } catch (InvalidArgumentException $expected) {
        check($workspace::headerMode() === 'expanded', 'invalid mode rejected');
    }
    $workspace::save('layout', ['compact_header' => '0']);
    check(array_values($workspace::shortcuts()) === ['tickets', 'help'], 'old forms preserve choices');
    try {
        $workspace::save('layout', ['edit_shortcuts' => '1', 'shortcuts' => ['invalid']]);
        throw new RuntimeException('invalid shortcut saved');
    } catch (InvalidArgumentException $expected) {
        check(count($workspace::shortcuts()) === 2, 'invalid shortcuts rejected');
    }
    $workspace::save('layout', ['edit_shortcuts' => '1']);
    check($workspace::shortcuts() === [], 'only more sections');
    check($workspace::get('compact_header') === '0', 'layout can disable compact header');
    $workspace::save('layout', []);
    $workspace::save('overview', ['compact_header' => '1']);
    check($workspace::get('compact_header') === '0', 'missing layout value and stale overview preserve header');
    $workspace::save('layout', ['compact_header' => '1']);
    check($workspace::get('compact_header') === '1', 'layout can restore compact header');
    $revision = Modules::revision();
    $workspace::save('audience', ['feature' => 'details', 'profiles' => ['7']]);
    check($workspace::allows('landing') && !$workspace::allows('details'), 'details do not change landing');
    try {
        Modules::save('details', ['revision' => $revision, 'complete' => '1']);
        throw new RuntimeException('stale form accepted');
    } catch (InvalidArgumentException $expected) {
        check($expected->getMessage() === 'stale', 'stale write rejected');
    }
    foreach (['overview', 'mailer', 'knowledge', 'logo'] as $feature) {
        check($workspace::allows($feature), 'unrestricted by default');
        $workspace::save('audience', ['feature' => $feature, 'profiles' => []]);
        check(!$workspace::allows($feature), 'empty audience denies access');
    }
    check(!$DB->locked, 'released lock after stale request');
    try {
        Modules::save('audience', ['feature'=>'mailer', 'profiles'=>['5'], 'complete'=>'1']);
        throw new RuntimeException('missing revision accepted');
    } catch (InvalidArgumentException $expected) {
        check($expected->getMessage() === 'stale', 'revision required without JS');
    }
    foreach (['layout'=>['page_layout','vertical','horizontal'], 'overview'=>['default_dashboard_mini_ticket','disabled','mini_tickets']] as $tab => [$key,$original,$changed]) {
        Config::$values[$key] = $changed;
        try {
            Modules::save($tab, ['complete'=>'1','revision'=>Modules::revision(),'original_default'=>$original,$key=>$original]);
            throw new RuntimeException('stale GLPI default accepted');
        } catch (InvalidArgumentException $expected) {
            check($expected->getMessage() === 'default' && Config::$values[$key] === $changed, 'unrelated save preserves changed default');
        }
    }
    $write = ['feature'=>'mailer', 'profiles'=>['5'], 'complete'=>'1', 'revision'=>Modules::revision()];
    $before = Config::$values;
    $attempts = $DB->lockAttempts;
    $DB->locked = true;
    try {
        Modules::save('audience', $write);
        throw new RuntimeException('concurrent write accepted');
    } catch (InvalidArgumentException $expected) {
        check($expected->getMessage() === 'stale' && $DB->locked && !$DB->transaction, 'competing writer rejected');
    }
    check($DB->lockAttempts === $attempts + 1 && Config::$values === $before, 'competing writer attempted lock without changing settings');
    $DB->locked = false;
    $current = json_decode(Config::$values['workspace'], true);
    $current['profiles_details'] = '5';
    $current['profiles_mailer'] = '6'; // Valid for another profile only.
    Config::$values['workspace'] = json_encode($current);
    $enable('mailer');
    $snapshot = Modules::formSnapshot();
    check($workspace::allows('details') && $snapshot['revision'] === Modules::revision(), 'rendered profiles match revision, not cached registration');
    Modules::save('audience', ['feature'=>'logo', 'profiles'=>[], 'confirm_disable'=>'feature:logo', 'complete'=>'1', 'revision'=>Modules::revision()]);
    check($workspace::allows('details') && !$DB->locked, 'read current profiles under lock');
    check(!Modules::enabled('mailer') && Modules::active('mailer'), 'mailer administration survives exclusion');
    $PLUGIN_HOOKS = [];
    plugin_init_superpowers();
    check(($PLUGIN_HOOKS['post_init']['superpowers'] ?? '') === 'plugin_superpowers_register_log_tab', 'history without composition');
    check(!isset($PLUGIN_HOOKS['timeline_actions']) && isset($PLUGIN_HOOKS['item_add']['superpowers'][Ticket::class]), 'queue independent of mailer audience');
    $workspace::save('audience', ['feature' => 'mailer', 'profiles' => ['5']]);
    // A settings change by one administrator cannot clear another user's session.
    $agent = ['superpowers_creation_menu' => true, 'glpimenu' => ['exclusive']];
    $_SESSION = ['glpimenu' => ['native']];
    $enabled = Config::$values['modules'];
    Config::$values['modules'] = '{}';
    plugin_init_superpowers();
    check($_SESSION['glpimenu'] === ['native'], 'native menu retained');
    $_SESSION = $agent;
    plugin_init_superpowers();
    check($_SESSION === [], 'cached exclusive menu cleared on next agent request');
    $_SESSION = ['glpitimeline_order' => 'reverse', 'superpowers_timeline' => ['original' => 'natural', 'applied' => 'reverse']];
    plugin_init_superpowers();
    check($_SESSION === ['glpitimeline_order' => 'natural'], 'restore native order after deactivation');
    $_SESSION['glpimenu']['helpdesk']['content']['pluginsuperpowersproactive'] = ['page' => 'new.php'];
    plugin_init_superpowers();
    check(!isset($_SESSION['glpimenu']), 'standard mail menu cleared on next agent request');
    $agent += ['glpitimeline_order' => 'reverse', 'superpowers_timeline' => ['original' => null, 'applied' => 'reverse']];
    Config::$values['modules'] = $enabled;
    foreach (['ticketmailer','agentnotifications','ticketworkspace','knowledgebase','ticketboard'] as $old) {
        Plugin::$legacy = $old;
        $_SESSION = $agent;
        $PLUGIN_HOOKS = [];
        plugin_init_superpowers();
        check($_SESSION === [], 'cached menu cleared on conflict');
        check($PLUGIN_HOOKS === $base && !Modules::enabled('mailer'), 'legacy overlap: ' . $old);
    }
    GlpiPlugin\Superpowers\WorkspaceSettings::save(['overview' => '1', 'compact_header' => '0']);
    GlpiPlugin\Superpowers\WorkspaceSettings::save(['overview' => '1']);
    check(GlpiPlugin\Superpowers\WorkspaceSettings::get('compact_header') === '0', 'preserve disabled compact header');
    GlpiPlugin\Superpowers\WorkspaceSettings::save(['overview' => '1', 'compact_header' => '1']);
    check(GlpiPlugin\Superpowers\WorkspaceSettings::get('compact_header') === '1', 'enable compact header');
    check(GlpiPlugin\Superpowers\WorkspaceSettings::get('sidebar_width') === '1', 'default width preference');
    GlpiPlugin\Superpowers\WorkspaceSettings::save(['sidebar_filter' => 'never', 'sidebar_tabs' => '1']);
    GlpiPlugin\Superpowers\WorkspaceSettings::save(['overview' => '1']);
    $settings = json_decode(Config::$values['workspace'], true, flags: JSON_THROW_ON_ERROR);
    check($settings['sidebar_filter'] === 'never' && $settings['sidebar_tabs'] === '1'
        && $settings['sidebar_width'] === '0', 'preserve omitted sidebar settings');
    try {
        GlpiPlugin\Superpowers\WorkspaceSettings::save(['sidebar_filter' => 'invalid']);
        throw new RuntimeException('invalid sidebar mode accepted');
    } catch (InvalidArgumentException) {
        check(GlpiPlugin\Superpowers\WorkspaceSettings::get('sidebar_filter') === 'never', 'keep previous mode');
    }
    check(GlpiPlugin\Superpowers\WorkspaceSettings::get('transfer_profiles') === '', 'no transfer by default');
    GlpiPlugin\Superpowers\WorkspaceSettings::save(['transfer_present' => '1', 'transfer_profiles' => ['6']]);
    GlpiPlugin\Superpowers\WorkspaceSettings::save(['overview' => '1']);
    check(GlpiPlugin\Superpowers\WorkspaceSettings::get('transfer_profiles') === '6', 'preserve omitted transfer profiles');
    try {
        GlpiPlugin\Superpowers\WorkspaceSettings::save(['transfer_present' => '1', 'transfer_profiles' => ['1']]);
        throw new RuntimeException('non-central transfer profile accepted');
    } catch (InvalidArgumentException) {
        check(GlpiPlugin\Superpowers\WorkspaceSettings::get('transfer_profiles') === '6', 'reject non-central transfer');
    }
    GlpiPlugin\Superpowers\WorkspaceSettings::save(['transfer_present' => '1']);
    check(GlpiPlugin\Superpowers\WorkspaceSettings::get('transfer_profiles') === '', 'revoke transfer');
    $details = GlpiPlugin\Superpowers\TicketDetails::class;
    $changes = new ReflectionMethod($details, 'changes');
    $incident = new Ticket();
    $incident->fields = ['type' => 1, 'itilcategories_id' => 9, 'entities_id' => 0];
    try {
        $changes->invoke(null, $incident, ['type' => '2']);
        throw new RuntimeException('Type-only autosave accepted an incident-only category for a request');
    } catch (DomainException $e) {
        check($e->getMessage() === 'field', 'reject category incompatible with new type');
    }
    $change = ['type' => '2', 'itilcategories_id' => '0'];
    check($changes->invoke(null, $incident, $change) === ['id' => 7] + $change, 'allow clearing category with type change');
    check($details::features() === $details::FEATURES, 'default features for existing installations');
    GlpiPlugin\Superpowers\WorkspaceSettings::save(['detail_features' => ['title' => '0', 'logs' => '1']]);
    GlpiPlugin\Superpowers\WorkspaceSettings::save(['detail_features' => ['agenda' => '0']]);
    GlpiPlugin\Superpowers\WorkspaceSettings::save([]);
    check(!$details::features()['title'] && !$details::features()['agenda'] && $details::features()['logs']
        && $details::features()['private_task'], 'partial detail settings');
    foreach ([['agenda' => 'false'], ['extra' => '1'], 'bad'] as $bad) {
        try {
            $details::validateFeatures($bad);
            check(false, 'invalid detail switch');
        } catch (InvalidArgumentException $e) {
            check($e->getMessage() === 'detail_features', 'detail switch error');
        }
    }
    $layout = GlpiPlugin\Superpowers\TicketDetails::LAYOUT;
    $layout['groups'] = array_reverse($layout['groups'], true);
    $layout['groups']['items'] = 'hide';
    $layout['fields']['date'] = 'show';
    GlpiPlugin\Superpowers\WorkspaceSettings::save(['detail_layout' => json_encode($layout)]);
    GlpiPlugin\Superpowers\WorkspaceSettings::save([]);
    check(GlpiPlugin\Superpowers\TicketDetails::layout() === $layout + ['actions' => GlpiPlugin\Superpowers\TicketDetails::ACTIONS], 'preserve detail layout');
    $layout['actions'] = GlpiPlugin\Superpowers\TicketDetails::ACTIONS;
    $layout['actions']['document'] = 'hide';
    $layout['actions']['task'] = 'menu';
    GlpiPlugin\Superpowers\WorkspaceSettings::save(['detail_layout' => json_encode($layout)]);
    check(GlpiPlugin\Superpowers\TicketDetails::layout() === $layout, 'action settings');
    $layout['fields']['status'] = 'closed';
    try {
        GlpiPlugin\Superpowers\WorkspaceSettings::save(['detail_layout' => json_encode($layout)]);
        throw new RuntimeException('invalid field mode accepted');
    } catch (InvalidArgumentException $expected) {
        check($expected->getMessage() === 'detail_layout', 'invalid field mode');
    }
    Plugin::$legacy = '';
    $save = static fn(string $section, array $input) => Modules::save($section, $input + ['complete'=>'1', 'revision'=>Modules::revision()]);
    $layout['fields']['status'] = 'show';
    $save('details', ['details'=>'1', 'detail_features'=>['title'=>'1'], 'detail_layout'=>json_encode($layout),
        'transfer_present'=>'1', 'transfer_profiles'=>['6']]);
    $standards = GlpiPlugin\Superpowers\StandardFilters::settings('');
    check(Modules::active('workspace'), 'valid details activate workspace before overview edit');
    $save('toggle', ['module'=>'workspace', 'enabled'=>'0']);
    $standards['free']['enabled'] = true;
    $save('overview', ['overview'=>'1', 'standards'=>json_encode($standards), 'searches'=>'{"groups":[]}',
        'transfer_present'=>'1', 'detail_features'=>['title'=>'0']]);
    check(!Modules::selected()['workspace'], 'missing overview profiles prevent activation');
    check($details::features()['title'] && $details::layout() === $layout && $workspace::get('transfer_profiles') === '6',
        'overview cannot change details, layout or transfer rights');
    check($workspace::audience('details') === ['5'] && $workspace::audience('overview') === [], 'per-feature rights survive legacy and section saves');
    check(json_decode($workspace::get('standards'), true)['free']['enabled'], 'overview saves standard filters');
    foreach (['{"landing":42}', '{"groups":[{"label":"Invisible","ids":[42]}]}'] as $raw) {
        try {
            $save('overview', ['overview'=>'1', 'searches'=>$raw]);
            throw new RuntimeException('overview accepted landing or inaccessible search');
        } catch (InvalidArgumentException $expected) {
            check($workspace::get('searches') === '{"groups":[]}', 'invalid overview edit leaves groups unchanged');
        }
    }
    SavedSearch::$record = ['id'=>42, 'name'=>'Original', 'query'=>'q=first'];
    $before = SharedSearchRemoval::assignments();
    $token = SharedSearchRemoval::choices()[42];
    $assigned = ['workspace'=>json_encode(['searches'=>'{"groups":[{"label":"Team","ids":[42]}]}'])];
    $searchConfig = ['landing' => 42, 'groups' => [['label' => 'Team', 'ids' => [42]]]];
    foreach ([
        [[], []],
        [['searches' => '{'], []],
        [['searches' => 'false'], []],
        [['searches' => json_encode($searchConfig)], $searchConfig],
    ] as [$snapshot, $expectedSearches]) {
        $workspace::loadSnapshot(['workspace' => json_encode($snapshot)]);
        check($workspace::storedSearches() === $expectedSearches, 'read stored workspace searches');
        check(GlpiPlugin\Superpowers\Navigation::searches() === $expectedSearches, 'read stored searches without changing landing or groups');
    }
    // Changing only the landing page must not inflate valid UTF-8 search groups past the size limit.
    $groups = [];
    for ($id = 1; $id <= 50; ++$id) {
        $groups[] = ['label' => str_repeat('ü', 42) . $id, 'ids' => [$id]];
    }
    $stored = $workspace::searches(json_encode(['groups' => $groups, 'landing' => 42], JSON_UNESCAPED_UNICODE));
    $workspace::loadSnapshot(['workspace' => json_encode(['searches' => $stored])]);
    $start = [];
    GlpiPlugin\Superpowers\Navigation\NavigationSettings::apply('start', $start, ['landing' => '1', 'landing_id' => '0']);
    check(json_decode($start['searches'], true) === ['groups' => $groups, 'landing' => 0], 'reset landing without changing UTF-8 groups');
    $workspace::loadSnapshot($assigned);
    $renewed = SharedSearchRemoval::choices($before)[$token];
    check($renewed !== $token && $renewed === SharedSearchRemoval::choices()[42], 'renew assignment changes');
    foreach (['name','query'] as $field) {
        $original = SavedSearch::$record[$field];
        SavedSearch::$record[$field] = 'changed';
        check(!isset(SharedSearchRemoval::choices($before)[$token]), 'never renew modified ' . $field);
        SavedSearch::$record[$field] = $original;
    }
    $DB->locked = true;
    check(!SharedSearchRemoval::remove(42, $renewed) && $DB->locked, 'respect concurrent settings writer');
    $DB->locked = false;
    check(!SharedSearchRemoval::remove(42, $renewed) && !$DB->locked && SavedSearch::$record, 'reject stale hook snapshot');
    Config::$values = $assigned;
    check(SharedSearchRemoval::remove(42, $renewed) && !$DB->locked && !SavedSearch::$record, 'delete after refresh');
    check(json_decode(Config::$values['workspace'], true)['searches'] === '{"groups":[]}', 'clean up assignments');
    $query = http_build_query(['criteria'=>GlpiPlugin\Superpowers\StandardFilters::criteria('new', 0)]);
    SavedSearch::$record = ['id'=>42, 'name'=>'Recursive', 'query'=>$query, 'entities_id'=>0, 'is_recursive'=>1];
    $DB->extraSearches = [['id'=>10, 'name'=>'Local', 'query'=>$query, 'entities_id'=>1, 'is_recursive'=>0]];
    check(GlpiPlugin\Superpowers\StandardFilters::matches()['new'] === 10, 'sidebar keeps first visible match');
    check(!isset(SharedSearchRemoval::choices()[42]), 'protect recursive duplicate in wider scope');
    require_once __DIR__ . '/../src/Audience.php';
    require_once __DIR__ . '/../src/SettingsView.php';
    require_once __DIR__ . '/../src/QuickSettings.php';
    $CFG_GLPI['root_doc'] = '';
    $DB->matchQueries = 0;
    $view = (new GlpiPlugin\Superpowers\SettingsView(null))->detail('overview', '', Modules::revision(), []);
    $editor = json_decode($view['editor'], true, flags: JSON_THROW_ON_ERROR);
    check($editor['matches']['new'] === 10 && !isset($editor['deletable'][42]), 'first representative, all duplicates protected');
    check($DB->matchQueries === 1, 'one search matching pass for the overview');
    $valid = hash('sha256', serialize([SavedSearch::$record, ...SharedSearchRemoval::assignments()]));
    check(!SharedSearchRemoval::remove(42, $valid) && SavedSearch::$record && !$DB->transaction, 'protect duplicate under lock');
    $DB->extraSearches = [];
    check(GlpiPlugin\Superpowers\StandardFilters::matches()['new'] === 42, 'recursive match serves second entity');

    check($DB->matchQueries === 3, 'deletion under lock and subsequent display both refresh matches');
    require __DIR__ . '/../src/TicketTransfer.php';
    $_SESSION['glpiactiveprofile']['id'] = 5;
    ITILFollowup::$visible = true;
    check(!GlpiPlugin\Superpowers\TicketTransfer::canNote(new Ticket()), 'approver without CREATE cannot preview');
    check(!GlpiPlugin\Superpowers\TicketTransfer::canNote(new Ticket(), 'Private'), 'approver without CREATE cannot write');
    ITILFollowup::$create = true;
    check(GlpiPlugin\Superpowers\TicketTransfer::canNote(new Ticket(), 'Private'), 'native private note allowed');
    ITILFollowup::$visible = ITILFollowup::$create = false;
    $targets = GlpiPlugin\Superpowers\TicketTransfer::choices(new Ticket())['targets'];
    check(array_column($targets, 'outside', 'id') === [2=>false, 3=>true], 'transfer uses active profile, not all grants');
    check($targets[0]['mayLoseAccess'], 'removing assignments may revoke access even within profile');

    $transfer = GlpiPlugin\Superpowers\TicketTransfer::class;
    $DB->entityIds = [0,1,2,3];
    foreach ([false, true] as $readsAll) {
        Session::$readsAllTickets = $readsAll;
        Profile_User::$entities = ['0', '02', 0, '02'];
        $targets = $transfer::choices(new Ticket())['targets'];
        check(array_column($targets, 'outside', 'id') === [0=>false, 2=>false, 3=>true], 'normalize duplicate profile IDs including root');
        check(array_column($targets, 'mayLoseAccess') === [!$readsAll, !$readsAll, true], 'READALL only protects accessible targets');

        Profile_User::$entities = [];
        $targets = $transfer::choices(new Ticket())['targets'];
        check(array_column($targets, 'outside', 'id') === [0=>true, 2=>true, 3=>true], 'empty profile excludes root too');
        check(array_column($targets, 'mayLoseAccess') === [true, true, true], 'empty profile always warns');
    }
    Session::$readsAllTickets = false;
    Profile_User::$entities = [1, '2'];
    $DB->entityIds = [1,2,3];

    $ticket = new Ticket();
    $ticket->fields = Ticket::$record = ['id'=>7, 'status'=>2, 'priority'=>3, 'name'=>'Before'];
    Config::$values = ['modules'=>'{"workspace":true}', 'workspace'=>'{"details":"1","profiles_details":"5","transfer_profiles":"5"}'];
    $savedSearch = SavedSearch::$record;
    SavedSearch::$record = [];
    $DB->locked = true;
    $before = hash('sha256', serialize([Ticket::$record, [], [], []]));
    $entities = $DB->entityReads;
    $profiles = Profile_User::$profileReads;
    Ticket_User::$reads = 0;
    GlpiPlugin\Superpowers\Core\Settings\SettingsSnapshot::load(Config::$values);
    $result = $details::save(7, $before, ['name'=>'After']);
    $DB->locked = false;
    SavedSearch::$record = $savedSearch;
    $actors = [Ticket_User::class=>[], Group_Ticket::class=>[]];
    check($result['transferRevision'] === hash('sha256', serialize([Ticket::$record, $actors])), 'saved transfer revision');
    $reads = [$DB->entityReads - $entities, Profile_User::$profileReads - $profiles, Ticket_User::$reads];
    check($reads === [0, 0, 0], 'save entity/profile/assignment reads: ' . implode('/', $reads));
    $user = ['id'=>'14', 'tickets_id'=>'7', 'users_id'=>'12', 'type'=>'2', 'use_notification'=>'1', 'alternative_email'=>'a@example.org'];
    $other = array_replace($user, ['id'=>81, 'users_id'=>16]);
    $group = ['id'=>39, 'tickets_id'=>7, 'groups_id'=>3, 'type'=>2];
    $mixed = [
        'glpi_tickets_users'=>[array_replace($user, ['id'=>3, 'type'=>1]), $user, $other],
        'glpi_groups_tickets'=>[$group, array_replace($group, ['id'=>44, 'type'=>'3'])],
        'glpi_suppliers_tickets'=>[['id'=>51, 'tickets_id'=>7, 'suppliers_id'=>9, 'type'=>2, 'use_notification'=>1, 'alternative_email'=>'']],
    ];
    $changed = $mixed;
    $changed['glpi_tickets_users'][1]['users_id'] = '22';
    $changed['glpi_groups_tickets'][0]['groups_id'] = 6;
    $tables = array_keys($mixed);
    $empty = array_fill_keys($tables, []);
    foreach ([[$empty, $empty, true], [$mixed, $changed, true], [$mixed, $changed, false]] as [$initial, $updated, $enabled]) {
        Config::$values['workspace'] = json_encode(['details'=>'1', 'profiles_details'=>'5', 'transfer_profiles'=>$enabled ? '5' : '6']);
        GlpiPlugin\Superpowers\Core\Settings\SettingsSnapshot::load(Config::$values);
        $ticket->fields = Ticket::$record = ['id'=>7, 'status'=>2, 'priority'=>3, 'name'=>'Before'];
        $DB->relations = $initial;
        $DB->relationReads = [];
        Ticket_User::$reads = 0;
        $expectedActors = $initial === $empty ? $actors : [Ticket_User::class=>[14=>$user, 81=>$other], Group_Ticket::class=>[39=>$group]];
        Ticket_User::$rows = $expectedActors;
        $view = $details::context($ticket, '');
        $before = hash('sha256', serialize([Ticket::$record, ...array_values($initial)]));
        check($view['revision'] === $before && array_key_exists('transfer', $view) === $enabled, 'detail revision and transfer visibility');
        if ($enabled) {
            check($view['transfer']['revision'] === hash('sha256', serialize([Ticket::$record, $expectedActors])), 'context transfer hash');
        }
        check($DB->relationReads === $tables && Ticket_User::$reads === 0, 'context reads: ' . json_encode([$DB->relationReads, Ticket_User::$reads]));
        $DB->locked = true;
        Ticket_User::$reads = 0;
        $DB->relationReads = [];
        Ticket::$afterUpdate = static function () use ($DB, $updated, $empty, $actors): void {
            $DB->relations = $updated;
            Ticket_User::$rows = $updated === $empty ? $actors : [
                Ticket_User::class=>[14=>$updated['glpi_tickets_users'][1], 81=>$updated['glpi_tickets_users'][2]],
                Group_Ticket::class=>[39=>$updated['glpi_groups_tickets'][0]],
            ];
        };
        $result = $details::save(7, $before, ['name'=>'After']);
        Ticket::$afterUpdate = null;
        check($result['revision'] === hash('sha256', serialize([Ticket::$record, ...array_values($updated)])), 'post-update detail hash');
        check(array_key_exists('transferRevision', $result) === $enabled, 'save transfer visibility');
        if ($enabled) {
            check($result['transferRevision'] === hash('sha256', serialize([Ticket::$record, Ticket_User::$rows])), 'post-update transfer hash');
        }
        check($DB->relationReads === [...$tables, ...$tables] && Ticket_User::$reads === 0, 'save reads: ' . json_encode([$DB->relationReads, Ticket_User::$reads]));
        if ($updated !== $initial) {
            $DB->relations = $initial;
            try {
                $details::save(7, $result['revision'], ['name'=>'Stale']);
                throw new RuntimeException('accepted stale relation revision');
            } catch (DomainException $error) {
                check($error->getMessage() === 'conflict' && !$DB->transaction && Ticket::$record['name'] === 'After', 'stale assignment conflict');
            }
        }
        $DB->locked = false;
    }
    $DB->relations = $empty;
    Ticket::$record = [];
    Ticket_User::$reads = 0;
    foreach ([$actors, [Ticket_User::class=>[4=>['users_id'=>12]], Group_Ticket::class=>[6=>['groups_id'=>3]]]] as $rows) {
        Ticket_User::$rows = $rows;
        $expected = hash('sha256', serialize([$ticket->fields, $rows]));
        check($transfer::choices($ticket)['revision'] === $expected, 'choices transfer revision');
        check($transfer::revision($ticket) === $expected, 'current transfer revision');
    }
    check(Ticket_User::$reads === 8, 'standalone choices and revision each read both assignment tables afresh');
    Ticket_User::$rows = [];

    $CFG_GLPI['root_doc'] = '';
    Config::$values = ['notifications' => '{"agent_profiles":"5","template_notify_new":"99"}'];
    $post = ['complete'=>'1', 'revision'=>Modules::revision(), 'recipients'=>['6','7'],
        'templates'=>['notify_new'=>'42', 'notify_assigned'=>'']];
    try {
        Modules::save('notifications', $post);
        throw new RuntimeException('Incomplete template selection accepted');
    } catch (InvalidArgumentException $error) {
        check($error->getMessage() === 'templates', 'reject missing template');
    }
    $snapshot = Modules::formSnapshot();
    $render = static fn(?array $input) => (new GlpiPlugin\Superpowers\SettingsView($input))
        ->detail('notifications', '', $snapshot['revision'], $snapshot['branding']);
    $retry = $render($post);
    check($retry['selections']['notify_new'] === 42, 'retain valid template edits after validation failure');
    check($retry['recipientCount'] === 2 && $retry['selected'][6] && $retry['selected'][7], 'count checked recipients on retry');
    $reload = $render(null);
    check($reload['selections']['notify_new'] === 99 && $reload['recipientCount'] === 1 && $reload['selected'][5],
        'reload shows stored settings, not rejected edits');
    $templateReads = [];
    $selections = static function (?array $templates) use ($render, &$templateReads): array {
        Config::$templateDefaultReads = 0;
        $data = $render($templates === null ? null : ['templates' => $templates]);
        $templateReads[] = Config::$templateDefaultReads;
        return $data['selections'];
    };
    $keys = array_keys($reload['events']);
    $settings = GlpiPlugin\Superpowers\NotificationSettings::class;
    $settings::loadSnapshot(['notifications' => json_encode(array_fill_keys(
        array_map(static fn($key) => 'template_' . $key, $keys), '99'
    ))]);
    check($selections(null) === array_fill_keys($keys, 99), 'keep incompatible saved template IDs');
    $settings::loadSnapshot(Config::$values);
    check($selections(array_fill_keys($keys, '42')) === array_fill_keys($keys, 42), 'valid POST overrides saved and default IDs');
    Config::$values['agent_template_defaults'] = json_encode(array_combine($keys, [10, 11, 12, 13]));
    check($selections(['notify_new'=>'999', 'notify_unassigned'=>'42', 'notify_assigned'=>['42'], 'notify_assignment'=>''])
        === array_combine($keys, [99, 42, 12, 13]), 'invalid POST uses saved ID before defaults');
    Config::$values['agent_template_defaults'] = json_encode(array_fill_keys($keys, 42));
    check($selections(null) === array_combine($keys, [99, 42, 42, 42]), 'reload reads fresh defaults');
    Config::$values['agent_template_defaults'] = '{';
    check($selections(null) === array_combine($keys, [99, 0, 0, 0]), 'broken defaults leave fallback selections empty');
    unset(Config::$values['agent_template_defaults']);
    check($templateReads === [0, 0, 1, 1, 1], 'template default reads: ' . json_encode($templateReads));

    $reads = [];
    $overview = static function () use ($DB, $snapshot, &$reads): array {
        $DB->matchQueries = 0;
        $data = (new GlpiPlugin\Superpowers\SettingsView(null))
            ->detail('overview', '', $snapshot['revision'], $snapshot['branding']);
        $reads[] = $DB->matchQueries;
        $editor = json_decode($data['editor'], true, flags: JSON_THROW_ON_ERROR);
        check(array_keys($editor) === ['groups', 'labels', 'defaults', 'matches', 'deletable'], 'overview editor key order');
        return [$editor['matches'], $editor['deletable']];
    };
    $filters = GlpiPlugin\Superpowers\StandardFilters::class;
    $disabled = $filters::settings('');
    $disabled['new']['enabled'] = false;
    $disabled['_groups'] = $filters::groups('');
    $disabled['_groups'][$disabled['new']['group']]['enabled'] = false;
    $workspace::loadSnapshot(['workspace' => json_encode(['standards' => json_encode($disabled)])]);
    SavedSearch::$record = ['id'=>42, 'name'=>'Recursive', 'query'=>'q=first', 'entities_id'=>0, 'is_recursive'=>1];
    $expected = hash('sha256', serialize([SavedSearch::$record, ...SharedSearchRemoval::assignments()]));
    check($overview() === [[], [42 => $expected]], 'no preset match keeps the deletion token');
    SavedSearch::$record['query'] = http_build_query(['criteria' => $filters::criteria('new', 0)]);
    check($overview() === [['new' => 42], []], 'disabled preset and group still protect the representative');
    $DB->extraSearches = [['id'=>10, 'name'=>'Local', 'query'=>SavedSearch::$record['query'], 'entities_id'=>1, 'is_recursive'=>0]];
    check($overview() === [['new' => 10], []], 'first representative and protected recursive duplicate');
    SavedSearch::$record = [];
    check($overview() === [[], []], 'no shared search read right yields no matches or tokens');
    check($reads === [1, 1, 1, 0], 'overview matching reads: ' . json_encode($reads));
    echo (1 << count(Modules::KEYS)) . " module combinations and predecessor exclusions passed.\n";
}
