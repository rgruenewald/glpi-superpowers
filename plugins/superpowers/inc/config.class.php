<?php
/**
 * inc/config.class.php — reader for the small subset of GLPI core
 * configuration needed outside GLPIMailer. Outbound transport itself
 * always uses GLPI's configured mailer and has no plugin-side settings.
 */
class PluginSuperpowersConfig
{
    public static function getWebDir(bool $full = true): string
    {
        global $CFG_GLPI;
        if (is_callable(['Plugin', 'getWebDir'])) {
            return Plugin::getWebDir('superpowers', $full);
        }
        $root = $full ? rtrim((string) ($CFG_GLPI['root_doc'] ?? ''), '/') : '';
        return $root . '/plugins/superpowers';
    }

    /** A requester’s item-level access alone does not authorize use of the sender address. */
    public static function canSendOutboundEmail(): bool
    {
        return Session::getCurrentInterface() === 'central' && Session::haveRight('ticket', UPDATE);
    }

    /** A profile right is necessary but never sufficient for an existing ticket. */
    public static function canSendOnTicket(Ticket $ticket): bool
    {
        $tickets_id = (int) $ticket->getField('id');
        return $tickets_id > 0
            && self::canSendOutboundEmail()
            && Session::haveAccessToEntity((int) $ticket->getField('entities_id'))
            && $ticket->can($tickets_id, READ)
            && $ticket->can($tickets_id, UPDATE);
    }

    public static function displayRightError(): void
    {
        if (class_exists('Glpi\\Exception\\Http\\AccessDeniedHttpException')) {
            $class = 'Glpi\\Exception\\Http\\AccessDeniedHttpException';
            throw new $class();
        }
        if (is_callable(['Html', 'displayRightError'])) {
            Html::displayRightError();
        }
        http_response_code(403);
        exit;
    }

    public static function displayNotFoundError(): void
    {
        if (class_exists('Glpi\\Exception\\Http\\NotFoundHttpException')) {
            $class = 'Glpi\\Exception\\Http\\NotFoundHttpException';
            throw new $class();
        }
        if (is_callable(['Html', 'displayNotFoundError'])) {
            Html::displayNotFoundError();
        }
        http_response_code(404);
        exit;
    }

    /** Compatibility accessor retained for external callers. */
    public static function smtpUsername(): string
    {
        global $CFG_GLPI;
        /** @disregard P1013 GLPI provides this method at runtime. */
        $value = Config::getConfigurationValue('core', 'smtp_username');
        if ($value === null || $value === false) {
            return (string) ($CFG_GLPI['smtp_username'] ?? '');
        }
        return (string) $value;
    }


    /**
     * Maximum upload size for attachments (in bytes).
     * GLPI UploadHandler reads document_max_size in MiB.
     */
    public static function uploadMaxSize(): int
    {
        global $CFG_GLPI;
        return (int) ($CFG_GLPI['document_max_size'] ?? 5) * 1024 * 1024;
    }

    /**
     * @return array{
     *     notificationtemplates_id:int,
     *     signature_html:string,
     *     set_waiting:bool,
     *     timeline_newest_first:bool,
     *     hide_native_answer:bool,
     * }
     */
    public static function forEntity(int $entities_id): array
    {
        global $DB;
        $settings = [
            'notificationtemplates_id'          => 0,
            'signature_html'                    => '',
            'set_waiting'                       => true,
            'timeline_newest_first'             => true,
            'hide_native_answer'                 => false,
        ] + self::interfaceSettings();
        if (!$DB->tableExists('glpi_plugin_superpowers_configs')) {
            return $settings;
        }
        $global = $DB->request([
            'FROM'  => 'glpi_plugin_superpowers_configs',
            'WHERE' => ['entities_id' => 0],
        ])->current();
        if ($global) {
            $settings['set_waiting'] = (bool) $global['set_waiting'];
            $settings['timeline_newest_first'] = !isset($global['timeline_newest_first'])
                || (bool) $global['timeline_newest_first'];
            $settings['hide_native_answer'] = (bool) ($global['hide_native_answer'] ?? false);
        }
        $entity = $entities_id === 0 ? $global : $DB->request([
            'FROM'  => 'glpi_plugin_superpowers_configs',
            'WHERE' => ['entities_id' => $entities_id],
        ])->current();
        $settings['notificationtemplates_id'] = (int) ($entity['notificationtemplates_id'] ?? 0);
        $settings['signature_html'] = (string) (($entity ?: $global)['signature_html'] ?? '');
        return $settings;
    }

