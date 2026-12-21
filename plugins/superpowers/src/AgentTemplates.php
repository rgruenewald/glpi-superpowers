<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Config;
use NotificationTemplate;
use NotificationTemplateTranslation;
use RuntimeException;
use Ticket;

final class AgentTemplates
{
    public const CONFIG = 'agent_template_defaults';
    public const SUBJECTS = [
        'notify_new' => ['New ticket', 'Neues Ticket'],
        'notify_unassigned' => ['Reply to an unassigned ticket', 'Antwort auf ein nicht zugewiesenes Ticket'],
        'notify_assigned' => ['Reply to your ticket', 'Antwort auf Ihr Ticket'],
        'notify_assignment' => ['Ticket assigned to you', 'Ihnen wurde ein Ticket zugewiesen'],
    ];

    private static function defaults(): array
    {
        $config = Config::getConfigurationValues(NotificationSettings::CONTEXT, [self::CONFIG]);
        $defaults = json_decode($config[self::CONFIG] ?? '[]', true);
        return is_array($defaults) ? $defaults : [];
    }

    public static function install(): void
    {
        global $DB;
        $ids = self::defaults();
        $DB->beginTransaction();
        try {
            foreach (self::SUBJECTS as $key => [$english, $german]) {
                $template = new NotificationTemplate();
                if (isset($ids[$key]) && $template->getFromDB($ids[$key]) && $template->fields['itemtype'] === Ticket::class) {
                    continue;
                }
                // Native templates survive uninstall: they can be referenced by other GLPI rules.
                $marker = 'GLPI Superpowers: ' . $key;
                $existing = $template->find(['itemtype' => Ticket::class, 'comment' => $marker], 'id', 1);
                if ($existing) {
                    $ids[$key] = (int) array_key_first($existing);
                    continue;
                }
                $id = $template->add(['name' => 'Superpowers - ' . $english, 'itemtype' => Ticket::class, 'comment' => $marker]);
                if (!$id) {
                    throw new RuntimeException('Cannot create agent notification template');
                }
                foreach (['' => $english, 'de_DE' => $german] as $language => $subject) {
                    $link = $language === '' ? 'Open ticket' : 'Ticket öffnen';
                    if (!(new NotificationTemplateTranslation())->add([
                        'notificationtemplates_id' => $id, 'language' => $language, 'subject' => $subject,
                        'content_text' => $subject . ' ###ticket.id##' . "\n\n" . '##ticket.url##',
                        'content_html' => '<p>' . $subject . ' ###ticket.id##</p><p><a href="##ticket.url##">' . $link . '</a></p>',
                    ])) {
                        throw new RuntimeException('Cannot create agent notification translation');
                    }
                }
                $ids[$key] = (int) $id;
            }
            Config::setConfigurationValues(NotificationSettings::CONTEXT, [self::CONFIG => json_encode($ids, JSON_THROW_ON_ERROR)]);
            $DB->commit();
        } catch (\Throwable $e) {
            $DB->rollBack();
            throw $e;
        }
    }

    public static function selected(string $key): int
    {
        return (int) (NotificationSettings::get('template_' . $key) ?: (self::defaults()[$key] ?? 0));
    }

    // Do not build native Ticket template data: profile recipients may not see the ticket contents.
    private static function supported(array $row): bool
    {
        $text = $row['subject'] . "\n" . $row['content_text'] . "\n" . $row['content_html'];
        // GLPI embeds document images independently of ATTACH_NO_DOCUMENT.
        $decoded = html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        if (preg_match('~document[.]send[.]php|<img|[a-f0-9]{8}-[a-f0-9]{8}-[a-f0-9]{13,14}[.][0-9]{8}~i', $decoded)) {
            return false;
        }
        return trim($row['subject']) !== '' && !preg_match('/[\r\n]/', $row['subject'])
            && (trim((string) $row['content_text']) !== '' || trim((string) $row['content_html']) !== '')
            && !str_contains(str_replace(['##ticket.id##', '##ticket.url##'], '', $text), '##');
    }

    public static function configured(): bool
    {
        $defaults = self::defaults();
        $ids = [];
        foreach (self::SUBJECTS as $key => $_) {
            $ids[] = (int) (NotificationSettings::get('template_' . $key) ?: ($defaults[$key] ?? 0));
        }
        return !in_array(0, $ids, true) && !array_diff($ids, array_keys(self::choices($ids)));
    }

    public static function choices(array $ids = []): array
    {
        global $DB;
        $names = [];
        $invalid = [];
        foreach ($DB->request([
            'SELECT' => ['glpi_notificationtemplates.id', 'glpi_notificationtemplates.name', 'language', 'subject', 'content_text', 'content_html'],
            'FROM' => 'glpi_notificationtemplates',
            'INNER JOIN' => ['glpi_notificationtemplatetranslations' => [
                'ON' => ['glpi_notificationtemplatetranslations' => 'notificationtemplates_id', 'glpi_notificationtemplates' => 'id'],
            ]],
            'WHERE' => ['itemtype' => Ticket::class] + ($ids ? ['glpi_notificationtemplates.id' => $ids] : []), 'ORDER' => ['name', 'glpi_notificationtemplates.id'],
        ]) as $row) {
            if (!self::supported($row)) {
                $invalid[$row['id']] = true;
            } elseif ($row['language'] === '') {
                $names[$row['id']] = $row['name'];
            }
        }
        return array_diff_key($names, $invalid);
    }

    public static function render(int $id, string $language, int $ticket, string $url): ?array
    {
        if (!$id) {
            return null;
        }
        $template = new NotificationTemplate();
        if (!$template->getFromDB($id) || $template->fields['itemtype'] !== Ticket::class) {
            return null;
        }
        $row = $template->getByLanguage($language);
        if (!$row) {
            return null;
        }
        // GLPI falls back only for missing translations, not for unusable ones.
        if (!self::supported($row)) {
            if ($row['language'] === '') {
                return null;
            }
            $row = $template->getByLanguage('');
            if (!$row || !self::supported($row)) {
                return null;
            }
        }
        $tags = ['##ticket.id##' => (string) $ticket, '##ticket.url##' => $url];
        return [
            '_notificationtemplates_id' => $id,
            'subject' => NotificationTemplate::process($row['subject'], $tags),
            'content_text' => NotificationTemplate::process((string) $row['content_text'], $tags),
            'content_html' => NotificationTemplate::process((string) $row['content_html'], array_map('htmlescape', $tags), true),
        ];
    }
}
