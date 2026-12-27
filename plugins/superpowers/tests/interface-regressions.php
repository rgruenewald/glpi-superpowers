<?php
/** Standalone probes: lifecycle uses doubles; template mode uses the host's real Twig. */
declare(strict_types=1);

function check(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

if (($argv[1] ?? '') === 'template') {
    require $argv[2];
    $source = (string) file_get_contents(__DIR__ . '/../templates/compose.html.twig');
    preg_match_all('/data-show-(?:answer-templates|followup-source)="[^"\n]*"/', $source, $matches);
    check(count($matches[0]) === 2, 'Both setting attributes must be tested');
    $twig = new \Twig\Environment(new \Twig\Loader\ArrayLoader(), ['strict_variables' => true]);
    $template = $twig->createTemplate(implode(' ', $matches[0]));
    foreach ([false, true, null] as $answers) {
        foreach ([false, true, null] as $sourceSetting) {
            $context = [];
            if ($answers !== null) {
                $context['show_answer_templates'] = $answers;
            }
            if ($sourceSetting !== null) {
                $context['show_followup_source'] = $sourceSetting;
            }
            $expected = sprintf('data-show-answer-templates="%d" data-show-followup-source="%d"',
                $answers !== false, $sourceSetting !== false);
            check($template->render($context) === $expected,
                'Switches must default independently to enabled: ' . json_encode($context));
        }
    }
    echo "PASS real Twig boolean switches\n";
    exit;
}

if (!function_exists('__')) {
    function __(string $message, string $domain = ''): string { return $message; }
}
class Profile
{
    public static function getTable(): string { return 'glpi_profiles'; }
}
class Config
{
    public static array $values = [];
    public static array $reads = [];
    public static function getConfigurationValues(string $context, array $keys = []): array
    {
        self::$reads[] = $keys;
        if (!$keys) return self::$values[$context] ?? [];
        return array_intersect_key(self::$values[$context] ?? [], array_flip($keys));
    }
    public static function setConfigurationValues(string $context, array $values): void
    {
        self::$values[$context] = $values + (self::$values[$context] ?? []);
    }
    public static function deleteConfigurationValues(string $context, array $keys): void
    {
        self::$values[$context] = array_diff_key(self::$values[$context] ?? [], array_flip($keys));
    }
}
class TestModules {
    public static function conflict(): bool { return false; }
}
class TestNotifications {
    public static function install(): void {}
    public static function uninstall(): void {}
}
class_alias(TestModules::class, GlpiPlugin\Superpowers\Modules::class);
class_alias(TestNotifications::class, GlpiPlugin\Superpowers\Notifications::class);
class PluginSuperpowersHook
{
    public static function installSchema(): bool { return true; }
    public static function uninstallSchema(): bool { return true; }
    public static function rmdirRecursive(string $path): void { throw new RuntimeException('Unexpected file deletion'); }
}
define('GLPI_PLUGIN_DOC_DIR', sys_get_temp_dir() . '/superpowers-nonexistent-' . bin2hex(random_bytes(8)));
require __DIR__ . '/../inc/config.class.php';
require __DIR__ . '/../hook.php';
require __DIR__ . '/../inc/creation.class.php';
require __DIR__ . '/../src/Core/Settings/SettingsWriter.php';
require __DIR__ . '/../src/Ticketmailer/TicketmailerSettings.php';
use GlpiPlugin\Superpowers\Ticketmailer\TicketmailerSettings;

class Session
{
    public static string $interface = 'central';
    public static function haveRight(string $item, int $right): bool { return false; }
    public static function getCurrentInterface(): string { return self::$interface; }
    public static function addMessageAfterRedirect(string $message, bool $check, int $type): void {}
}
if (!function_exists('getEntitiesRestrictCriteria')) {
    function getEntitiesRestrictCriteria(): array { return []; }
}
class Entity {
    public static function getUsedConfig(): int { return Ticket::INCIDENT_TYPE; }
}
class Ticket {
    public const INCIDENT_TYPE = 1, ASSIGN = 2, CHANGEPRIORITY = 4;
    public static function getDefaultValues(): array { return ['urgency' => 3, 'impact' => 3]; }
    public static function getTypes(): array { return [1 => 'Incident']; }
    public static function getUrgencyName(int $level): string { return (string) $level; }
    public static function getImpactName(int $level): string { return (string) $level; }
    public static function getPriorityName(int $level): string { return (string) $level; }
    public static function computePriority(): int { return 3; }
    public static function getTemplateFormFieldName(): string { return '_tickettemplates_id'; }
    public function getITILTemplateToUse(): object {
        return new class {
            public array $mandatory = ['urgency' => true, 'impact' => true];
            public array $predefined = ['urgency' => 5, 'impact' => 2];
            public array $readonly = ['impact' => true];
            public function getID(): int { return 7; }
            public function getFromDBWithData(): void {}
        };
    }
    public array $input = [];
    public array $fields = [];
    public function enforceReadonlyFields(array $input, bool $add): array {
        check($add && $input === ['name' => 'Phone', 'urgency' => 1], 'Pass merged ticket fields in add mode');
        return ['name' => 'Phone', 'urgency' => 5];
    }
}
const ERROR = 1;
$CFG_GLPI = ['root_doc' => '/glpi'];
$_SESSION = ['glpiactive_entity' => 0, 'glpiactiveprofile' => ['id' => 1]];
check(!PluginSuperpowersCreation::exclusive(), 'No policy must mean standard');
Config::$values['plugin:superpowers'] = [
    'creation_default' => 'exclusive', 'creation_0_0' => 'standard', 'creation_0_2' => 'exclusive',
    'creation_7_0' => 'inherit', 'creation_7_1' => 'inherit', 'creation_8_1' => 'standard',
];
check(PluginSuperpowersCreation::exclusive(99), 'New entities inherit the global default');
check(PluginSuperpowersCreation::exclusive(7), 'Entity and profile can return to inheritance');
check(!PluginSuperpowersCreation::exclusive(0), 'Explicit root standard wins over global exclusive');
check(!PluginSuperpowersCreation::exclusive(8), 'Profile standard wins over inherited exclusive');
$_SESSION['glpiactiveprofile']['id'] = 2;
check(PluginSuperpowersCreation::exclusive(0), 'Explicit profile wins over its entity');
$_SESSION['glpiactiveprofile']['id'] = 1;
$DB = new class {
    public function request(array $query): array {
        return $query['FROM'] === 'glpi_profiles' ? [['id' => 1, 'name' => 'Agent']] : [];
    }
    public function getLock(string $name): bool { return true; }
    public function beginTransaction(): void {}
    public function commit(): void {}
    public function rollBack(): void {}
    public function releaseLock(string $name): void {}
};
$rules = Config::$values['plugin:superpowers'];
check(TicketmailerSettings::policies(99, [0 => 'Default', 1 => 'Agent'], $rules) === ['inherit', 'inherit'], 'Form defaults to inheritance');
Config::$reads = [];
check(TicketmailerSettings::storedPolicies([], [], false) === [] && !Config::$reads, 'Empty page must not read all settings');
check(TicketmailerSettings::storedPolicies([0, 7], [0 => 'Default', 1 => 'Agent'], true) === [
    'creation_default' => 'exclusive', 'creation_0_0' => 'standard', 'creation_7_0' => 'inherit', 'creation_7_1' => 'inherit',
], 'Read only displayed entity/profile pairs and global default');
Config::$reads = [];
TicketmailerSettings::save('creation', 7, [
    'revision' => TicketmailerSettings::revision('creation', 7, ['inherit', 'inherit']),
    'complete' => '1', 'creation' => ['standard', 'exclusive'],
]);
check(Config::$reads === array_fill(0, 2, ['creation_7_0', 'creation_7_1']), 'Check only this entity before and after the write');
check(PluginSuperpowersCreation::exclusive(7), 'Saved profile override must apply');
Config::$values['plugin:superpowers'] = $rules;
$saveDefault = static function (string $old, string $next): void {
    TicketmailerSettings::save('creation_default', 0, [
        'revision' => TicketmailerSettings::revision('creation_default', 0, [$old]),
        'complete' => '1', 'creation_default' => $next,
    ]);
};
$saveDefault('exclusive', 'standard');
foreach ([['standard', 'inherit', 'creation_default'], ['exclusive', 'exclusive', 'stale']] as [$old, $next, $error]) {
    try {
        $saveDefault($old, $next);
        throw new RuntimeException('Invalid or stale global policy accepted');
    } catch (InvalidArgumentException $e) {
        check($e->getMessage() === $error, 'Unexpected global policy validation error');
    }
}
check(Config::$values['plugin:superpowers'] === ['creation_default' => 'standard'] + $rules, 'Only the global setting changes');
check(!PluginSuperpowersCreation::exclusive(7), 'Inherited mode follows subsequent global changes');
Config::$values['plugin:superpowers'] = ['creation_0_0' => 'exclusive', 'creation_0_2' => 'standard'];
require __DIR__ . '/../inc/ticketdetails.class.php';
$applied = PluginSuperpowersTicketDetails::apply(new Ticket(), ['name' => 'Phone'], ['values' => ['urgency' => 1]]);
check($applied === ['name' => 'Phone', 'urgency' => 5], 'Use the native template result');
echo "PASS GLPI 12 native readonly enforcement (double)\n";
$initial = PluginSuperpowersTicketDetails::resolve(0, []);
check(!$initial['errors'] && $initial['values']['urgency'] === 5, 'Display the required default on refresh');
$posted = ['type' => '1', 'itilcategories_id' => '0', 'requesttypes_id' => '0', 'locations_id' => '0'];
$missing = PluginSuperpowersTicketDetails::resolve(0, $posted, true);
check($missing['errors'] === ['Urgency: Required field'] && $missing['open'] && !$missing['blocked'],
    'Omitting an editable mandatory field must fail even with a template default');
foreach (['5', '4'] as $urgency) {
    $submitted = PluginSuperpowersTicketDetails::resolve(0, $posted + ['urgency' => $urgency], true);
    check(!$submitted['errors'] && $submitted['values']['urgency'] === (int) $urgency && $submitted['values']['impact'] === 2,
        'Accept explicit default or edit and supply the disabled mandatory field from the template');
}
$ticket = new Ticket();
$input = ['entities_id' => 0, '_auto_import' => 1];
foreach (['/glpi/front/ticket.form.php?add=1', '/glpi/ajax/kanban.php', '/glpi/index.php/front/ticket.form.php'] as $uri) {
    $_SERVER['REQUEST_URI'] = $uri;
    $ticket->input = $input;
    PluginSuperpowersCreation::guard($ticket);
    check($ticket->input === [], 'Manual route must block even with import flag: ' . $uri);
}
foreach (['', '/glpi/apirest.php/Ticket', '/glpi/api.php', '/glpi/front/mailcollector.form.php',
          '/glpi/plugins/superpowers/front/send.php', '/glpi/front/cron.php?next=/front/ticket.form.php'] as $uri) {
    $_SERVER['REQUEST_URI'] = $uri;
    $ticket->input = $input;
    PluginSuperpowersCreation::guard($ticket);
    check($ticket->input === $input, 'Non-native route must remain untouched: ' . $uri);
}
$_SERVER['REQUEST_URI'] = '/glpi/front/ticket.form.php';
Session::$interface = 'helpdesk';
PluginSuperpowersCreation::guard($ticket);
check($ticket->input === $input, 'Self-service must remain untouched');
Session::$interface = 'central';
$_SESSION['glpiactiveprofile']['id'] = 2;
PluginSuperpowersCreation::guard($ticket);
check($ticket->input === $input, 'New profile must override exclusive entity default');
$_SESSION['glpiactiveprofile']['id'] = 1;
$_SESSION['glpiactive_entity'] = 7;
PluginSuperpowersCreation::guard($ticket);
check(!$ticket->input, 'Exclusive target must be checked even from a standard entity');
echo "PASS creation rules, subdirectory and channel isolation (doubles)\n";

Config::$values = ['plugin:superpowers' => ['unrelated' => 'keep', 'creation_default' => 'exclusive', 'creation_0_1' => 'exclusive'], 'core' => ['unrelated' => 'keep']];
PluginSuperpowersConfig::saveInterfaceSettings([]);
check(!in_array(true, PluginSuperpowersConfig::interfaceSettings(), true), 'Settings must start disabled');
check(plugin_superpowers_uninstall(), 'Uninstall must succeed');
check(Config::$values['plugin:superpowers'] === ['unrelated' => 'keep'], 'Uninstall must remove only owned interface keys');
check(Config::$values['core'] === ['unrelated' => 'keep'], 'Core settings must remain intact');
check(plugin_superpowers_uninstall(), 'Repeated uninstall must succeed');
check(plugin_superpowers_install(), 'Reinstall must succeed');
check(array_keys(array_filter(PluginSuperpowersConfig::interfaceSettings(), static fn($on) => !$on))
    === ['public_reply', 'pin_native_solution', 'pin_native_validation'], 'Reinstall enables all original options and leaves native pins off');
echo "PASS uninstall/reinstall interface lifecycle\n";
