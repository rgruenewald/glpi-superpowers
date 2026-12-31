# Administratorhandbuch

[Startseite](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Installation](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-DE) · [Benutzerhandbuch](https://github.com/rgruenewald/glpi-superpowers/wiki/Benutzerhandbuch-DE) · [Fehlerbehebung](https://github.com/rgruenewald/glpi-superpowers/wiki/Fehlerbehebung-DE)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-EN) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-PT-BR)

Technische Konfigurationsreferenz für GLPI-Administratoren von **GLPI Superpowers 4.x** unter GLPI 12.0.x (PHP ≥ 8.3).

---

Das Plugin verwendet die Sprache Ihres GLPI-Benutzerkontos. Deutsch, Englisch, Französisch, Italienisch, Portugiesisch (Brasilien) und Spanisch sind verfügbar. Für andere Sprachen verwendet das Plugin Englisch. Sie brauchen keine separate Sprache im Plugin einzustellen.

## Module einrichten

Öffnen Sie **Konfiguration → Plugins → GLPI Superpowers** (`front/config.php`) mit Konfigurations-`UPDATE`-Recht. Alle **acht Module** starten nach einer Neuinstallation **ausgeschaltet**.

![Sieben Module, nur Ticket Workspace ist aktiv](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/module-hub-en.png)

- Klicken Sie auf eine Kachel, um Einstellungen anzupassen; der Schalter auf der Kachel aktiviert oder deaktiviert das Modul sofort.
- Beim Ausschalten werden Hooks und UI gestoppt, alle Einstellungen bleiben erhalten. Laden Sie offene Browser-Tabs nach Moduländerungen neu.
- **Einrichtung erforderlich** bedeutet, dass das Modul ausgeschaltet ist. Wenn Sie eine Ansicht, eine Navigationsfunktion oder eine eigene Gestaltung einschalten und alle Voraussetzungen erfüllt sind, wird das zugehörige Modul sofort aktiv.
- Das Mini-Dashboard allein genügt, um Ticket Workspace zu aktivieren. Wenn Sie das Modul in der Übersicht ausschalten, bleibt die globale GLPI-Einstellung für das Mini-Dashboard erhalten.
- Änderungen an bestehenden Funktionen und reine Profilkorrekturen schalten kein Modul ein. Verwenden Sie den Schalter in der Modulübersicht. Auf den Detailseiten können Sie das Modul auch über **Aktiv** oder **Inaktiv** neben der Überschrift umschalten.
- Wenn Sie eine Funktion ohne zugewiesene Profile wählen, öffnet sich die Profilauswahl. Mit dem ersten Profil speichern Sie beide Einstellungen zusammen. Entfernen Sie das letzte Profil, fragt das Plugin nach: Entweder wird die Funktion auf den GLPI-Standard zurückgesetzt oder das Modul wird ausgeschaltet, wenn keine nutzbare Funktion übrig bleibt.
- Profilauswahlen steuern **ausschließlich die UI-Verfügbarkeit** — sie erteilen niemals GLPI-Ticket-, Einheits- oder Suchrechte.

### Performance

Auf Startseite und Ticketliste lädt GLPI fällige Dashboard-Aktualisierungen einmal nach, sobald das Dashboard wieder sichtbar ist. Aktivieren Sie die automatische Aktualisierung wie gewohnt in GLPI. Erstaufruf, manuelle Aktionen und Ticketsuche bleiben unverändert.

Wenn Sie in einem anderen Tab das Profil oder die Entität wechseln, laden Sie diese Seite neu. Das neue Profil hat möglicherweise keinen Zugriff auf das bisherige Dashboard.

**Workspace-Ticketliste: Aktualisierungsintervall nach einer Minute Inaktivität (Sekunden)**: Standard sind 15 Sekunden. Bei 30, 60 oder 120 Sekunden prüft die Liste auch bei gespeicherten Suchen sofort bei Tab-Rückkehr oder Mausbewegung, ob eine Aktualisierung fällig ist. Bearbeitung und Auswahl pausieren die Aktualisierung weiterhin. Bei diesen längeren Intervallen pausiert die Aktualisierung auch, solange der Tastaturfokus in der Ergebnisliste liegt. Ein aufgeklappter aktiver Bereich im vertikalen Menü allein hält sie nicht an.

Wenn sich die Workspace-Seitenleiste beim Vergrößern des Fensters automatisch öffnet, fordert sie die gespeicherten Ticketsuchen nur einmal an. GLPI berechnet die Trefferzahlen wie gewohnt.

Die Systemprüfung liest den Status von PHP OPcache und den Debug-Modus der Sitzung. Die optionale lokale Messung erfasst auch Ticketdetails, globale Suche und Wissensdatenbank. Seitenladezeiten für alle Benutzer lokal messen. Bei aktivem Modul die Startseite neu laden und unten „Seitenaufbau“ aufklappen (nur für Administratoren). Keine Speicherung oder Übertragung.

Beide Zeiten zählen ab dem Seitenaufruf. Nicht addieren. Die Anzahl kann unvollständig sein und zählt auch Dateien aus dem Cache. Wann die Seite bedienbar war, zeigen diese Werte nicht. Dieselbe Seite mit gleichem Profil und vergleichbarem Cache mehrmals neu laden und die Werte vergleichen. Das Abschalten greift beim nächsten vollständigen Laden. `window.superpowersTiming`: `responseMs`, `loadMs`, `resources`.

Bei 30, 60 oder 120 Sekunden pausieren automatische Abfragen auch außerhalb des sichtbaren Bereichs. Das Performance-Modul lädt je nach Ansicht das Skript für die Suche oder die Detailfelder vor. Bei lokaler Messung zeigt die Browser-Konsole mit `performance.getEntriesByName("superpowers:workspace-ready")[0]?.startTime` die Millisekunden ab dem Seitenaufruf bis zur ersten erfolgreichen Prüfung: Das Suchfeld oder der Schalter für die Ticketdetails ist eingerichtet, sichtbar und in der Mitte erreichbar. Ohne erfolgreichen Treffer fehlt der Wert. Er misst weder die gesamte Seite noch die Antwortzeit eines Klicks.

Nur die Seite mit den Performance-Einstellungen prüft, ob PHP OPcache voll ist, ob PHP in das lokale GLPI-Cacheverzeichnis schreiben darf, ob das allgemeine Abfrageprotokoll der Datenbank aktiv ist und ob automatische Aktionen im GLPI-Modus warten. Wartend heißt nicht überfällig. Prüfen Sie vor der Umstellung auf CLI die Aufgabenplanung des Systems. Die Prüfung testet weder externe Caches noch die CLI-Ausführung. Fehlen Rechte oder Informationen, bleibt der Status unbekannt.

### Navigation & Darstellung

- **Menü & Layout:** Legt die GLPI-Menüposition fest (`Links` oder `Oben`, ändert den GLPI-Systemstandard; persönliche Einstellungen haben Vorrang).
- **Kopfleiste & Navigation:** Wählen Sie je Profil **Superpowers** oder **GLPI Standard**.
  - **Kompakt** bündelt angepinnte Schnellzugriffe, globale Suche (`Strg+K` / `⌘K`) und **Neue E-Mail** in einer einzigen oberen Zeile; **Erweitert** behält die zweite Zeile.
  - Pinnen oder sortieren Sie GLPI-Menüeinträge per **+** / Drag-and-drop (`Alt + ←/→`). Benutzer sehen nur Ziele, für die ihr Profil berechtigt ist; **GLPI-Menü** bietet jederzeit Zugriff auf das Originalmenü.
- **Logo & Farben:** Laden Sie ein PNG/JPG/WebP-Logo hoch (bis 2 MB) oder importieren Sie einmalig per direkter HTTPS-URL (gespeichert wird nur eine skalierte lokale PNG-Kopie). Wählen Sie rechteckige, abgerundete oder runde Darstellung sowie **Hellmodus**- und **Dunkelmodus**-Farbpaletten inkl. Kontrastwarnungen.
- **Startseite & Links:** Konfigurieren Sie Logo-Ziel und einmalige Agenten-Startseite pro Sitzung (`Ticketübersicht` oder `GLPI Standard`) getrennt nach Profil. Für **Ticketübersicht** gilt diese Reihenfolge: zugängliche persönliche Standardsuche, zugängliche geteilte Startsuche, verfügbares Filterpreset, normale Ticketübersicht. Ein direkter Ticketlink bleibt erhalten.

### Ticketregeln

Änderungen an den Regeln werden sofort gespeichert. Schalten Sie das Modul separat ein. Die Regeln gelten serverseitig für alle Einheiten, unabhängig vom Ticket Workspace. Anfangs bleibt das GLPI-Verhalten unverändert.
![Ticketregeln für Eröffnungsdatum, Beobachterantworten, Schließung und Ablehnung](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticket-rules-en.png)


- Der Datumsschutz verhindert nachträgliche Änderungen des Eröffnungsdatums. Ausnahmen richten sich nach dem aktiven Profil und erteilen keine zusätzlichen Rechte.
- Öffentliche Antworten reiner Beobachter können Tickets auf „Wartend“ belassen oder die Bearbeitung fortsetzen. Ohne Zuweisung setzt GLPI das Ticket dann auf „Neu“. Private Notizen und Personen mit weiteren Ticketrollen sind ausgenommen.
- Wählen Sie die Lösungstypen, bei denen ein Ticket sofort geschlossen werden soll. Die reguläre Schließfrist der Einheit bleibt unverändert.
- Nur die ausdrückliche Ablehnung über das GLPI-Formular löst die Ablehnungsregel aus. Wählen Sie dafür Lösungstypen und einen Zielstatus: Neu, In Bearbeitung oder Geschlossen. Die Zuweisung bleibt unverändert. Ohne Auswahl und bei normalen Antworten gilt der GLPI-Standard. Die Regel kann keine bereits geschlossene Lösung zur Ablehnung anbieten.

### Weitere Modulhandbücher

- [Ticket Workspace](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-DE#für-administratoren) — Seitenleiste, Standardfilter, JSON-Suchgruppen, Ticketdetails und kontrollierte Weiterleitung
- [Wissensdatenbank](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-DE#für-administratoren) — vereinfachte Artikel-/FAQ-Leseansicht
- [Agentenbenachrichtigungen](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-DE#für-administratoren) — Opt-in-Benachrichtigungen über die GLPI-Warteschlange und Vorlagen

---

## Spamschutz

Aktivieren Sie als Super-Admin den **Spamschutz** und pausieren Sie den Abruf. Richten Sie einen eigenen GLPI-Empfänger mit festem Port, **Superpowers IMAP**, TLS mit Zertifikatsprüfung, UIDPLUS und From als Antragsteller ein. Legen Sie vor abweichenden oder dynamischen Mailregeln eine Regel mit dem Empfänger als einziger Gleichheitsbedingung an. Weisen Sie die Einheit nur in GLPI zu. Der Spamschutz gilt automatisch auch für neue Superpowers-IMAP-Empfänger. Unter **Ausnahmen** können Sie einzelne Empfänger ausschließen. Prüfen Sie Ausnahmen nach Änderungen am Postfach oder an der Einheit erneut. Unklare Zuordnungen stoppen den Abruf. Normale IMAP-Empfänger umgehen den Filter. Verwenden Sie für Eingang, angenommene und abgelehnte Nachrichten unterschiedliche Ordner. Jede Charge prüft das gesamte Auditprotokoll. Beobachten Sie mit wachsendem Protokoll die Abrufdauer.

Verwenden Sie nur Ablehnungsregeln ohne Antwort. Pausieren Sie den Abruf vor Regeländerungen. Nachrichten in Quarantäne zählen zum gemeinsamen Abruflimit. Meldet das Mailgate-Protokoll einen unterbrochenen Import, pausieren Sie den Empfänger. Gleichen Sie UIDVALIDITY und UID mit dem Postfach ab und prüfen Sie Tickets und Folgeeinträge vor einer manuellen Wiederherstellung. Die Nachricht bleibt im Postfach und wird nicht automatisch erneut importiert.

Jede Abrufrunde berücksichtigt die Nachrichten, die zu ihrem Beginn vorliegen. Neue Nachrichten kommen in der nächsten Runde an die Reihe. So können auch zuvor nicht lesbare Nachrichten erneut geprüft werden, selbst wenn laufend neue E-Mails eintreffen.

Ausnahmen werden automatisch gespeichert. Superpowers verwendet die From-Adresse, prüft aber nicht, ob sie echt ist. Lassen Sie gefälschte Absender durch Ihre Mailinfrastruktur filtern. Eine Sperre gilt nicht für direkte Antworten von Beteiligten mit GLPI-Antwortrecht auf ein offenes Ticket derselben Einheit. Die Ticketnummer allein genügt nicht.

Nur Super-Admins verwalten Domains, Schutzlisten, Wiederherstellung, endgültige Löschung und das separate Audit. Schutz hat Vorrang. Eine beschädigte Auditkette verhindert weitere Journaleinträge. Eine komplette Datenbankrücksicherung ist lokal nicht erkennbar. Kontrollieren Sie **SpamRetention**: Der Job löscht verschlüsselte Originale auch nach Freigabe standardmäßig nach 30 Tagen (1–365). Pausieren Sie den Abruf und klären Sie offene Importe vor dem Abschalten. Bei ausgeschaltetem Modul ruft GLPI die E-Mails ungefiltert ab. Vor dem Deaktivieren des gesamten Plugins alle Empfänger auf IMAP zurückstellen. Die Deinstallation löscht die Plugindaten.

Nur Super-Admins dürfen in beiden Listen Muster mit Sternchen anlegen und ändern. Schutz hat Vorrang. Beispiele für alle Adressen einer Domain, ein Präfix, Subdomains und verschiedene Endungen: `*@example.org`, `news-*@example.org`, `*@*.example.org`, `*@example.*`.

Super-Admins ändern die Aufbewahrungsdauer direkt in der Quarantäne.

![Gesperrte Absender](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/spam-list-en.png)

## Ticketmailer: Geltungsbereich & Berechtigungen

Ticketmailer ist ein **ticketbezogener E-Mail-Versandclient**, kein Postfach und keine Warteschlange. Es gibt keinen IMAP-Abruf, keine dauerhaften Entwürfe, keine Retry-Queue und keine eigene SMTP-Konfiguration. Eingehende Antworten laufen weiterhin über Ihre GLPI-E-Mail-Kollektoren.

- **Auf Tickets antworten:** Erfordert Zentral-Oberfläche, Einheitszugriff, Ticket-`READ` + `UPDATE`, Recht zum Erstellen von Nachverfolgungen sowie ein berechtigtes Profil / passende Antwortrichtlinie.
- **Proaktive Neue E-Mail:** Erfordert Zentral-Oberfläche sowie Ticket-`CREATE`, `READ` und `UPDATE` in der gewählten Absendereinheit.
- **Audit & Anhänge:** Versandprotokoll, Nachrichtendetails und Dateidownloads prüfen `Ticket::canViewItem()`.
- **Administration:** Erfordert GLPI-Konfigurations-`UPDATE`.

---

## Versandtransport & Absenderauflösung

- Konfigurieren und testen Sie SMTP in GLPIs zentralen E-Mail-Einstellungen. Ticketmailer sendet direkt über `GLPIMailer` und nutzt **niemals** die GLPI-Benachrichtigungswarteschlange für verfasste E-Mails.
- Jeder validierte Versand führt **genau einen SMTP-Versuch** aus — ohne automatische Wiederholung.
- **Antworten:** Absenderadresse und -name stammen aus der Einheit des Tickets.
- **Neue E-Mail:** Der Benutzer wählt eine berechtigte Absendereinheit; diese bestimmt Absender, Ticketeinheit, Vorlage und Signatur, ohne die aktive GLPI-Einheit des Benutzers umzuschalten.

---

## Einheitsvorlagen, Signaturen & Antwortrichtlinie

Unter **Ticketmailer → Antworten und Ticketverlauf** wählen Sie die Zentral-Profile aus, die Ticketmailer nutzen dürfen (alle übrigen Profile behalten native GLPI-Aktionen).

Aktivieren Sie dort bei Bedarf **Öffentliche Antwort ohne E-Mail**. Die Option ist bei einer Neuinstallation aus.

Unter **Aktionen & Felder** können Sie **Lösung** und **Genehmigung anfordern** direkt anzeigen lassen. Beide Optionen sind zunächst aus. Die Schaltflächen erscheinen nur, wenn GLPI die Aktion im jeweiligen Ticket erlaubt und sie in den Ticketdetails nicht ausgeblendet ist. **Übergeordnete Einheiten beim Absender** zeigt zusätzlich den Pfad der Einheit an, ohne die verfügbaren Absender zu ändern.

Unter **Vorlage je Einheit** und **Ticketerstellung** filtert die Suche schon beim Tippen über alle zugänglichen Einheiten. Jede Seite zeigt bis zu 20 Treffer. Wenn Sie eine Vorlage ändern, aktualisiert sich die effektive Vorlage auch für die angezeigten Untereinheiten, die sie erben.

| Einstellung | Zweck |
| --- | --- |
| **Benachrichtigungsvorlage** | Liefert Ausgangsbetreff und bearbeitbare Signatur (aktiviert keinen Versand über die Benachrichtigungs-Engine). |
| **Signatur** | Bereinigte Rich-Text-Signatur mit unterstützten Variablen (wird bei Leere über die Einheitshierarchie geerbt). |
| **Status „Wartend“ vorauswählen** | Wählt **Wartend** unter **Status danach** vor, sofern zulässig. |
| **Neuester Verlaufseintrag zuerst** | Steuert die angezeigte Sortierung des Ticketverlaufs. |
| **Antwortrichtlinie nach Profil** | Legt die Antwortrichtlinie für ein Profil fest. |

### Rangfolge der Antwortrichtlinie

Auswertung in Reihenfolge: **exakte Einheit + Profil** → **Einheitsstandard** → **globaler Standard (`Verfügbar`)**.

Die drei gespeicherten Werte `Verfügbar`, `Hervorgehoben` und `Nativ ausblenden` ändern die Darstellung der Antwortschaltfläche nicht. Sie bleiben aus Kompatibilitätsgründen erhalten.

**Schaltfläche Antworten anzeigen** ist standardmäßig aktiviert. Wer mit Ticketmailer antworten darf, sieht dessen Schaltfläche **Antworten** statt des nativen GLPI-Menüeintrags. Wenn Sie die Option deaktivieren, bleibt der native Eintrag unverändert. Die Antwortrichtlinie überschreibt diese Einstellung nicht.

---

## Manuelle Ticketerstellung

Unter **Ticketmailer → Ticketerstellung** legen Sie den **Globalen Standard** für bestehende und neue Einheiten fest. Ohne Auswahl gilt **GLPI-Standard**. Eigene Einstellungen bleiben erhalten: Das Profil hat Vorrang vor der Einheit, die Einheit vor dem globalen Standard. Um eine Ausnahme aufzuheben, wählen Sie für die Einheit **Globaler Standard** oder für das Profil **Standard der Einheit**.

- **`GLPI Standard` (Standard):** Hält natives **Ticket erstellen** und **Neue E-Mail** getrennt.
- **`Nur Ticketmailer`:** Leitet zentrales **Ticket erstellen** und **Hinzufügen** in der Ticketliste auf den Ticketmailer-Composer (`front/new.php`) um und blockiert native zentrale Formular-/Kanban-Schnellerstellung. Self-Service, E-Mail-Kollektoren, APIs und automatisierte Erstellung bleiben unberührt.
  - *Vor Aktivierung:* Testen Sie Absenderadressen, SMTP, Erstell-/Lese-/Änderungsrechte sowie Pflichtfelder in Ticketvorlagen zuerst mit einem Profil.

---

## Empfänger, Postfach-Schutz & Verlaufs-Invarianten

- **Vorbelegung:** Anforderer → `An`; Beobachter → `CC`; Bearbeiter werden **nicht** automatisch ergänzt. Limit: **50 Empfänger gesamt** über `An`, `CC` und `BCC`. Antworten erlauben reines BCC; **Neue E-Mail** erfordert mindestens einen `An`-Empfänger. Ungültige Adressen werden serverseitig abgewiesen.
- **Postfach-Schutz (Best Effort):** Vergleicht normalisierte Empfänger mit gültigen E-Mail-Logins aktiver `glpi_mailcollectors` und verlangt bei Treffer eine explizite CSRF-geschützte Bestätigung. Aliase, Weiterleitungen und Nicht-E-Mail-Logins werden **nicht** erkannt.
- **Verlauf & `_disablenotif=1`:** Ein erfolgreicher SMTP-Versand legt genau ein öffentliches `ITILFollowup` mit `_disablenotif=1` an, sodass keine doppelte native Benachrichtigungsmail entsteht.
- **Interne Notizen:** Binden GLPIs natives privates `ITILFollowup`-Formular im selben Dock ein und umgehen Ticketmailers SMTP-/Audit-Pipeline vollständig. **Native Benachrichtigungen für private Einträge gelten weiterhin.**
- **Anhänge:** Gesendete Uploads werden unter `GLPI_PLUGIN_DOC_DIR/superpowers/` abgelegt und als GLPI-Ticketdokumente verknüpft (ohne Dokument-Benachrichtigung). Download-Links prüfen `Ticket::canViewItem()`.
- **Unvollständige Ergebnisse:** Versand (`status=sent`) und Verlaufsdokumentation (`timeline_status=recorded`) werden getrennt geführt. Schlägt nach erfolgreichem SMTP-Versand der Verlaufseintrag oder die Dokumentverknüpfung fehl, gilt der Vorgang als **unvollständig** — ohne erneuten SMTP-Versuch.

---

## Datenschutz, Aufbewahrung und Deinstallation

> **Bewusste BCC-Sichtbarkeit:** Vollständige BCC-Adressen werden gespeichert und sind für **jeden Benutzer mit Ticket-Leserecht** im Verlaufseintrag und im Auditdetail sichtbar. Nur in den sichtbaren `To`/`CC`-Headern der ausgehenden E-Mail wird BCC ausgeblendet. Stimmen Sie dies vor dem Rollout mit dem Datenschutz ab.

- **Gespeicherte Daten:** Empfängerlisten, Betreff, bereinigter HTML-/Klartext, Anhangsmetadaten, Auditstatus (`glpi_plugin_superpowers_logs`), Modulkonfiguration und Benutzerpräferenzen liegen in der GLPI-Datenbank; ausgehende Dateien unter `GLPI_PLUGIN_DOC_DIR/superpowers/` sowie als GLPI-Dokumente. Sichern Sie beides im Backup. Eine automatische Aufbewahrungsfrist gibt es nicht.
- **Deaktivieren vs. Deinstallieren:** Deaktivieren behält alle Tabellen. Deinstallieren **löscht alle Plugin-Tabellen einschließlich des Audit-Logs**. Exportieren Sie benötigte Nachweise vorab. Siehe [Installation und Updates](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-DE).
