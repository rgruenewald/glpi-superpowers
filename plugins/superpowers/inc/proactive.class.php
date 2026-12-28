<?php
/** New-message sender, ticket creation and upload adoption. */
class PluginSuperpowersProactive
{
    public static function canUse(int $entity): bool
    {
        return self::hasSenderRights() && in_array($entity, self::authorizedEntities(), true);
    }

    private static function hasSenderRights(): bool
    {
        return PluginSuperpowersConfig::canSendOutboundEmail()
            && Session::haveRight('ticket', CREATE)
            && (Session::haveRight('ticket', Ticket::READMY) || Session::haveRight('ticket', Ticket::READALL));
    }

    public static function authorizedEntities(): array
    {
        return array_values(array_map('intval', Profile_User::getEntitiesForProfileByUser(
            (int) Session::getLoginUserID(), (int) ($_SESSION['glpiactiveprofile']['id'] ?? 0), true,
        )));
    }

    /** Scope GLPI checks to a selected authorized entity for this request only. */
    public static function enterEntity(array $context): void
    {
        $entity = (int) $context['entities_id'];
        if (!self::canUse($entity)) { throw new RuntimeException('Unauthorized sender entity.'); }
        $before = $_SESSION['glpiactiveentities'] ?? [];
        $_SESSION['glpiactiveentities'] = [$entity];
        register_shutdown_function(static function () use ($before): void {
            $_SESSION['glpiactiveentities'] = $before;
        });
    }

    public static function senderOptions(): array
    {
        if (!self::hasSenderRights()) { return []; }
        $options = [];
        $showHierarchy = PluginSuperpowersConfig::interfaceSettings()['show_sender_entity_hierarchy'];
        foreach (self::authorizedEntities() as $entity) {
            $sender = Config::getEmailSender($entity);
            if (!filter_var($sender['email'] ?? '', FILTER_VALIDATE_EMAIL)) { continue; }
            $name = null;
            if (!$showHierarchy) {
                $item = new Entity();
                if ($item->getFromDB($entity)) {
                    $name = (string) $item->getField('name');
                }
            }
            $name ??= Dropdown::getDropdownName('glpi_entities', $entity);
            $options[] = ['id'=>$entity, 'label'=>$name . ' <' . $sender['email'] . '>'];
        }
        return $options;
    }

    public static function selectEntity(array $context, int $entity): array
    {
        if (!self::canUse($entity)) { throw new RuntimeException('Unauthorized sender entity.'); }
        if (PluginSuperpowersActionstate::state($context)['phase'] !== 'open') { return $context; }
        $context['entities_id'] = $entity;
        $_SESSION['superpowers_proactive'][$context['token']] = $context;
        return $context;
    }

    public static function getMenuContent(): array
    {
        $entity = (int) ($_SESSION['glpiactive_entity'] ?? 0);
        if (!self::canUse($entity)) {
            return [];
        }
        return [
            'title' => __('New email', 'superpowers'),
            'page' => PluginSuperpowersConfig::getWebDir(false) . '/front/new.php',
            'icon' => 'ti ti-mail-plus',
        ];
    }

    public static function createContext(int $entity, int $user): array
    {
        PluginSuperpowersActionstate::cleanup();
        $token = bin2hex(random_bytes(24));
        $context = ['token'=>$token, 'entities_id'=>$entity, 'users_id'=>$user, 'expires'=>time() + PluginSuperpowersActionstate::TTL];
        $_SESSION['superpowers_proactive'][$token] = $context;
        return $context;
    }

    public static function context(string $token, int $user): ?array
    {
        if (!preg_match('/^[a-f0-9]{48}$/D', $token)) {
            return null;
        }
        $context = $_SESSION['superpowers_proactive'][$token] ?? null;
        if (!is_array($context) || $context['users_id'] !== $user || $context['expires'] <= time()) {
            return null;
        }
        return $context;
    }

