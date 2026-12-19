# Agent Notifications

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-EN) · [GLPI Superpowers](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Installation](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-DE)

Agent Notifications verschickt über die GLPI-Warteschlange einen Betreff und einen Ticketlink ohne Tickettext oder Anhänge. Das Modul versendet keine Nachrichten aus Ticketmailer.

**Der Versand ist zunächst aus.** Prüfen Sie die GLPI-Mailkonfiguration und die Verarbeitung der Warteschlange. Öffnen Sie **Konfiguration → Plugins → GLPI Superpowers** mit dem Recht, die Konfiguration zu ändern.

Superpowers arbeitet unabhängig von den E-Mail-Regeln in GLPI und ändert sie nicht. Sind beide Systeme aktiv, können Empfänger mehrere E-Mails zum selben Ereignis erhalten.

Öffnen Sie die Kachel **Agentenbenachrichtigungen**. Wählen Sie nur zentrale Profile aus, die neue Tickets erhalten dürfen. Warten Sie auf **Gespeichert** und schalten Sie das Modul auf der Kachel ein. Laden Sie offene Seiten neu und starten Sie dauerhaft laufende Hintergrundprozesse neu.

Die Profilauswahl schaltet nur die persönlichen Einstellungen frei. Sie abonniert keine Nachrichten. Gespeicherte Einstellungen gelten wieder, sobald das Profil erneut freigeschaltet ist.

## E-Mail-Vorlagen

Superpowers legt für die vier Ereignisse jeweils eine Ticketvorlage in GLPI an. Wählen Sie unter dem Ereignis eine Vorlage aus. **Vorlage bearbeiten** öffnet die Übersetzungen in GLPI. Dort ändern Sie Betreff, Text und HTML. Änderungen gelten überall, wo die Vorlage verwendet wird, auch in GLPI-Regeln. Wenn Sie nur ein Ereignis ändern möchten, kopieren Sie eine gemeinsam genutzte Vorlage zuerst.

Die mitgelieferten Vorlagen enthalten eine englische Standardübersetzung und eine deutsche Übersetzung. GLPI verwendet die Sprache des Empfängers oder die Standardübersetzung. Zur Auswahl stehen Ticketvorlagen mit Standardübersetzung. Sie können festen Text und die Platzhalter `##ticket.id##` und `##ticket.url##` verwenden. Superpowers übergibt keine Ticketinhalte, Notizen oder Anhänge. Fehlt eine passende Vorlage oder enthält die gewählte Übersetzung andere Platzhalter, verschickt Superpowers eine kurze Nachricht mit Ticketlink. Updates erhalten Ihre Änderungen. Bei der Deinstallation entfallen die Zuordnungen, die GLPI-Vorlagen bleiben erhalten.

## Wer erhält welche Nachricht?

Voraussetzung ist ein freigeschaltetes Profil in der jeweiligen Einheit und eine persönlich aktivierte Benachrichtigung für das Ereignis.

- **Neue Tickets** benachrichtigt Sie nur beim Erstellen eines Tickets.
- **Antworten auf nicht zugewiesene Tickets** meldet öffentliche externe Antworten, solange kein Benutzer zugewiesen ist.
- Bei Tickets mit zugewiesenen Benutzern erhalten diese die externen Antworten, sofern ihre Benachrichtigungen aktiv sind.
- Bei einer Zuweisung erhalten nur neu zugewiesene Benutzer eine Nachricht.

Sie erhalten keine Nachricht über Ihre eigenen Aktionen. Interne Antworten, private Notizen und ausdrücklich unterdrückte Ereignisse lösen keine Benachrichtigungen aus.

Unter **Persönliche Einstellungen → Ticketbenachrichtigungen** wählen Sie je Einheit, welche Nachrichten Sie erhalten möchten. Standardmäßig sind alle vier Optionen ausgeschaltet. Untereinheiten übernehmen die nächste übergeordnete Einstellung. Änderungen gelten sofort.

Testen Sie mit einem Beispielticket und einer isolierten Warteschlange. Prüfen Sie Empfänger und Sprache bei einem neuen Ticket. Beim Deaktivieren bleiben die Einstellungen erhalten. Die Deinstallation von GLPI Superpowers löscht auch die persönlichen Einstellungen. Bereits eingereihte Nachrichten bleiben in der Warteschlange.