    /** UI switches are global and stored in GLPI's plugin configuration namespace. */
    public static function interfaceOptions(): array
    {
        return [
            'show_action_reply' => __('Show Answer button', 'superpowers'),
            'show_action_task' => __('Show Task button', 'superpowers'),
            'show_action_document' => __('Show Document button', 'superpowers'),
            'show_action_internal_note' => __('Show Internal note button', 'superpowers'),
            'public_reply' => __('Public reply without email', 'superpowers'),
            'pin_native_solution' => __('Solution', 'superpowers'),
            'pin_native_validation' => __('Request approval', 'superpowers'),
            'show_sender_entity_hierarchy' => __('Parent entities in sender list', 'superpowers'),
            'show_answer_templates' => __('Show answer templates', 'superpowers'),
            'show_solution_templates' => __('Show solution templates', 'superpowers'),
            'show_followup_source' => __('Show followup source', 'superpowers'),
        ];
    }

    // Only paginate the entities already authorized for this session. Keep their IDs as keys.
    public static function entityPage(array $entities, string $search, int $page): array
    {
        $size = 20;
        if ($search !== '') {
            $entities = array_filter($entities, static fn($entity) =>
                mb_stripos($entity['completename'] ?: $entity['name'], $search) !== false);
        }
        $total = count($entities);
        $pages = max(1, (int) ceil($total / $size));
        $page = max(1, min($pages, $page));
        $rows = array_slice($entities, ($page - 1) * $size, $size, true);
        return compact('rows', 'page', 'pages', 'total');
    }

    public static function interfaceSettings(): array
    {
        $stored = method_exists(Config::class, 'getConfigurationValues')
            ? Config::getConfigurationValues('plugin:superpowers', array_keys(self::interfaceOptions())) : [];
        $settings = [];
        foreach (self::interfaceOptions() as $key => $label) {
            $settings[$key] = (bool) ($stored[$key] ?? ($key !== 'public_reply' && !str_starts_with($key, 'pin_native_')));
        }
        return $settings;
    }

    public static function saveInterfaceSettings(array $input): void
    {
        $values = [];
        foreach (self::interfaceOptions() as $key => $label) {
            $values[$key] = empty($input[$key]) ? 0 : 1;
        }
        Config::setConfigurationValues('plugin:superpowers', $values);
    }

    public static function saveGlobalPreferences(array $input): void
    {
        global $DB;
        $DB->updateOrInsert('glpi_plugin_superpowers_configs', [
            'set_waiting' => empty($input['set_waiting']) ? 0 : 1,
            'timeline_newest_first' => empty($input['timeline_newest_first']) ? 0 : 1,
        ], ['entities_id' => 0]);
        self::saveInterfaceSettings($input);
    }

    public static function saveEntity(
        int $entities_id,
        int $notificationtemplates_id,
        bool $set_waiting,
        bool $timeline_newest_first,
        bool $hide_native_answer = false,
    ): void {
        global $DB;
        $globalSettings = self::forEntity(0);
        $global = $DB->request([
            'FROM'  => 'glpi_plugin_superpowers_configs',
            'WHERE' => ['entities_id' => 0],
        ])->current() ?? [];
        $local = $DB->request([
            'FROM'  => 'glpi_plugin_superpowers_configs',
            'WHERE' => ['entities_id' => $entities_id],
        ])->current() ?? [];
        $values = [
            'notificationtemplates_id'          => $entities_id === 0
                ? self::validTicketTemplateId($notificationtemplates_id)
                : (int) $globalSettings['notificationtemplates_id'],
            'signature_html'                    => (string) ($globalSettings['signature_html'] ?? ''),
            'set_waiting'                       => $set_waiting ? 1 : 0,
            'timeline_newest_first'             => $timeline_newest_first ? 1 : 0,
            'hide_native_answer'                 => $hide_native_answer ? 1 : 0,
        ];
        if (isset($global['subject_prefix'])) {
            $values['subject_prefix'] = (string) $global['subject_prefix'];
        }
        $DB->updateOrInsert(
            'glpi_plugin_superpowers_configs',
            $values,
            ['entities_id' => 0],
        );
        if ($entities_id === 0) {
            return;
        }
        $values = [
            'notificationtemplates_id'          => self::validTicketTemplateId($notificationtemplates_id),
            'signature_html'                    => (string) ($local['signature_html'] ?? ''),
            'set_waiting'                       => 1,
            'timeline_newest_first'             => 1,
        ];
        if (isset($local['subject_prefix'])) {
            $values['subject_prefix'] = (string) $local['subject_prefix'];
        }
        $DB->updateOrInsert(
            'glpi_plugin_superpowers_configs',
            $values,
            ['entities_id' => $entities_id],
        );
    }

