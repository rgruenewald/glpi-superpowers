<?php

declare(strict_types=1);

use GlpiPlugin\Superpowers\Language;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/../src/Language.php';

final class LanguageTest extends TestCase
{
    public function testLanguageFollowsSessionRatherThanServerOrBrowser(): void
    {
        $previous = $_SESSION ?? [];
        try {
            unset($_SESSION['glpilanguage']);
            self::assertSame('en', Language::current());
            foreach (['fr_FR'=>'fr', 'fr_CA'=>'fr', 'fr-BE'=>'fr', 'de_DE'=>'de', 'en_US'=>'en', 'es_ES'=>'es', 'es-MX'=>'es', 'pt_PT'=>'pt', 'pt_BR'=>'pt', 'it_IT'=>'it', 'nl_NL'=>'en', 'fre'=>'en', ''=>'en'] as $locale => $language) {
                $_SESSION['glpilanguage'] = $locale;
                self::assertSame($language, Language::current());
            }
        } finally {
            $_SESSION = $previous;
        }
    }
}
