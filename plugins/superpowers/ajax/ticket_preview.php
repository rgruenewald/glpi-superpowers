<?php

declare(strict_types=1);

use Glpi\Exception\Http\AccessDeniedHttpException;
use Glpi\Exception\Http\BadRequestHttpException;
use Glpi\RichText\RichText;
use GlpiPlugin\Superpowers\WorkspaceSettings;

require_once __DIR__ . '/../inc/bootstrap.php';
Session::checkLoginUser();
header('Cache-Control: private, no-store');
if (Session::getCurrentInterface() !== 'central' || !WorkspaceSettings::enabled('overview') || !Ticket::canView()) {
    throw new AccessDeniedHttpException();
}
$id = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT);
$ticket = new Ticket();
if (!$id || $id < 1 || !$ticket->getFromDB($id) || !$ticket->can($id, READ)) {
    throw new AccessDeniedHttpException();
}
$fields = $ticket->fields;
switch ($_GET['kind'] ?? '') {
    case 'ticket':
        $text = RichText::getTextFromHtml((string) $fields['content'], true, true, false, true);
        $data = [
            'description' => mb_strimwidth(trim($text), 0, 640, '…'),
            'status' => Ticket::getStatus($fields['status']),
            'priority' => Ticket::getPriorityName($fields['priority']),
            'type' => Ticket::getTypes()[$fields['type']] ?? '',
            'created' => Html::convDateTime($fields['date']),
            'updated' => Html::convDateTime($fields['date_mod']),
        ];
        break;
    case 'entity':
        $entity = new Entity();
        $entityId = (int) $fields['entities_id'];
        $data = [];
        if ($entity->getFromDB($entityId) && $entity->can($entityId, READ)) {
            $data = ['path' => $entity->fields['completename'], 'town' => $entity->fields['town']];
        }
        break;
    case 'person':
        $userId = filter_input(INPUT_GET, 'user', FILTER_VALIDATE_INT);
        $role = match ($_GET['field'] ?? '') {
            '4' => CommonITILActor::REQUESTER,
            '5' => CommonITILActor::ASSIGN,
            default => throw new BadRequestHttpException(),
        };
        $ids = array_map('intval', array_column($ticket->getUsers($role), 'users_id'));
        if (!$userId || $userId < 1 || !in_array($userId, $ids, true)) {
            throw new AccessDeniedHttpException();
        }
        $user = new User();
        $input = null;
        $reauth = null;
        // GLPI reports whether reauthentication is the only missing requirement.
        if (!$user->can($userId, READ, $input, $reauth)) {
            $data = ['reauth' => $reauth === true];
        } elseif ($user->getFromDB($userId)) {
            $data = [
                'allowed' => true,
                'email' => UserEmail::getDefaultForUser($userId),
                'phone' => $user->fields['phone'],
                'mobile' => $user->fields['mobile'],
            ];
        } else {
            $data = [];
        }
        break;
    default:
        throw new BadRequestHttpException();
}
header('Content-Type: application/json; charset=utf-8');
echo json_encode($data, JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE);
