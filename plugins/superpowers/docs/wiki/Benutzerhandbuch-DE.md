<!-- markdownlint-disable MD013 -->

# Benutzerhandbuch: E-Mails & interne Notizen (Ticketmailer)

[Startseite](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Ticket Workspace](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-DE) · [Fehlerbehebung](https://github.com/rgruenewald/glpi-superpowers/wiki/Fehlerbehebung-DE)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-EN) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-PT-BR)

Mit **Ticketmailer** antworten Sie Kunden direkt aus einem Ticket per E-Mail, starten neue E-Mail-Unterhaltungen oder schreiben interne Notizen für Ihr Team — ohne GLPI zu verlassen.

> **Gut zu wissen:** Welche Schaltflächen und Optionen Sie sehen, hängt von Ihren Rechten und den Einstellungen Ihres Administrators ab.

## Schnellstart: Auf ein Ticket antworten

1. Öffnen Sie ein Ticket und klicken Sie auf **Antworten** (oder **E-Mail antworten**).
2. Prüfen Sie die Empfänger (**An**, **CC**, **BCC**) und den **Betreff**.
3. Schreiben Sie Ihre Nachricht und hängen Sie bei Bedarf Dateien an.
4. Prüfen Sie **Status danach** (z. B. aktuellen Status behalten, auf **Wartend** setzen oder als **Gelöst** markieren).
5. Klicken Sie einmal auf **Senden**. Ihre gesendete E-Mail erscheint direkt im Ticketverlauf.

> **Wichtig zu BCC:** Adressen im Feld **BCC** sind für die E-Mail-Empfänger unsichtbar. **Innerhalb von GLPI kann jedoch jeder, der das Ticket öffnen darf, die vollständige BCC-Liste** im Verlauf und im Versandprotokoll sehen. Nutzen Sie BCC daher nicht für Adressen, die vor Kollegen mit Ticketzugriff geheim bleiben müssen.

---

## Als Spam markieren

Prüfen Sie im Ticketmailer oder über die optionale Schnellaktion im Ticket Workspace Ticket und Absender. Beide verfügbaren Optionen sind vorausgewählt. Entfernen Sie einen Haken, wenn Sie nur dieses Ticket in den Papierkorb verschieben oder nur den genauen Absender für alle gefilterten Empfänger sperren möchten. Bestätigen Sie ausdrücklich. Andere Tickets bleiben unverändert. Prüfen Sie vor der Bestätigung die From-Adresse der eingegangenen E-Mail. Bei Weiterleitungen ist das die Adresse des Weiterleitenden, nicht die im Text zitierte Adresse.

Wählen Sie höchstens 50 Tickets auf einmal aus.

Filtern Sie nach Namen. Links öffnen Benutzer und Einheiten, sofern Sie darauf zugreifen dürfen. Die Quarantäne zeigt Betreff und Löschdatum. Die Textvorschau lädt keine Bilder oder Anhänge und gibt die Nachricht nicht frei. Große oder beschädigte Nachrichten haben unter Umständen keine Vorschau.

Klicken Sie zum Sortieren auf einen Spaltentitel. Über das Trichtersymbol kombinieren Sie Filter. Zurücksetzen löscht alle Filter des Reiters.

![Als Spam markieren](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/spam-mark-en.png)

Unter **Support → Spamschutz** können Agenten Adressen sperren und auch fremde Adresssperren aufheben. Suchen Sie nach Adresse oder Domain, filtern Sie nach Agent, Einheit oder Datum und prüfen Sie Treffer, Verlauf und entfernte Sperren. Entsperren gilt nur für neue Nachrichten. Gesperrte Mails erzeugen weder Ticket noch automatische Antwort. Mit Zugriff auf die Einheit und alle ihre Tickets können Sie eine E-Mail einmal freigeben. GLPI prüft die Empfängerregeln und legt ein Ticket an oder fügt eine berechtigte Antwort einem offenen Ticket hinzu. Unsichere Zuordnungen bleiben in Quarantäne. Die Sperre bleibt bestehen. GLPIs Grenzen für Anhänge gelten weiter.

## Öffentlich speichern, ohne eine E-Mail zu senden

Wenn **Öffentliche Antwort ohne E-Mail** aktiviert ist, wählen Sie unter **Antworten** zwischen **E-Mail** (vorausgewählt) und **Nur im Ticket**. Beim Wechsel bleiben Text und neu hochgeladene Dateien erhalten. Empfänger, Betreff, Versandoptionen, Verlauf und ausgewählte Ticketdateien gelten nur für die E-Mail und bleiben beim Zurückwechseln erhalten. Entfernen Sie eingebettete Bilder vor dem Veröffentlichen. Prüfen Sie den Status und wählen Sie **Öffentlich speichern ohne E-Mail**. Bei **Gelöst** wählen Sie **Öffentliche Lösung ohne E-Mail speichern**. Das legt eine Lösung an, keinen zusätzlichen Beitrag.

Der Text ist **für Ticketleser sichtbar**. Es entsteht weder eine E-Mail noch ein Eintrag im Versandprotokoll. Für vertrauliche Informationen nutzen Sie **Interne Notiz**. **Senden** erfordert weiterhin einen Empfänger. Prüfen Sie nach einer Unterbrechung zuerst das Ticket.

## 1. Eine E-Mail-Antwort schreiben

Mit einem Klick auf **Antworten** öffnet sich der E-Mail-Editor direkt im Ticket, sodass Sie den bisherigen Verlauf beim Schreiben im Blick behalten.

![Ticketmailer-E-Mail-Editor direkt im GLPI-Ticket mit An, CC, BCC, Betreffkennung, Rich-Text-Editor, Anhängen, Vorlagen und Status danach](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-reply-de.png)

- Brauchen Sie mehr Platz? Ziehen Sie die Trennlinie oder klicken Sie auf **−**, um den Editor vorübergehend zu minimieren.
- Mit **×** (oder **Änderungen verwerfen**) leeren Sie Ihre unfertige Nachricht nach Bestätigung.
- **Hinweis:** Nicht gesendete Nachrichten werden nicht dauerhaft gespeichert. Wenn Sie die Seite neu laden oder das Ticket verlassen, geht der ungesendete Text verloren.

### Empfänger auswählen

- **An** wird automatisch mit den Anforderern des Tickets vorausgefüllt.
- **CC** wird automatisch mit den Beobachtern des Tickets vorausgefüllt.
- Zugewiesene Bearbeiter werden **nicht** automatisch hinzugefügt.
- Klicken Sie auf **+ CC** oder **+ BCC**, um weitere Felder einzublenden.

Sie können insgesamt bis zu **50 Empfänger** angeben (An, CC und BCC zusammen):

- **Kollegen und GLPI-Benutzer:** Tippen Sie mindestens zwei Zeichen eines Namens, Logins oder einer E-Mail-Adresse ein und wählen Sie einen Vorschlag aus.
- **Externe Empfänger:** Tippen oder fügen Sie beliebige E-Mail-Adressen direkt ein. Mehrere Adressen trennen Sie mit Komma, Semikolon oder Zeilenumbruch.
- Über das **×** an einer Adresse entfernen Sie diese wieder.

Enthält eine Adresse einen Tippfehler, weist GLPI vor dem Versand darauf hin — keine Adresse wird stillschweigend ausgelassen.

### Betreff und Zuordnung von Antworten

Neben dem Betreff sehen Sie eine feste Kennung wie **`[GLPI #123]`**. Die Kennung hilft dem GLPI-E-Mail-Kollektor, Antworten dem Ticket zuzuordnen. Ticketmailer selbst ruft keine E-Mails ab.

Aktivieren Sie **Versandoptionen → Ohne Ticketnummer senden** nur, wenn Sie bewusst eine neue E-Mail-Unterhaltung beginnen möchten. **Antworten auf eine solche Mail können ein neues Ticket erzeugen.**

### Vorlagen und Wissensdatenbank nutzen

Setzen Sie den Cursor in die Antwort oder interne Notiz und öffnen Sie **Vorlagen & Wissen**. **Alle** durchsucht Antwortvorlagen, Lösungsvorlagen und Wissensartikel gemeinsam. Ohne Suchbegriff schlägt GLPI Artikel zum Tickettitel vor. Bei nur einer verfügbaren Quelle entfällt der Umschalter. Ein Plus hinter der Trefferzahl bedeutet, dass Sie weitere Treffer laden können.

Der Suchbegriff bleibt beim Filtern erhalten. Wählen Sie einen Treffer mit der Maus oder den Pfeiltasten für die Vorschau aus. **Esc** schließt die Auswahl ohne Änderung. Erst **Einfügen** übernimmt den Text an der Cursorposition, ohne den Ticketstatus zu ändern. Prüfen Sie vor dem Senden, ob der Inhalt für den Empfänger bestimmt ist.

Treffer sind nach Quelle gruppiert. Die Vorschau zeigt die Einheit, sofern GLPI sie mitliefert. Bei gleichnamigen Vorlagen steht sie auch am Treffer.

**Eigene Texte hinterlegen:** Unter **+ Neu** erscheinen nur die erlaubten Aktionen. Bei einer einzigen Aktion öffnet sich gleich das Formular. Wählen Sie für Vorlagen die Einheit und geben Sie Titel und Text ein. Die Ticketeinheit ist nach Möglichkeit vorausgewählt. **Speichern** legt die Vorlage nur an. **Speichern und einfügen** setzt sie zusätzlich an die Cursorposition. Beide Aktionen lassen Status und Versand unverändert.

Wählen Sie **Aus aktueller Antwort** oder **Aus aktueller interner Notiz**, um mit dem Text Ihres Entwurfs zu beginnen. Bei einem leeren Entwurf entfällt diese Option. Haben Sie vor dem Öffnen eine Passage markiert, wählen Sie den gewünschten Vorlagen- oder Artikeltyp unter **Markierung** oder unter **Ganze Antwort** bzw. **Ganze interne Notiz**. Bei einer internen Notiz müssen Sie die Übernahme bestätigen. Prüfen Sie den unformatierten Text und entfernen Sie vertrauliche und personenbezogene Angaben. **Speichern** legt die Vorlage an, ohne den Text erneut ins Ticket einzufügen. **Zurück zur Suche** kehrt zu den bisherigen Treffern zurück.

**Wissensartikel** werden ohne Zielgruppe und nicht als FAQ angelegt. Über **Artikel öffnen** können Sie in GLPI die Sichtbarkeit festlegen. Je nach Berechtigung können Sie einen Artikel aus der Vorschau heraus in einem neuen Tab bearbeiten oder über **Fehler melden** einen Artikelkommentar speichern. Der Kommentar ist für Leser mit Kommentarrecht sichtbar. Er erstellt kein eigenes Ticket und garantiert keine Benachrichtigung.

---

## 2. Dateien und Ticketverlauf anhängen

Neue Anhänge gehören zunächst nur zu dieser Antwort. Nach 24 Stunden ab dem Öffnen der Antwort entfernt die nächste Bereinigung nicht verwendete Uploads. Bereits versendete Anhänge bleiben erhalten.

Vorschau und Versand lassen automatisch angehängte Verlaufskopien früherer Antworten aus. Manuelle Zitate, ältere unmarkierte Inhalte und die vollständigen Nachrichten im Ticket bleiben erhalten.

### Neue Dateien oder Screenshots hinzufügen

- Klicken Sie auf **Dateien anhängen** oder ziehen Sie Dateien einfach in das Upload-Feld.
- Bilder im Text fügen Sie direkt per Einfügen (Strg+V) oder über das Bild-Symbol im Editor hinzu.
- Nach dem Versand werden hochgeladene Dateien automatisch am Ticket gespeichert, sodass Sie oder Kollegen sie bei späteren Antworten wiederverwenden können.

### Vorhandene Ticket-Dateien mitversenden

Öffnen Sie **Ticketdateien**, um Anhänge auszuwählen, die bereits am Ticket oder an öffentlichen Antworten hängen. Dateien aus privaten internen Notizen erscheinen hier **nie** und können nicht versehentlich an Kunden geschickt werden.

Für reine Textdateien und unterstützte Bildformate erscheint beim Überfahren mit der Maus oder beim Tastaturfokus eine Vorschau. Markieren Sie die gewünschten Dateien und schließen Sie die Auswahl mit **Esc**.

### Bisherigen Verlauf anhängen

Aktivieren Sie **Verlauf einfügen**, wenn der bisherige öffentliche Gesprächsverlauf unterhalb Ihrer Nachricht zitiert werden soll.

- Private interne Notizen und deren Anhänge werden **nie** mitgesendet.
- Prüfen Sie den öffentlichen Verlauf trotzdem kurz, bevor Sie ihn an neue Empfänger mitschicken.

---

## 3. Eine interne Notiz schreiben

Möchten Sie etwas festhalten, das nur Ihr Team sehen soll? Klicken Sie unten im Ticket auf **Interne Notiz** (oder wechseln Sie im Editor auf **Interne Notiz**).

![Editor für interne Notizen direkt im GLPI-Ticket mit Hinweis zur privaten Sichtbarkeit](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-note-de.png)

- Interne Notizen haben **keine E-Mail-Empfänger** und werden **nie an Kunden gesendet**.
- Ein gelber Hinweis zeigt deutlich, dass nur berechtigte Benutzer diese Notiz sehen.
- Sie können bei geöffnetem Ticket frei zwischen **E-Mail** und **Interne Notiz** wechseln — beide Texte bleiben getrennt erhalten.
- Klicken Sie auf **Interne Notiz hinzufügen**, um den Eintrag im Verlauf zu speichern.

> **Hinweis:** Interne Notizen nutzen die normale private Notizfunktion von GLPI. Je nach den GLPI-Einstellungen Ihres Unternehmens können Kollegen, die das Ticket beobachten, eine reguläre GLPI-Benachrichtigung erhalten.

---

## 4. Ticketstatus festlegen

Prüfen Sie vor dem Klick auf **Senden** (oder **Interne Notiz hinzufügen**) die Auswahl unter **Status danach**:

- **Aktueller Status / Unverändert:** Belässt das Ticket im bisherigen Status.
- **Wartend:** Praktisch, wenn Sie auf eine Rückmeldung warten (kann für E-Mails voreingestellt sein).
- **In Bearbeitung:** Setzt das Ticket auf aktiv in Bearbeitung (sofern Ihre Rechte dies erlauben).
- **Gelöst:** Bei einer E-Mail speichert Ticketmailer die Lösung erst nach dem Versand und dem Eintrag im Verlauf. Meldet GLPI einen Fehler beim Statuswechsel, prüfen Sie den Ticketstatus und korrigieren Sie ihn separat. **Senden Sie die E-Mail nicht erneut.**

Hat jemand anderes den Ticketstatus geändert, während Sie geschrieben haben, bittet GLPI Sie vor dem Versand um ein kurzes Neuladen, damit nichts überschrieben wird.

---

## 5. Warnung bei GLPI-eigenen Postfächern

Ticketmailer warnt, wenn eine Empfängeradresse mit der als Login verwendeten E-Mail-Adresse eines aktiven GLPI-Kollektors übereinstimmt. Eine Nachricht an dieses Postfach kann erneut in GLPI eingehen. Aliasse, Weiterleitungen und Postfächer mit einem anderen Anmeldenamen erkennt die Prüfung nicht.

1. Prüfen Sie die Adresse und entfernen Sie sie, falls sie versehentlich eingetragen wurde.
2. Bestätigen Sie die Ausnahme nur dann, wenn die Mail wirklich an diese Adresse gehen soll.

---

## 6. Prüfen, ob die E-Mail gesendet wurde

Klicken Sie einmal auf **Senden** und warten Sie auf die Rückmeldung. Die E-Mail wird sofort versendet — es gibt keinen automatischen zweiten Versuch im Hintergrund.

Wenn Sie unsicher sind, ob eine Nachricht rausgegangen ist, schauen Sie im Tab **Versandprotokoll** des Tickets nach:

| Ergebnis | Bedeutung | Was Sie tun sollten |
| --- | --- | --- |
| **Offen** | Der Versand ist noch nicht bestätigt. | Klären Sie das Ergebnis vor einem weiteren Versuch mit Ihrem Administrator. |
| **Gesendet / Erfasst** | Die E-Mail wurde an den Mailserver übergeben und im Ticketverlauf gespeichert. | Bei einer Statuswarnung den Ticketstatus separat prüfen. |
| **Fehlgeschlagen** | Die E-Mail konnte nicht gesendet werden. | Prüfen Sie die Fehlermeldung oder wenden Sie sich an Ihren Administrator. |
| **Gesendet / Ausstehend** oder **Gesendet / Fehlgeschlagen** | Der Mailserver hat die E-Mail angenommen. Der Verlaufseintrag steht noch aus oder ist unvollständig. | **Klicken Sie nicht erneut auf Senden**, sonst erhält der Empfänger die Mail doppelt. Bitten Sie Ihren Administrator um Prüfung. |

---

## 7. Eine neue E-Mail ohne bestehendes Ticket starten

Möchten Sie jemanden proaktiv anschreiben und dabei automatisch ein neues Ticket anlegen?

![Seite Neue E-Mail in GLPI mit Absenderauswahl, An/CC/BCC, Betreff, Rich-Text-Editor und Dateianhängen](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-new-email-de.png)

1. Klicken Sie oben in der Navigationsleiste auf **Neue E-Mail** (oder unter **Helpdesk → Neue E-Mail**). *(Hat Ihr Administrator **Nur Ticketmailer** aktiviert, klicken Sie einfach auf **Ticket erstellen**.)*
2. Wählen Sie den **Absender** (die Abteilung bzw. Einheit, in deren Namen Sie schreiben).
3. Tragen Sie mindestens einen Empfänger unter **An** ein, schreiben Sie Betreff und Nachricht und hängen Sie bei Bedarf Dateien an.
4. Prüfen Sie die Signatur und klicken Sie einmal auf **Ticket erstellen und senden**.

GLPI legt das Ticket automatisch an, trägt **An**-Empfänger als Anforderer und **CC**-Empfänger als Beobachter ein und sendet Ihre Nachricht als ersten Verlaufseintrag. Über **Abbrechen** verlassen Sie das Formular, ohne ein Ticket anzulegen.

---

## Weitere Hilfe

- [Ticket Workspace](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-DE) — Ticketlisten, Filter, Arbeitsliste, Aufgaben und Dokumente
- [Agentenbenachrichtigungen](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-DE) — persönliche E-Mail-Hinweise zu Ticket-Ereignissen einschalten
- [Fehlerbehebung](https://github.com/rgruenewald/glpi-superpowers/wiki/Fehlerbehebung-DE) — Hilfe bei fehlenden Buttons oder Versandproblemen
- [Administratorhandbuch](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE) — Einrichtung und Richtlinien für Administratoren
