<?php
declare(strict_types=1);
// Standalone GLPI doubles keep host classes out of the PHPUnit process.
const CREATE = 1;
const UPDATE = 2;
function __($text, $domain = null) { return $text; }
class Session {
    public static function checkLoginUser(): void {}
    public static function getCurrentInterface() { return 'central'; }
    public static array $denied = [];
    public static function haveRight($name, $right) { return !in_array($right, self::$denied, true); }
    public static function getLoginUserID() { return 7; }
}
class Ticket { public const READMY = 4; public const READALL = 8; }
class Profile_User {
    public static int $queries = 0;
    public static function getEntitiesForProfileByUser(...$args) { self::$queries++; return [0, 4, 5, 6, 7, 8]; }
}
class Config {
    public static array $settings = [];
    public static array $calls = [];
    public static function getConfigurationValues($context, $keys) { return self::$settings; }
    public static function setConfigurationValues($context, $values) { self::$settings = $values; }
    public static function getEmailSender($id) {
        self::$calls[] = "sender:$id";
        return ['email' => match ($id) {
            5 => '', 8 => 'invalid', default => 'sender@example.test',
        }];
    }
}
class Dropdown {
    public static function getDropdownName($table, $id) {
        Config::$calls[] = "dropdown:$id";
        return match ($id) {
            0 => 'Root', 4 => 'Root > _ > Bund.IT-Betrieb', 6 => 'Root > Missing', 7 => 'Root > Empty',
        };
    }
}
class Entity {
    private int $id;
    public function getFromDB($id) {
        Config::$calls[] = "entity:$id";
        $this->id = $id;
        return $id !== 6;
    }
    public function getField($key) {
        return match ($this->id) { 0 => 'Root', 4 => 'Bund.IT-Betrieb', 7 => '' };
    }
}
require_once __DIR__ . '/../inc/config.class.php';
require_once __DIR__ . '/../inc/proactive.class.php';
function expectSame($expected, $actual): void {
    if ($expected !== $actual) { throw new RuntimeException(var_export([$expected, $actual], true)); }
}
$full = PluginSuperpowersProactive::senderOptions();
expectSame([
    ['id' => 0, 'label' => 'Root <sender@example.test>'],
    ['id' => 4, 'label' => 'Root > _ > Bund.IT-Betrieb <sender@example.test>'],
    ['id' => 6, 'label' => 'Root > Missing <sender@example.test>'],
    ['id' => 7, 'label' => 'Root > Empty <sender@example.test>'],
], $full);
$fullCalls = [
    'sender:0', 'dropdown:0', 'sender:4', 'dropdown:4', 'sender:5',
    'sender:6', 'dropdown:6', 'sender:7', 'dropdown:7', 'sender:8',
];
expectSame($fullCalls, Config::$calls);
Config::$calls = [];
PluginSuperpowersConfig::saveInterfaceSettings([]);
expectSame(false, PluginSuperpowersConfig::interfaceSettings()['show_sender_entity_hierarchy']);
expectSame([
    ['id' => 0, 'label' => 'Root <sender@example.test>'],
    ['id' => 4, 'label' => 'Bund.IT-Betrieb <sender@example.test>'],
    ['id' => 6, 'label' => 'Root > Missing <sender@example.test>'],
    ['id' => 7, 'label' => ' <sender@example.test>'],
], PluginSuperpowersProactive::senderOptions());
expectSame([
    'sender:0', 'entity:0', 'sender:4', 'entity:4', 'sender:5',
    'sender:6', 'entity:6', 'dropdown:6', 'sender:7', 'entity:7', 'sender:8',
], Config::$calls);
Config::$calls = [];
PluginSuperpowersConfig::saveInterfaceSettings(['show_sender_entity_hierarchy' => 1]);
expectSame($full, PluginSuperpowersProactive::senderOptions());
expectSame($fullCalls, Config::$calls);
expectSame(3, Profile_User::$queries);
foreach ([[UPDATE], [CREATE], [Ticket::READMY, Ticket::READALL]] as $denied) {
    Session::$denied = $denied;
    expectSame([], PluginSuperpowersProactive::senderOptions());
}
expectSame(3, Profile_User::$queries);
Session::$denied = [Ticket::READMY];
expectSame($full, PluginSuperpowersProactive::senderOptions());
Session::$denied = [];
expectSame(false, PluginSuperpowersProactive::canUse(99));
// Opening New email must resolve the ticket fields for the visible sender.
const GLPI_ROOT = __DIR__;
$GLOBALS['DB'] = new stdClass();
class SenderModules { public static function enabled($module) { return true; } }
class_alias(SenderModules::class, 'GlpiPlugin\Superpowers\Modules');
class PluginSuperpowersActionstate {
    public const TTL = 86400;
    public static function cleanup(): void {}
}
class PluginSuperpowersTicketDetails {
    public static function resolve($id, $input) { return ['entity' => $id]; }
}
class PluginSuperpowersComposeform {
    public static array $opened = [];
    public static function newEmail($context, $details): void {
        self::$opened = [$context['entities_id'], $details['entity']];
    }
}
foreach ([4 => 4, 5 => 0] as $active => $expected) {
    $_SESSION['glpiactive_entity'] = $active;
    require __DIR__ . '/../front/new.php';
    expectSame([$expected, $expected], PluginSuperpowersComposeform::$opened);
    expectSame($active, $_SESSION['glpiactive_entity']);
}
echo "PASS sender entity hierarchy labels
";
