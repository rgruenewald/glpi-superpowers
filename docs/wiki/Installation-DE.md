# Installation und Updates

[Startseite](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Administratorhandbuch](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE) · [Fehlerbehebung](https://github.com/rgruenewald/glpi-superpowers/wiki/Fehlerbehebung-DE)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-EN) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-PT-BR)

Diese Anleitung richtet sich an GLPI-Administratoren für Installation, Upgrade und Entfernung von **GLPI Superpowers 3.x**.

## Voraussetzungen

- **GLPI 12.0.x** und **PHP ≥ 8.3** im von GLPI unterstützten Bereich.
- Aktuelles Backup von GLPI-Datenbank, Konfiguration, Plugin-Dateien und Dokumenten.
- Betreiben Sie Plugins mit denselben Funktionen nicht parallel zu GLPI Superpowers.

> Superpowers übernimmt keine Daten aus früheren Einzelplugins. Sichern Sie vor der Installation Datenbank, Konfiguration, Plugin-Dateien und Dokumente. **Deaktivieren Sie die Vorgänger, ohne sie zu deinstallieren.** Eine Deinstallation kann Daten löschen. Benennen Sie die Plugin-Verzeichnisse nicht um.

---

## Option A: Installation über den GLPI Marketplace (falls verfügbar)

Prüfen Sie, ob der Marketplace **GLPI Superpowers** für Ihre GLPI-Version anbietet. Fehlt der Eintrag, verwenden Sie das Release-Paket aus Option B.

1. Melden Sie sich als Administrator in GLPI an und öffnen Sie **Konfiguration → Plugins → Marketplace**.
2. Suchen Sie nach **GLPI Superpowers**.
3. Klicken Sie auf **Herunterladen / Installieren** und anschließend auf **Aktivieren**.
4. Öffnen Sie **Konfiguration → Plugins → GLPI Superpowers**. Alle sieben Module starten **ausgeschaltet** — aktivieren Sie nur die benötigten Module und Profile und laden Sie geöffnete Seiten neu.

---

## Option B: Manuelle Installation per GitHub-Release-Paket

Nutzen Sie für den Produktivbetrieb ausschließlich ein versioniertes [Release-Paket](https://github.com/rgruenewald/glpi-superpowers/releases), keinen Repository-Snapshot.

1. Laden Sie `superpowers-<version>.tar.gz` herunter und prüfen Sie die SHA-256-Prüfsumme anhand von `SHA256SUMS`.
2. Entpacken Sie das Archiv in das GLPI-Verzeichnis `plugins/` (oder `marketplace/`), sodass GLPI direkt `superpowers/setup.php` findet — ohne verschachteltes zweites `superpowers/`-Verzeichnis und ohne Versionszusatz im Ordnernamen.
3. Setzen Sie die üblichen Dateibesitzer und Rechte Ihres Webservers (lesbar für den Webserver, niemals weltweit beschreibbar). Node.js, npm oder Composer werden nicht benötigt; das Archiv enthält alle Laufzeitdateien und kompilierten Übersetzungen.

Erwartete Verzeichnisstruktur:

```text
<glpi>/plugins/superpowers/
├── setup.php
├── hook.php
├── src/
├── inc/
├── front/
├── ajax/
├── templates/
├── public/
├── locales/
└── sql/
```

4. Installieren und aktivieren Sie das Plugin unter **Konfiguration → Plugins** oder per GLPI-CLI als Webserver-Benutzer (`ADMIN` durch einen Administrator-Login ersetzen):

   ```bash
   php bin/console plugin:install superpowers --username=ADMIN
   php bin/console plugin:activate superpowers
   ```

5. Öffnen Sie **Konfiguration → Plugins → GLPI Superpowers** (`front/config.php`) und richten Sie die gewünschten Module anhand des [Administratorhandbuchs](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE) ein.

---

## Prüfung vor dem Produktiveinsatz

Prüfen Sie aktivierte Module mit einem synthetischen Testticket und einem kontrollierten Testpostfach:

- **Navigation & Darstellung / Ticket Workspace:** Prüfen Sie, ob ausgewählte Profile die gewünschte Kopfleiste, Seitenleistengruppen, Arbeitsliste und Detailansicht sehen, ohne GLPI-Einheits- oder Ticketrechte zu umgehen.
- **Wissensdatenbank:** Öffnen Sie mit einem freigegebenen Profil einen Testartikel. Bei aktiver Suchvorschau prüfen Sie, ob die Artikelfilter Baum und Treffer eingrenzen, ohne die aktive GLPI-Einheit zu ändern.
- **Ticketmailer:** Konfigurieren und testen Sie zuerst GLPIs eigene SMTP-Einstellungen. Prüfen Sie mit einem berechtigten Zentral-Profil, dass **An** die Anforderer und **CC** die Beobachter vorbelegt, die Testmail genau einmal ankommt und der erzeugte Verlaufseintrag **keine** zweite native GLPI-Benachrichtigung auslöst.
- **Nur im Ticket** (falls aktiviert): Speichern Sie eine öffentliche Testantwort. Prüfen Sie, dass sie im Verlauf erscheint, aber keinen Eintrag im Versandprotokoll erzeugt.
- **Interne Notizen:** Prüfen Sie im Ticket-Dock, dass **E-Mail** und **Interne Notiz** getrennte Texte halten. Für interne Notizen gelten weiterhin GLPIs native Benachrichtigungen für private Einträge.
- **Agentenbenachrichtigungen:** Prüfen Sie GLPIs Benachrichtigungswarteschlange und testen Sie zuerst mit einem einzelnen Profil und einer Testeinheit.

---

## Upgrade einer bestehenden Installation

1. Lesen Sie die [Versionshinweise](https://github.com/rgruenewald/glpi-superpowers/wiki/Versionshinweise-DE) und das [Changelog](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/CHANGELOG.md).
2. Sichern Sie Datenbank und Plugin-Dateien.
3. Falls der **GLPI Marketplace** ein Update anbietet, können Sie es dort installieren. Andernfalls deaktivieren Sie das Plugin, ersetzen `plugins/superpowers/` durch das neue Release-Paket, führen ggf. **Aktualisieren** aus und aktivieren es wieder.
4. Leeren Sie bei fehlenden Übersetzungen den GLPI-Cache, laden Sie offene Sitzungen neu und wiederholen Sie einen kurzen Rauchtest.

> **Klicken Sie bei einem Upgrade niemals auf Deinstallieren.** Dabei werden alle Plugin-Tabellen gelöscht.

---

## Deaktivieren vs. Deinstallieren

- **Deaktivieren:** Stoppt UI-Integration und Hooks, behält aber alle Einstellungen, Benutzerpräferenzen und Ticketmailer-Audit-Tabellen.
- **Deinstallieren:** **Löscht dauerhaft alle Plugin-Tabellen**, einschließlich Moduleinstellungen, Benachrichtigungspräferenzen und Ticketmailer-Versandprotokoll (`glpi_plugin_superpowers_logs`). Sichern Sie benötigte Audit-Daten vorab. Reguläre GLPI-Verlaufseinträge und GLPI-Dokumente bleiben erhalten.

---

## Lokale Entwicklungsumgebung

Mitwirkende können im Repository-Root eine isolierte Docker-+MariaDB-+Mailpit-Umgebung starten (`scripts/dev worktree start`). Details stehen in [CONTRIBUTING.md](https://github.com/rgruenewald/glpi-superpowers/blob/main/CONTRIBUTING.md) und der [Entwicklungs-Installationsanleitung](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/docs/INSTALLATION.md). Diese Umgebung ist nicht für den Produktivbetrieb gedacht.
