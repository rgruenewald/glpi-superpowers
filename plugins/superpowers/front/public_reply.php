<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\Modules;
use GlpiPlugin\Superpowers\Ticketmailer\Delivery\PublicReply;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !Plugin::isPluginActive('superpowers')
    || !Modules::enabled('mailer') || !PluginSuperpowersConfig::interfaceSettings()['public_reply']) {
    throw new \Glpi\Exception\Http\AccessDeniedHttpException();
}
header('Cache-Control: private, no-store');
header('Content-Type: application/json; charset=utf-8');
$reply = new PublicReply();
try {
    $id = $reply->save($_POST, (int) Session::getLoginUserID());
    $result = ['saved' => true, 'url' => Ticket::getFormURLWithID($id)];
} catch (InvalidArgumentException $e) {
    $result = ['saved' => false, 'error' => $e->getMessage()];
} catch (Throwable $e) {
    $result = ['saved' => false, 'error' => __('Check the ticket before trying again. No email was sent.', 'superpowers')];
}
echo json_encode($result + ['csrf' => Session::getNewCSRFToken(true)], JSON_THROW_ON_ERROR);
