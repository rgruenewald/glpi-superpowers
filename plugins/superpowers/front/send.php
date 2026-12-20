<?php

use GlpiPlugin\Superpowers\Ticketmailer\Delivery\SendEmail;

require_once __DIR__ . '/../inc/bootstrap.php';

Session::checkLoginUser();
if (!\GlpiPlugin\Superpowers\Modules::enabled('mailer')) {
    throw new \Glpi\Exception\Http\AccessDeniedHttpException();
}

if (($_POST['delivery_mode'] ?? 'email') !== 'email' || ($_POST['reply_action'] ?? 'send') !== 'send') {
    $error = new \Glpi\Exception\Http\BadRequestHttpException();
    $error->setMessageToDisplay(__('Unsupported delivery mode.', 'superpowers'));
    throw $error;
}

// Keep the request's action lock until the response is complete.
$sendEmail = new SendEmail();
$result = $sendEmail->execute($_POST);
if ($result instanceof PluginSuperpowersDeliveryresult) {
    $result->report();
    Html::redirect(
        $result->timelineRecorded
            ? Ticket::getFormURLWithID($result->ticketId)
            : PluginSuperpowersConfig::getWebDir() . '/front/log_entry.php?id=' . $result->logId,
    );
    exit;
}

if ($result['reason'] === 'denied') {
    PluginSuperpowersConfig::displayRightError();
    exit;
}
if ($result['reason'] === 'duplicate') {
    Session::addMessageAfterRedirect(__('This message has already been submitted. Check the ticket before sending again.', 'superpowers'), true, WARNING);
    Html::redirect($result['tickets_id'] > 0 ? Ticket::getFormURLWithID((int) $result['tickets_id']) : Ticket::getSearchURL());
    exit;
}
if ($result['reason'] === 'invalid') {
    $ticket = $result['ticket'];
    $proactive_context = $result['proactive_context'];
    [
        'submission' => $submission,
        'message' => $message,
        'mailbox' => $mailbox,
        'uploaded_attachments' => $uploaded_attachments,
        'uploaded_images' => $uploaded_images,
        'details' => $details,
        'errors' => $errors,
    ] = $result['prepared'];
    $body_html = $message['body_html'];
    $values = $mailbox + compact('errors', 'body_html', 'uploaded_attachments', 'uploaded_images');
    $values['subject'] = $message['human_subject'];
    $values['recipients_to_raw'] = $message['recipients_to_raw'];
    $values['recipients_cc_raw'] = $message['recipients_cc_raw'];
    $values['recipients_bcc_raw'] = $message['recipients_bcc_raw'];
    if ($proactive_context !== null) {
        PluginSuperpowersComposeform::newEmail($proactive_context, $details, $values);
    } else {
        Html::header(__('Email reply', 'superpowers'), $_SERVER['PHP_SELF'], 'helpdesk', 'ticket');
        echo PluginSuperpowersComposeform::reply($ticket, $values + [
            'reply_token' => $result['token'],
            'editor_id' => 'body_html',
            'form_id' => 'superpowers-compose',
            'initial_mode' => 'email',
            'requesttypes_id' => $message['requesttypes_id'],
            'new_conversation' => !empty($_POST['new_conversation']),
            'include_history' => $message['include_history'],
            'selected_history_attachments' => $message['selected_history_attachments'],
            'set_assigned' => $submission?->target === Ticket::ASSIGNED,
            'set_waiting' => $submission?->target === Ticket::WAITING,
            'set_solved' => $submission?->target === Ticket::SOLVED,
        ]);
        Html::footer();
    }
    exit;
}

if ($result['reason'] === 'creation_failed') {
    Session::addMessageAfterRedirect(__('Could not create the ticket. No email was sent.', 'superpowers'), true, ERROR);
    Html::redirect(PluginSuperpowersConfig::getWebDir() . '/front/new.php');
    exit;
}
if ($result['reason'] === 'ticket_changed') {
    Session::addMessageAfterRedirect(__('Ticket created, but its entity or permissions changed. No email was sent.', 'superpowers'), true, ERROR);
    Html::redirect(Ticket::getSearchURL());
    exit;
}

$error = $result['error'];
$tickets_id = $result['tickets_id'];
$error_message = $error instanceof PluginSuperpowersAuditException
    ? PluginSuperpowersLogTab::outcome($error->smtpStatus, 'failed')['message']
    : $error->getMessage();
Session::addMessageAfterRedirect($error_message, false, ERROR);
Html::redirect($tickets_id > 0 ? Ticket::getFormURLWithID($tickets_id) : Ticket::getSearchURL());
exit;