    public static function ticketInput(int $entity, string $subject, array $to, array $cc): array
    {
        $actor = static function (string $email): array {
            $ids = User::getUsersIdByEmails($email, ['glpi_users.is_active'=>1, 'glpi_users.is_deleted'=>0]);
            return ['itemtype'=>'User', 'items_id'=>count($ids) === 1 ? (int) $ids[0] : 0,
                'alternative_email'=>$email, 'use_notification'=>1];
        };
        return [
            'name'=>$subject, 'content'=>'.', 'entities_id'=>$entity, 'status'=>1,
            'users_id_recipient'=>(int) Session::getLoginUserID(),
            '_disablenotif'=>true,
            '_actors'=>['requester'=>array_map($actor, $to), 'observer'=>array_map($actor, $cc), 'assign'=>[]],
        ];
    }

    /** Claim before add: an interruption must never create a second ticket on replay. */
    public static function createTicket(Ticket $ticket, array $context, string $subject, array $to, array $cc, array $details): int
    {
        $entity = (int) $context['entities_id'];
        if (!self::canUse($entity)) {
            PluginSuperpowersConfig::displayRightError();
        }
        $ticket_input = self::ticketInput($entity, $subject, $to, $cc);
        $ticket_input = PluginSuperpowersTicketDetails::apply($ticket, $ticket_input, $details);
        $create_input = $ticket_input;
        if (!$ticket->can(-1, CREATE, $create_input)) {
            PluginSuperpowersConfig::displayRightError();
        }
        PluginSuperpowersActionstate::saveState($context, ['phase'=>'creating', 'tickets_id'=>0]);
        $tickets_id = PluginSuperpowersTicketDetails::add($ticket, $ticket_input);
        if ($tickets_id <= 0) {
            PluginSuperpowersActionstate::saveState($context, ['phase'=>'open', 'tickets_id'=>0]);
        } else {
            PluginSuperpowersActionstate::saveState($context, ['phase'=>'created', 'tickets_id'=>$tickets_id]);
        }
        return $tickets_id;
    }

    /** @return list<string> Only the links created by this call, never existing attachments. */
    public static function adoptUploads(array $context, int $ticket, array $uploads): array
    {
        try {
            return self::publishUploads($context, $ticket, $uploads);
        } catch (RuntimeException | ErrorException $error) {
            throw new InvalidArgumentException(isset($context['entities_id'])
                ? __('Ticket created, but the attachments could not be saved. No email was sent.', 'superpowers')
                : __('The attachments could not be saved. No email was sent.', 'superpowers'), 0, $error);
        }
    }

    private static function publishUploads(array $context, int $ticket, array $uploads): array
    {
        $target = GLPI_PLUGIN_DOC_DIR . '/superpowers/' . $ticket;
        if (!is_dir($target) && !mkdir($target, 0755, true) && !is_dir($target)) {
            throw new RuntimeException('Could not store ticket attachments.');
        }
        $root = PluginSuperpowersActionstate::uploads($context);
        // Both directories share the plugin filesystem. Link without overwriting
        // existing files. Expiry removes only the staging name, not the audit copy.
        $published = [];
        try {
            foreach (array_unique(array_column($uploads, 'stored')) as $name) {
                $source = $root . '/' . $name;
                $destination = $target . '/' . $name;
                if (!preg_match('/^[a-f0-9]{32}(?:\.[a-zA-Z0-9]*)?$/D', $name)
                    || is_link($target) || is_link($source) || !is_file($source) || is_link($destination)) {
                    throw new RuntimeException('Invalid upload source or destination.');
                }
                if (is_file($destination) && fileinode($destination) === fileinode($source)) {
                    continue; // Same locked action after a pre-claim failure.
                }
                if (file_exists($destination) || !link($source, $destination)) {
                    throw new RuntimeException('Could not transfer ticket attachment.');
                }
                $published[] = $destination;
            }
            return $published;
        } catch (Throwable $error) {
            foreach ($published as $path) {
                unlink($path);
            }
            throw $error;
        }
    }
}
