<?php
require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
if (!\GlpiPlugin\Superpowers\Modules::enabled('mailer')) {
    throw new \Glpi\Exception\Http\AccessDeniedHttpException();
}
$entity = (int) ($_SESSION['glpiactive_entity'] ?? 0);
if (!PluginSuperpowersProactive::canUse($entity)) {
    PluginSuperpowersConfig::displayRightError();
}
$senderOptions = PluginSuperpowersProactive::senderOptions();
// A single-select defaults to its first option when the active entity has no valid sender.
if ($senderOptions !== [] && !in_array($entity, array_column($senderOptions, 'id'), true)) {
    $entity = $senderOptions[0]['id'];
}
$context = PluginSuperpowersProactive::createContext($entity, (int) Session::getLoginUserID());
PluginSuperpowersComposeform::newEmail($context, PluginSuperpowersTicketDetails::resolve($entity, []), [], $senderOptions);
