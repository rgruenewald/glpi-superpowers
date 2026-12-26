<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use CommonITILActor;
use RequestType;
use Session;
use Ticket;
use User;

final class ForwardedRequester
{
    /** Treat the forwarded header as an unverified hint, never as proof of identity. */
    public static function sender(string $content, string $title): ?string
    {
        if (strlen($content) > 262144 || preg_match('/<(?:script|style|template)\b|\b(?:display\s*:\s*none|visibility\s*:\s*hidden)\b/i', $content)) {
            return null;
        }
        // Preserve bare <address> in plain text, but never extract addresses from HTML attributes.
        $content = preg_replace('/<([^<>\s@]+@[^<>\s@]+)>/', '&lt;$1&gt;', $content);
        $content = preg_replace('~</?(?:br|div|p|tr|hr)\b[^>]*>~i', "\n", $content);
        $plain = html_entity_decode(strip_tags($content), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $lines = preg_split('/\R/u', str_replace("\u{00a0}", ' ', $plain));
        if (!$lines) {
            return null;
        }
        $lines = array_values(array_filter(array_map('trim', $lines), 'strlen'));
        $from = preg_grep('/^(?:From|Von|De|Da)\s*:/iu', $lines);
        if (count($from) !== 1) {
            return null;
        }
        $i = array_key_first($from);
        $marker = $lines[$i - 1] ?? '';
        if (!preg_match('/^-*\s*(?:Forwarded message|Begin forwarded message|Weitergeleitete Nachricht|Anfang der weitergeleiteten Nachricht|Original Message|Ursprüngliche Nachricht|Message transféré|Mensaje reenviado|Messaggio inoltrato|Mensagem encaminhada):?\s*-*$/iu', $marker)
            && !preg_match('/^(?:fw|fwd|wg|tr|rv|enc|i):/i', trim($title))) {
            return null;
        }
        // Require a contiguous mail header. Gmail and Outlook order Subject and To differently.
        $headers = [];
        foreach (array_slice($lines, $i + 1, 5) as $line) {
            if (!preg_match('/^([^:]{1,24}):\s*\S/u', $line, $m)) {
                break;
            }
            $key = match (mb_strtolower(trim($m[1]))) {
                'sent', 'date', 'gesendet', 'datum', 'envoyé', 'enviado', 'fecha', 'inviato', 'data', 'enviada em' => 'date',
                'to', 'an', 'à', 'para', 'a' => 'to',
                'subject', 'betreff', 'objet', 'asunto', 'oggetto', 'assunto' => 'subject',
                'cc' => 'cc',
                default => null,
            };
            if ($key === null || isset($headers[$key])) {
                break;
            }
            $headers[$key] = true;
        }
        if (!isset($headers['date'], $headers['to'], $headers['subject'])) {
            return null;
        }
        $sender = trim(explode(':', $lines[$i], 2)[1]);
        if (preg_match('/^[^@<>;,]*<([^<>]+)>$/uD', $sender, $m)) {
            $sender = $m[1];
        }
        return preg_match('/^[a-z0-9._+%-]+@[a-z0-9.-]+$/iD', $sender) && filter_var($sender, FILTER_VALIDATE_EMAIL)
            ? strtolower($sender) : null;
    }

    /** Called only for readable, editable tickets, again under the detail save lock. */
    public static function candidate(Ticket $ticket, string $revision): ?array
    {
        if (WorkspaceSettings::get('forwarded_requester') !== '1' || !Board::canUseDetails() || !$ticket->canAdminActors()
            || (int) $ticket->fields['requesttypes_id'] <= 0
            || (int) $ticket->fields['requesttypes_id'] !== (int) RequestType::getDefault('mail')) {
            return null;
        }
        $email = self::sender((string) $ticket->fields['content'], (string) $ticket->fields['name']);
        if ($email === null) {
            return null;
        }
        // The suggestion comes from the ticket, not the directory. Unless an
        // exact, readable account is eligible, use GLPI's email-only actor.
        $id = 0;
        if (Session::haveRight(User::$rightname, READ) && !User::isUserReauthenticationNeeded()) {
            $ids = User::getUsersIdByEmails($email);
            $user = new User();
            if (count($ids) === 1 && $user->can((int) $ids[0], READ)
                && User::isValidUserForEntity((int) $ids[0], (int) $ticket->fields['entities_id'])
                && strtolower((string) $user->getDefaultEmail()) === $email) {
                $id = (int) $ids[0];
            }
        }
        $input = $ticket->enforceReadonlyFields(['id' => $ticket->getID(), '_users_id_requester' => $id]);
        if (($input['_users_id_requester'] ?? null) !== $id) {
            return null;
        }
        foreach ([CommonITILActor::REQUESTER, CommonITILActor::OBSERVER, CommonITILActor::ASSIGN] as $role) {
            foreach ($ticket->getActorsForType($role) as $actor) {
                if (($id > 0 && $actor['itemtype'] === User::class && (int) $actor['items_id'] === $id)
                    || strtolower((string) ($actor['alternative_email'] ?? '')) === $email
                    || strtolower((string) ($actor['default_email'] ?? '')) === $email) {
                    return null;
                }
            }
        }
        $key = $_SESSION['superpowers_requester_key'] ??= bin2hex(random_bytes(32));
        $confirmation = hash_hmac('sha256', serialize([$revision, Session::getLoginUserID(), $id, $email]), $key);
        return compact('email', 'id', 'confirmation');
    }
}
