<?php

declare(strict_types=1);

namespace GlpiPlugin\Superpowers;

use Plugin;

final class Language
{
    public const CATALOGS = [
        'en' => 'en_GB', 'de' => 'de_DE', 'fr' => 'fr_FR',
        'es' => 'es_ES', 'it' => 'it_IT', 'pt' => 'pt_BR',
    ];

    public static function current(): string
    {
        return substr(self::catalog($_SESSION['glpilanguage'] ?? ''), 0, 2);
    }

    public static function catalog(string $locale): string
    {
        $language = strtolower(explode('_', str_replace('-', '_', $locale), 2)[0]);
        return self::CATALOGS[$language] ?? 'en_GB';
    }

    public static function register(): void
    {
        global $TRANSLATE;
        if (!isset($TRANSLATE)) {
            return;
        }
        // GLPI normally tries the site language before English. Load the selected
        // catalog into this locale's plugin domain before GLPI's automatic lookup.
        $locale = $TRANSLATE->getLocale();
        Plugin::loadLang('superpowers', self::catalog($locale), $locale);
        // Laminas reads files lazily. Resolve the domain now, before module hooks
        // build translated labels, without changing GLPI's own locale.
        __('GLPI Superpowers', 'superpowers');
    }
}
