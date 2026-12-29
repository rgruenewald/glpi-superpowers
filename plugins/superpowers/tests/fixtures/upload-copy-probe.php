<?php
// Exercise the real upload publisher in a PHP process without link().
require_once __DIR__ . '/../../inc/actionstate.class.php';
require_once __DIR__ . '/../../inc/proactive.class.php';
define('GLPI_PLUGIN_DOC_DIR', $argv[1]);
function __(string $message, string $domain): string { return $message; }

if (function_exists('link')) {
    throw new RuntimeException('Expected hardlinks to be disabled');
}
$token = PluginSuperpowersActionstate::replyToken(42, 7);
foreach ([PluginSuperpowersActionstate::replyContext($token, 42, 7), PluginSuperpowersProactive::createContext(3, 7)] as $context) {
    $stage = PluginSuperpowersActionstate::uploads($context);
    mkdir($stage, 0700);
    $ticket = isset($context['entities_id']) ? 43 : 42;
    $target = GLPI_PLUGIN_DOC_DIR . '/superpowers/' . $ticket;
    $name = str_repeat('a', 32) . '.txt';
    $other = str_repeat('b', 32) . '.txt';
    $bytes = str_repeat("test\0", 20000);
    file_put_contents("$stage/$name", $bytes);
    file_put_contents("$stage/$other", 'new');
    mkdir($target, 0700);
    file_put_contents("$target/$other", 'existing');
    try {
        PluginSuperpowersProactive::adoptUploads($context, $ticket, [['stored' => $name], ['stored' => $other]]);
        throw new RuntimeException('Collision accepted');
    } catch (InvalidArgumentException $error) {
        if (file_exists("$target/$name") || file_get_contents("$target/$other") !== 'existing') {
            throw new RuntimeException('Incomplete rollback');
        }
    }
    $published = PluginSuperpowersProactive::adoptUploads($context, $ticket, [['stored' => $name]]);
    if ($published !== ["$target/$name"] || file_get_contents("$target/$name") !== $bytes
        || file_get_contents("$stage/$name") !== $bytes) {
        throw new RuntimeException('Incomplete copy');
    }
}