    private static function timelineNewestFirst(): bool
    {
        global $DB;
        $table = 'glpi_plugin_superpowers_configs';
        if (!$DB->tableExists($table) || !$DB->fieldExists($table, 'timeline_newest_first')) {
            return true;
        }

        $global = $DB->request([
            'SELECT' => ['timeline_newest_first'],
            'FROM'   => $table,
            'WHERE'  => ['entities_id' => 0],
        ])->current();
        return (bool) ($global['timeline_newest_first'] ?? true);
    }

    /**
     * Apply the configured global order before GLPI obtains timeline entries.
     * This updates only the current session and never writes user preferences.
     */
    public static function applyTimelineOrderForCurrentTicket(): void
    {
        // GLPI's front controller can leave SCRIPT_NAME pointing to index.php during plugin init.
        $path = rawurldecode(explode('?', $_SERVER['REQUEST_URI'] ?? $_SERVER['SCRIPT_NAME'] ?? '', 2)[0]);
        if (!str_ends_with($path, '/front/ticket.form.php')) {
            return;
        }
        $tickets_id = (int) ($_GET['id'] ?? 0);
        if ($tickets_id <= 0) {
            return;
        }

        $ticket = new Ticket();
        if (!$ticket->getFromDB($tickets_id)) {
            return;
        }

        $timeline_order = self::timelineNewestFirst()
            ? CommonITILObject::TIMELINE_ORDER_REVERSE
            : CommonITILObject::TIMELINE_ORDER_NATURAL;

        $current = $_SESSION['glpitimeline_order'] ?? null;
        $previous = $_SESSION['superpowers_timeline'] ?? null;
        $_SESSION['superpowers_timeline'] = [
            'original' => $previous !== null && $previous['applied'] === $current ? $previous['original'] : $current,
            'applied' => $timeline_order,
        ];
        $_SESSION['glpitimeline_order'] = $timeline_order;
        $GLOBALS['CFG_GLPI']['timeline_order'] = $timeline_order;
    }

    public static function restoreTimelineOrder(): void
    {
        $previous = $_SESSION['superpowers_timeline'];
        unset($_SESSION['superpowers_timeline']);
        // Do not undo a subsequent native preference change.
        if (($_SESSION['glpitimeline_order'] ?? null) !== $previous['applied']) {
            return;
        }
        if ($previous['original'] === null) {
            unset($_SESSION['glpitimeline_order']);
        } else {
            $_SESSION['glpitimeline_order'] = $previous['original'];
        }
    }

    /**
     * @return array{subject:string, signature:string, native_template_selected:bool}
     */
    public static function contentForTicket(Ticket $ticket): array
    {
        $entity = (int) $ticket->getField('entities_id');
        $order = self::templateLookupOrder($entity);
        $templateId = self::resolveAssignment($entity, $order, null)['effective'];
        if ($templateId > 0) {
            $rendered = self::renderNotificationTemplate($templateId, $ticket);
            return [
                'subject' => self::humanSubject(
                    $rendered['subject'] !== '' ? $rendered['subject'] : self::fallbackSubjectForTicket($ticket),
                    (int) $ticket->getField('id'),
                ),
                'signature' => $rendered['signature'],
                'native_template_selected' => true,
            ];
        }

        return [
            'subject' => self::humanSubject(
                self::fallbackSubjectForTicket($ticket),
                (int) $ticket->getField('id'),
            ),
            'signature' => self::expandTicketVariables(
                self::legacySignature($order),
                $ticket,
            ),
            'native_template_selected' => false,
        ];
    }

    public static function subjectForTicket(Ticket $ticket): string
    {
        return self::contentForTicket($ticket)['subject'];
    }

    public static function signatureForTicket(Ticket $ticket): string
    {
        return self::contentForTicket($ticket)['signature'];
    }

