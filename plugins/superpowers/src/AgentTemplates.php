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
        'notify_new' => 'New ticket',
        'notify_unassigned' => 'Reply to an unassigned ticket',
        'notify_assigned' => 'Reply to your ticket',
        'notify_assignment' => 'Ticket assigned to you',
    ];

    private static function defaults(): array
    {
        $config = Config::getConfigurationValues(NotificationSettings::CONTEXT, [self::CONFIG]);
        $defaults = json_decode($config[self::CONFIG] ?? '[]', true);
        return is_array($defaults) ? $defaults : [];
    }

    public static function install(): void
    {
        global $DB, $TRANSLATE;
        $ids = self::defaults();
        // Use the plugin catalogs without changing the installing user's locale.
        $languages = array_diff(Language::CATALOGS, ['en_GB']);
        foreach ($languages as $locale) {
            \Plugin::loadLang('superpowers', $locale);
        }
        $DB->beginTransaction();
        try {
            foreach (self::SUBJECTS as $key => $english) {
                $marker = 'GLPI Superpowers: ' . $key;
                $template = new NotificationTemplate();
                $found = isset($ids[$key]) && $template->getFromDB($ids[$key]) && $template->fields['itemtype'] === Ticket::class;
                if (!$found) {
                    // Native templates survive uninstall: they can be referenced by other GLPI rules.
                    $existing = $template->find(['itemtype' => Ticket::class, 'comment' => $marker], 'id', 1);
                    $found = $existing && $template->getFromDB(array_key_first($existing));
                }
                if ($found) {
                    $ids[$key] = (int) $template->getID();
                    if ($template->fields['comment'] !== $marker) {
                        continue;
                    }
                } else {
                    $id = $template->add(['name' => 'Superpowers - ' . $english, 'itemtype' => Ticket::class, 'comment' => $marker]);
                    if (!$id) {
                        throw new RuntimeException('Cannot create agent notification template');
                    }
                    $ids[$key] = (int) $id;
                    self::addTranslation($ids[$key], '', $english, 'Open ticket');
                }
                foreach ($languages as $locale) {
                    // A missing locale returns the default row. Preserve all site edits.
                    if ($found && !empty($template->getByLanguage($locale)['language'])) {
                        continue;
                    }
                    self::addTranslation(
                        $ids[$key],
                        $locale,
                        $TRANSLATE->translate($english, 'superpowers', $locale),
                        $TRANSLATE->translate('Open ticket', 'superpowers', $locale),
                    );
                }
            }
            Config::setConfigurationValues(NotificationSettings::CONTEXT, [self::CONFIG => json_encode($ids, JSON_THROW_ON_ERROR)]);
            $DB->commit();
        } catch (\Throwable $e) {
            $DB->rollBack();
            throw $e;
        }
    }

    private static function addTranslation(int $id, string $language, string $subject, string $link): void
    {
        if (!(new NotificationTemplateTranslation())->add([
            'notificationtemplates_id' => $id, 'language' => $language, 'subject' => $subject,
            'content_text' => $subject . ' ###ticket.id##' . "\n\n" . '##ticket.url##',
            'content_html' => '<p>' . htmlspecialchars($subject) . ' ###ticket.id##</p><p><a href="##ticket.url##">' . htmlspecialchars($link) . '</a></p>',
        ])) {
            throw new RuntimeException('Cannot create agent notification translation');
        }
    }

    public static function selected(string $key, ?array &$defaults = null): int
    {
        $saved = NotificationSettings::get('template_' . $key);
        if ($saved) {
            return (int) $saved;
        }
        $defaults ??= self::defaults();
        return (int) ($defaults[$key] ?? 0);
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
        // Prefer a site's exact translation, then the regional base, then the default.
        $catalog = Language::catalog($language);
        if ($catalog !== $language && (!$row || $row['language'] === '')) {
            $row = $template->getByLanguage($catalog);
        }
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
