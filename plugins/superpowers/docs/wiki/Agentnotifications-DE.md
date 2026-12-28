# Agentenbenachrichtigungen (Agent Notifications)

[Startseite](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Ticket Workspace](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-DE) · [Administratorhandbuch](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-EN) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-PT-BR)

Mit **Agentenbenachrichtigungen** entscheiden Support-Agenten selbst, bei welchen Ticket-Ereignissen sie einen kurzen E-Mail-Hinweis erhalten möchten — zum Beispiel bei neuen Tickets, Kundenantworten oder Zuweisungen.

---

## Für Agenten: Persönliche E-Mail-Hinweise einschalten

Alle Benachrichtigungen sind **standardmäßig ausgeschaltet**, sodass Sie nur die Hinweise erhalten, die Sie bewusst aktivieren.

1. Klicken Sie oben rechts auf Ihr Profilbild und öffnen Sie **Einstellungen** (Persönliche Einstellungen).
2. Wechseln Sie in den Tab **Ticketbenachrichtigungen**.
3. Aktivieren Sie pro Einheit (Abteilung) die gewünschten Hinweise:
   - **Neue Tickets** — ein neues Ticket wird angelegt.
   - **Antworten auf unzugewiesene Tickets** — ein Kunde antwortet auf ein Ticket, das noch niemandem persönlich zugewiesen ist.
   - **Antworten auf zugewiesene Tickets** — ein Kunde antwortet auf ein Ihnen zugewiesenes Ticket.
   - **Ticketzuweisungen** — ein Ticket wird Ihnen neu zugewiesen.

Änderungen wirken sofort. Untereinheiten übernehmen automatisch die Einstellung der nächsthöheren Einheit, solange Sie sie nicht separat überschreiben.

Wenn Sie in mehreren Fenstern unterschiedliche Schalter ändern, bleiben beide Änderungen erhalten. Bei einem Konflikt wird nichts aus dem aktuellen Speichervorgang übernommen. Laden Sie die Seite neu und prüfen Sie die Einstellungen, bevor Sie es erneut versuchen.

**Mehrere Einheiten ändern:** Die Zahl neben jeder Einheit zeigt, wie viele der vier Hinweise aktiv sind. Öffnen Sie **Benachrichtigungen für mehrere Einheiten ändern**, markieren Sie die Einheiten und wählen Sie eine Voreinstellung. Erst **Voreinstellung anwenden** ersetzt alle vier Schalter. Sie können nur Ihre Zuweisungen und Antworten oder nur neue Tickets und Antworten auf nicht zugewiesene Tickets wählen. **Einstellungen übernehmen** entfernt eigene Einstellungen. Ohne übergeordnete Vorgabe bleiben die Hinweise dann aus. Die Option für **ALLE** schaltet die Hinweise für alle aufgeführten Einheiten aus, auch ohne Auswahl. Native GLPI-Regeln bleiben unverändert.

![Tab Ticketbenachrichtigungen in den GLPI-Benutzereinstellungen mit Schaltern je Einheit für alle vier Ereignistypen](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/agent-notifications-prefs-de.png)

**Was Sie per E-Mail erhalten:**
- Die Standardmail enthält einen kurzen Hinweis und einen Ticketlink. Der Wortlaut hängt von der Vorlage ab. Das Modul übergibt **keine Tickettexte oder Anhänge**.
- Das Modul meldet keine eigenen Aktionen, internen Notizen oder Antworten von Personen mit Ticketänderungsrecht oder freigegebenem Agentenprofil in dieser Einheit.
- Für persönliche Zuweisungen und Kundenantworten auf Ihre Tickets müssen Benachrichtigungen auch bei Ihrer Zuweisung im Ticket aktiv sein. Eine stummgeschaltete Zuweisung zählt weiterhin als Zuweisung. Bei reiner Gruppenzuweisung gilt das Ticket für Kundenantworten als **unzugewiesen**.

---

## Für Administratoren

Agentenbenachrichtigungen nutzen die **native GLPI-Benachrichtigungswarteschlange** und versenden niemals in Ticketmailer verfasste E-Mails.

### 1. Modul aktivieren und Profile freigeben
1. Prüfen Sie die GLPI-E-Mail-Einstellungen und die automatische Abarbeitung der Benachrichtigungswarteschlange.
2. Öffnen Sie **Konfiguration → Plugins → GLPI Superpowers** mit Berechtigung zum Ändern der Konfiguration.
3. Öffnen Sie die Kachel **Agentenbenachrichtigungen** und wählen Sie nur Zentral-Profile aus, die für eingehende Tickets berechtigt sind.
4. Warten Sie auf **Gespeichert**, schalten Sie das Modul ein, laden Sie geöffnete Seiten neu und starten Sie ggf. langlebige Worker neu.

Die Profilauswahl schaltet für diese Benutzer den Tab **Ticketbenachrichtigungen** frei, ohne sie automatisch anzumelden. Gespeicherte Benutzereinstellungen bleiben erhalten, wenn ein Profil oder das Modul vorübergehend deaktiviert wird.

> **Hinweis zu Regelkonflikten:** Agentenbenachrichtigungen arbeiten unabhängig von nativen GLPI-Benachrichtigungsregeln und ändern diese nicht. Sind beide Systeme für dasselbe Ereignis aktiv, erhalten angemeldete Agenten unter Umständen doppelte E-Mails. Prüfen Sie bestehende Regeln vor dem Rollout.

### 2. E-Mail-Vorlagen anpassen
GLPI Superpowers legt vier GLPI-Ticketvorlagen an (eine pro Ereignis). Wählen Sie unter dem jeweiligen Ereignis eine Vorlage und klicken Sie auf **Vorlage bearbeiten**, um Betreff, Klartext und HTML direkt in GLPI anzupassen.

- **Unterstützte Platzhalter:** `##ticket.id##` und `##ticket.url##` (oder keine). Ticketinhalte, Notizen und Anhänge werden bewusst nie an diese Vorlagen übergeben.
- **Sprache:** Maßgeblich ist die GLPI-Sprache des Empfängers. Die mitgelieferten Vorlagen enthalten Deutsch, Englisch, Französisch, Italienisch, Portugiesisch (Brasilien) und Spanisch. Eine eigene regionale Übersetzung hat Vorrang, etwa Französisch (Kanada) vor Französisch (Frankreich). Fehlt eine passende Übersetzung, gilt die Standardfassung der Vorlage, ab Werk Englisch. Ohne nutzbare Vorlage erhalten Sie einen kurzen Hinweis mit Ticketlink.
- **Geteilte Vorlagen:** Änderungen an einer Vorlage, die auch von nativen GLPI-Regeln genutzt wird, wirken sich auf beide aus. Kopieren Sie die Vorlage vorab, wenn Sie nur ein Ereignis anpassen möchten.
- **Updates & Deinstallation:** Updates bewahren Vorlagenänderungen. Deaktivieren behält Einstellungen und Präferenzen; Deinstallieren entfernt Plugin-Einstellungen und Benutzerpräferenzen (GLPI-Vorlagen und bereits eingereihte Mails bleiben erhalten).