    /** @return list<int> */
    private static function entityLookupOrder(int $entity): array
    {
        if ($entity === 0) {
            return [0];
        }
        $ancestors = array_map('intval', array_values(getAncestorsOf(Entity::getTable(), $entity)));
        // GLPI builds the cached entity path from root to parent, unlike the uncached walk.
        if (($ancestors[0] ?? null) === 0) {
            $ancestors = array_reverse($ancestors);
        }
        return array_values(array_unique([$entity, ...$ancestors, 0]));
    }

    /**
     * @param list<int> $entityIds
     * @param array<int,array{itemtype:string}> $templates
     * @return array{orders:array<int,list<int>>, assigned:array<int,int>, valid:array<int,true>}
     */
    public static function templateAssignmentPage(array $entityIds, array $templates): array
    {
        global $DB;
        $orders = $assigned = $valid = [];
        if ($entityIds !== [] && $DB->tableExists('glpi_plugin_superpowers_configs')) {
            $ids = [];
            foreach ($entityIds as $id) {
                $orders[$id] = self::entityLookupOrder($id);
                $ids += array_fill_keys($orders[$id], true);
            }
            foreach ($DB->request([
                'SELECT' => ['entities_id', 'notificationtemplates_id'],
                'FROM' => 'glpi_plugin_superpowers_configs',
                'WHERE' => ['entities_id' => array_keys($ids)],
            ]) as $row) {
                $templateId = (int) ($row['notificationtemplates_id'] ?? 0);
                $assigned[(int) $row['entities_id']] = $templateId;
                // SQL collation can match item types that fail the single-template check.
                if (self::isTicketTemplateType($templates[$templateId]['itemtype'] ?? null)) {
                    $valid[$templateId] = true;
                }
            }
        }
        return compact('orders', 'assigned', 'valid');
    }

    /**
     * @param array{orders:array<int,list<int>>, assigned:array<int,int>, valid:array<int,true>}|null $page
     * @return array{direct:int, effective:int, source_entities_id:int}
     */
    public static function notificationTemplateAssignmentForEntity(int $entities_id, ?array $page = null): array
    {
        $order = $page !== null ? ($page['orders'][$entities_id] ?? []) : self::templateLookupOrder($entities_id);
        return self::resolveAssignment($entities_id, $order, $page);
    }

    /** @return list<int> */
    private static function templateLookupOrder(int $entity): array
    {
        global $DB;
        return $DB->tableExists('glpi_plugin_superpowers_configs') ? self::entityLookupOrder($entity) : [];
    }

    /** @param list<int> $order */
    private static function resolveAssignment(int $entities_id, array $order, ?array $page): array
    {
        global $DB;
        $direct = 0;
        foreach ($order as $entityId) {
            if ($page !== null) {
                $templateId = $page['assigned'][$entityId] ?? 0;
            } else {
                $row = $DB->request([
                    'SELECT' => ['notificationtemplates_id'],
                    'FROM'   => 'glpi_plugin_superpowers_configs',
                    'WHERE'  => ['entities_id' => $entityId],
                ])->current();
                $templateId = (int) ($row['notificationtemplates_id'] ?? 0);
            }
            if ($entityId === $entities_id) {
                $direct = $templateId;
            }
            $valid = $page !== null
                ? isset($page['valid'][$templateId])
                : self::validTicketTemplateId($templateId) > 0;
            if ($templateId > 0 && $valid) {
                return [
                    'direct' => $direct,
                    'effective' => $templateId,
                    'source_entities_id' => $entityId,
                ];
            }
        }
        return ['direct' => $direct, 'effective' => 0, 'source_entities_id' => $entities_id];
    }

    public static function notificationTemplateForEntity(int $entities_id): int
    {
        return self::notificationTemplateAssignmentForEntity($entities_id)['effective'];
    }

    public static function saveNotificationTemplateAssignment(
        int $entities_id,
        int $notificationtemplates_id,
    ): bool {
        global $DB;
        if (self::validTicketTemplateId($notificationtemplates_id) !== $notificationtemplates_id) {
            return false;
        }
        return $DB->updateOrInsert(
            'glpi_plugin_superpowers_configs',
            ['notificationtemplates_id' => $notificationtemplates_id],
            ['entities_id' => $entities_id],
        );
    }

    private static function isTicketTemplateType(mixed $type): bool
    {
        return $type === Ticket::class;
    }

    private static function validTicketTemplateId(int $notificationtemplates_id): int
    {
        if ($notificationtemplates_id <= 0) {
            return 0;
        }
        $template = new NotificationTemplate();
        return $template->getFromDB($notificationtemplates_id)
            && self::isTicketTemplateType($template->getField('itemtype'))
            ? $notificationtemplates_id
            : 0;
    }

    private static ?NotificationTargetTicket $composeNotificationTarget = null;

    public static function isComposeNotificationTarget(NotificationTargetTicket $target): bool
    {
        return self::$composeNotificationTarget === $target;
    }

    /** @return array{subject:string, signature:string} */
    private static function renderNotificationTemplate(int $notificationtemplates_id, Ticket $ticket): array
    {
        $template = new NotificationTemplate();
        $target = NotificationTarget::getInstance($ticket, 'update', [
            'entities_id' => (int) $ticket->getField('entities_id'),
        ]);
        if (
            !$template->getFromDB($notificationtemplates_id)
            || $template->getField('itemtype') !== Ticket::class
            || !$target instanceof NotificationTargetTicket
        ) {
            return ['subject' => '', 'signature' => ''];
        }
        $target->setMode(Notification_NotificationTemplate::MODE_MAIL);
        $target->setAllowResponse(false);
        $template->resetComputedTemplates();
        $template->setSignature('');
        $options = ['item' => $ticket];
        $previousTarget = self::$composeNotificationTarget;
        self::$composeNotificationTarget = $target;
        try {
            $tid = $template->getTemplateByLanguage(
                $target,
                [
                    'language' => (string) ($_SESSION['glpilanguage'] ?? ($GLOBALS['CFG_GLPI']['language'] ?? 'en_GB')),
                    'additionnaloption' => ['usertype' => NotificationTarget::GLPI_USER],
                ],
                'update',
                $options,
            );
        } finally {
            self::$composeNotificationTarget = $previousTarget;
        }
        if ($tid === false) {
            return ['subject' => '', 'signature' => ''];
        }
        $rendered = $template->templates_by_languages[$tid] ?? [];
        return [
            'subject' => self::cleanSubject((string) ($rendered['subject'] ?? '')),
            'signature' => self::renderedBodyFragment((string) ($rendered['content_html'] ?? '')),
        ];
    }

    private static function fallbackSubjectForTicket(Ticket $ticket): string
    {
        return self::cleanSubject(sprintf(
            '[%d] %s',
            (int) $ticket->getField('id'),
            strip_tags((string) $ticket->getField('name')),
        ));
    }

    public static function humanSubject(string $subject, int $tickets_id): string
    {
        $subject = trim((string) preg_replace(
            '/(?:\[[^\]\r\n]*#0*' . preg_quote((string) $tickets_id, '/') . '\]|\[0*' . preg_quote((string) $tickets_id, '/') . '\])\s*/i',
            '',
            $subject,
        ));
        return $subject;
    }

    public static function assembleSubject(string $subject, int $tickets_id, bool $new_conversation): string
    {
        if (preg_match('/[\x00\r\n]/', $subject) === 1) {
            return $subject;
        }
        $subject = trim((string) preg_replace('/\[[^\]\r\n]*#\d+\]\s*/', '', $subject));
        $subject = self::humanSubject($subject, $tickets_id);
        return $new_conversation ? $subject : '[GLPI #' . $tickets_id . '] ' . $subject;
    }

    private static function cleanSubject(string $subject): string
    {
        return trim((string) preg_replace('/[\x00\r\n]+/', ' ', $subject));
    }

    private static function renderedBodyFragment(string $html): string
    {
        if ($html === '' || !preg_match('/<body[^>]*>([\\s\\S]*?)<\\/body>/i', $html, $match)) {
            return '';
        }
        $body = preg_replace(
            '/<br>' . preg_quote(
                sprintf(__('Automatically generated by %s'), (string) ($GLOBALS['CFG_GLPI']['app_name'] ?? 'GLPI')),
                '/',
            ) . '<br><br>\s*$/s',
            '',
            trim($match[1]),
        );
        return PluginSuperpowersTimeline::sanitizeHtml(trim((string) $body));
    }

    /** @param list<int> $order */
    private static function legacySignature(array $order): string
    {
        global $DB;
        foreach ($order as $entityId) {
            $row = $DB->request([
                'SELECT' => ['signature_html'],
                'FROM'   => 'glpi_plugin_superpowers_configs',
                'WHERE'  => ['entities_id' => $entityId],
            ])->current();
            $signature = trim((string) ($row['signature_html'] ?? ''));
            if ($signature !== '') {
                return $signature;
            }
        }
        return '';
    }

    public static function variableHelpHtml(): string
    {
        $groups = [
            __('Ticket', 'superpowers') => [
                '##ticket.id##', '##ticket.title##', '##ticket.description##',
                '##ticket.creationdate##', '##ticket.lastupdate##', '##ticket.status##',
                '##ticket.priority##', '##ticket.urgency##', '##ticket.impact##', '##ticket.url##',
            ],
            __('Agent', 'superpowers') => [
                '##agent.firstname##', '##agent.lastname##', '##agent.name##',
                '##agent.email##', '##agent.phone##', '##agent.phone2##', '##agent.mobile##',
            ],
            __('Entity', 'superpowers') => [
                '##entity.name##', '##entity.fullname##', '##entity.email##',
                '##entity.phone##', '##entity.fax##', '##entity.address##',
                '##entity.postcode##', '##entity.town##', '##entity.state##', '##entity.country##',
            ],
        ];
        $html = '<details class="mt-2"><summary>' . __('Available variables', 'superpowers') . '</summary>';
        foreach ($groups as $label => $variables) {
            $html .= '<strong class="d-block mt-2">' . htmlspecialchars($label, ENT_QUOTES, 'UTF-8') . '</strong><ul class="mb-0">';
            foreach ($variables as $variable) {
                $html .= '<li><code>' . $variable . '</code></li>';
            }
            $html .= '</ul>';
        }
        return $html . '</details>';
    }

    private static function expandTicketVariables(string $template, Ticket $ticket): string
    {
        if (!str_contains($template, '##')) {
            return $template;
        }

        $escape = static fn(mixed $text): string => htmlspecialchars((string) $text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $values = [];
        $fields = [
            'ticket' => [
                'id' => 'id', 'title' => 'name', 'description' => 'content',
                'creationdate' => 'date', 'lastupdate' => 'date_mod', 'status' => 'status',
                'priority' => 'priority', 'urgency' => 'urgency', 'impact' => 'impact',
            ],
            'agent' => [
                'firstname' => 'firstname', 'lastname' => 'realname', 'name' => 'name',
                'phone' => 'phone', 'phone2' => 'phone2', 'mobile' => 'mobile',
            ],
            'entity' => [
                'name' => 'name', 'fullname' => 'completename', 'email' => 'email',
                'phone' => 'phonenumber', 'fax' => 'fax', 'address' => 'address',
                'postcode' => 'postcode', 'town' => 'town', 'state' => 'state', 'country' => 'country',
            ],
        ];
        foreach ($fields as $source => $mapping) {
            $item = null;
            foreach ($mapping as $name => $field) {
                $token = "##{$source}.{$name}##";
                if (!str_contains($template, $token)) {
                    continue;
                }
                if ($item === null) {
                    if ($source === 'agent') {
                        $item = new User();
                        $item->getFromDB((int) Session::getLoginUserID());
                    } elseif ($source === 'entity') {
                        $item = new Entity();
                        $item->getFromDB((int) $ticket->getField('entities_id'));
                    } else {
                        $item = $ticket;
                    }
                }
                $values[$token] = $escape($item->getField($field));
            }
        }
        if (str_contains($template, '##ticket.url##')) {
            $values['##ticket.url##'] = $escape(method_exists($ticket, 'getLinkURL') ? $ticket->getLinkURL() : '');
        }
        if (str_contains($template, '##agent.email##')) {
            $values['##agent.email##'] = $escape(UserEmail::getDefaultForUser((int) Session::getLoginUserID()));
        }

        return strtr($template, $values);
    }

    public static function setWaitingAfterSend(Ticket $ticket): bool
    {
        global $DB;
        $table = 'glpi_plugin_superpowers_configs';
        if (!$DB->tableExists($table)) {
            return true;
        }

        // The waiting flag is global, even for replies in a child entity.
        $global = $DB->request([
            'SELECT' => ['set_waiting'],
            'FROM'   => $table,
            'WHERE'  => ['entities_id' => 0],
        ])->current();
        return (bool) ($global['set_waiting'] ?? true);
    }

    public static function uploadMaxSizeLabel(): string
    {
        $bytes = self::uploadMaxSize();
        if ($bytes >= 1024 * 1024) {
            return rtrim(rtrim(number_format($bytes / (1024 * 1024), 1, '.', ''), '0'), '.') . ' MB';
        }
        return max(1, (int) ceil($bytes / 1024)) . ' KB';
    }
}
