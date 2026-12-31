# Ticket Workspace

[Startseite](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [E-Mails & interne Notizen](https://github.com/rgruenewald/glpi-superpowers/wiki/Benutzerhandbuch-DE) · [Administratorhandbuch](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-EN) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-PT-BR)

**Ticket Workspace** macht das Finden, Sortieren und Bearbeiten von Tickets deutlich schneller und übersichtlicher — sowohl in der Ticketübersicht als auch im einzelnen Ticket.

---

## Für Agenten: Tägliche Ticketarbeit

### 1. Tickets in der Übersicht finden

![Ticket Workspace Übersicht mit kompakter oberer Navigation, gruppierten gespeicherten Suchen in der linken Seitenleiste, Schnellfiltern und aufgeräumter Ticketliste](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/workspace-overview-de.png)

#### Seitenleiste mit gruppierten Filtern
Links neben der Ticketliste sind Filter übersichtlich in klappbare Gruppen gegliedert (z. B. **Meine Tickets**, **Alle Tickets**, **Braucht Aufmerksamkeit** und **Archiv**) — inklusive aktueller Ticketzahlen.

- Klicken Sie auf einen Filter, um sofort zur jeweiligen Ansicht zu wechseln.
- Über **Filter suchen** finden Sie Einträge in längeren Listen sofort.
- Klappen Sie die Seitenleiste oben rechts ein oder ziehen Sie den rechten Rand auf die gewünschte Breite (Doppelklick setzt die Breite zurück). Ihr Browser merkt sich Ihre Einstellung.

#### Schnellsuche, Filter, Sortierung und Gruppierung
- **Globale Suche (`Strg+K` / `⌘K`):** Springen Sie aus der kompakten Kopfleiste direkt zu Tickets oder Menüpunkten.
- **Suchfeld:** Die Lupe startet eine neue Suche über alle für Sie sichtbaren, nicht gelöschten Tickets. Der Trichter grenzt die aktuelle Suche über alle Ergebnisseiten ein. `123` oder `#123` sucht genau nach Ticket 123. Andere Eingaben durchsuchen Titel und Beschreibung. Mit **×** leeren Sie das Feld.
- **Schnellfilter:** Grenzen Sie die aktuelle Liste nach Status, Bearbeiter, Anforderer, Priorität oder Zeitraum ein. Einzelne Filter entfernen Sie per **×**, alle auf einmal über das **×** in der Leiste. Wenn möglich, aktualisieren Schnellfilter und Sortierung nur die Ergebnisliste.
- **Einheit wählen:** Filtern Sie über **Einheit suchen** nach Abteilung oder Standort. **×** zeigt wieder alle für Sie zugänglichen Einheiten.
- **Sortieren & Gruppieren:** Sortieren Sie nach jedem Feld (erneuter Klick kehrt die Reihenfolge um) oder gruppieren Sie Tickets nach Status, Einheit, Bearbeiter, Anforderer, Priorität, Kategorie oder Datum. Ein Klick auf eine Gruppenüberschrift klappt die Zeilen ein oder aus. Auch wenn Ihr Browser keine Einstellungen speichern kann, bleiben Gruppierung und Statusdarstellung beim Sortieren erhalten. Nach dem Zurücksetzen der Suche kann GLPI die Gruppierung aus der laufenden Sitzung schon beim ersten Laden anwenden.
- **Eigene Suche speichern:** Stellen Sie Ihre Filter ein, klicken Sie auf den **Stern** neben dem Suchfeld, vergeben Sie einen Namen und klicken Sie auf **Speichern**. Ihre persönliche Suche erscheint unter **Meine Suchen**. Mit dem Stern in einer Zeile legen Sie Ihre Standardansicht fest; das Papierkorb-Symbol löscht nur die gespeicherte Suche (nie die Tickets).

#### Ticketliste & Schnellvorschau
- Fahren Sie mit der Maus über eine Ticketzeile (oder nutzen Sie Tab / Antippen), um Beschreibung und Eckdaten direkt in einer Vorschaukarte zu sehen. **Esc** schließt die Vorschau.
- Ein Klick auf die Zeile öffnet das Ticket. Die Statusspalte zeigt standardmäßig **Symbol und Text**. Unter **Statusanzeige** können Sie auch nur den Text, nur das Symbol oder, wenn verfügbar, das Symbol vor dem Anliegen wählen. Eine gespeicherte Auswahl bleibt erhalten.
- Unten in der Fußzeile stellen Sie die Anzahl der Tickets pro Seite ein oder springen direkt zu einer anderen Seite.

---

#### Schnellaktionen in der Ticketliste

Die Aktionsleiste gilt für alle markierten Tickets. Das Menü **…** in einer Zeile und der Stift am Feld gelten nur für dieses Ticket. Die Menüs sortieren Aktionen innerhalb jeder Gruppe alphabetisch. In der Standardbelegung stehen Transfer und Papierkorb direkt in der Leiste, die interne Notiz unter **…**. Bestehende Belegungen bleiben erhalten. Für **Als Spam markieren** den Spamschutz einschalten und die Aktion in den Einstellungen der Ticketübersicht in die Leiste verschieben. Sie erscheint dann bei entsprechender Berechtigung auch im Zeilenmenü. Prüfen Sie vor der Bestätigung die Ticketnummern.

- **Ticket übernehmen** weist Ihnen das Ticket zu, wenn GLPI die Übernahme erlaubt. Bestehende Zuweisungen bleiben erhalten. Hat jemand das Ticket zwischenzeitlich geändert, laden Sie es neu.

Klicken Sie zum Vergrößern auf ein Vorschaubild. Ziehen Sie Aktionen zwischen den Gruppen oder nutzen Sie Auswahlliste und Pfeile. Die alphabetische Sortierung gilt pro Gruppe. Die Vorschau zeigt die neue Aktionsleiste.

![Zwei markierte Tickets und das separate Menü für Ticket 7](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/quick-actions-en.png)

Bei der Übernahme, bei internen Notizen und beim Wechsel der Einheit prüft Superpowers jedes Ticket. Ein Wechsel zeigt vorab den künftigen Status und welche Zuweisungen erhalten bleiben. Prüfen Sie nicht bestätigte Änderungen vor einem erneuten Versuch. Für andere Aktionen meldet GLPI das Ergebnis. Die Vorschau warnt auch, wenn das Ticket seine Kategorie verliert.

Unter **Ticket Workspace → Ticketübersicht** können Administratoren Leiste, Zeilenmenü und Feldbearbeitung getrennt einschalten, Profile einschränken und Aktionen sortieren, verschieben oder ausblenden. Alle drei Optionen sind anfangs aus. GLPI-Rechte und die Freigabe zur Weiterleitung gelten weiterhin.

### 2. Im Ticket arbeiten

Jede Kopfzeile zeigt zuerst die Art des Eintrags, dann Datum und Uhrzeit und danach die Person. Bei E-Mails erkennen Sie die Richtung am Symbol und am Text. Zeigen Sie mit der Maus auf eine Adresse, um ihre Herkunft zu sehen. Bei aktiven Workspace-Ticketdetails speichert Superpowers für neue E-Mail-Importe die Absenderadresse aus dem Feld „Von“ pro Eintrag, bis der Eintrag oder das Ticket endgültig gelöscht wird. Die Adresse ist kein Identitätsnachweis. „Anforderer“ bezeichnet die aktuelle Ticketzuordnung, „E-Mail“ die Profiladresse. Fehlt bei früheren Antworten ein Beleg, bleibt der Absender unbekannt.

**Ungelesen** und **Antwort erforderlich** in der Seitenleiste durchsuchen alle für Sie sichtbaren Tickets der gewählten Einheiten. Die Schnellfilter grenzen dagegen die aktuelle Suche ein, auch auf späteren Seiten. Fehlt eine Zahl, ist das nicht gleichbedeutend mit null Treffern.

- Wenn Sie ein Ticket öffnen und die letzte relevante Nachricht im aktiven Tab sichtbar wird, gilt es für Sie als gelesen. Mit dem Briefumschlag können Sie es wieder ungelesen markieren. Eine Vorschau, die Übernahme eines Tickets oder das Neuladen der Seite ändert daran nichts. Öffnen Sie das Ticket erneut, kann es wieder als gelesen gelten. Eine neue öffentliche Nachricht eines anderen erkannten Beteiligten macht es wieder ungelesen. Ohne Zugriff auf die angepassten Ticketdetails entfallen die persönlichen Lesefilter. Gespeichert werden nur Benutzer-, Ticket- und Ereignisnummer, kein Text.
- **Antwort erforderlich** zeigt offene Erstanfragen und Kundenantworten, auf die das Team noch reagieren muss. **Noch keine öffentliche Antwort** zeigt davon nur die Tickets, auf die das Team noch nie öffentlich geantwortet hat. Anonyme technische Beiträge und interne Notizen zählen nicht. Die erste Anfrage zählt, wenn der Ersteller selbst Anforderer ist. Bei Beiträgen gelten Anforderer als Kunden und persönlich zugeteilte Bearbeiter oder bestätigte Ticketmailer-Sendungen als Antworten des Teams. Unklare Rollen, unbekannte Absender und private Notizen sind keine Kundenantworten. Die Zuordnung verwendet die heutigen Rollen. Ein automatischer Beitrag unter einem persönlichen Konto ist nicht immer zu erkennen.
- **Ungelesene Kundenantworten** zeigt offene Tickets mit einer für Sie ungelesenen Kundenantwort, auch wenn das Team inzwischen geantwortet hat.
- **Warte auf Rückmeldung** setzt den Status „Wartend“ und eine letzte öffentliche Teamantwort voraus. **Heute fällig** betrifft die Lösungsfrist. Die Aufgabenfilter prüfen stattdessen den geplanten Beginn eigener offener Aufgaben. Ein Hinweis macht auf Kundenantworten seit der letzten Aufgabenänderung aufmerksam.
- Unter **Ticketoptionen → Ticketdarstellung** verkleinert **Kompakt** die Abstände. **Groß** vergrößert Nachrichtentext und Feldbeschriftungen. **Standard** setzt die Ansicht zurück. Bei aktivierter Speicherung merkt sich der Browser die Wahl pro Benutzer. Die Administration kann unter **Ticketdetails** je einen HTTPS-Handbuchlink für Deutsch, Englisch, Französisch, Italienisch, Portugiesisch (Brasilien) und Spanisch eintragen. Die Kurzeinführung öffnet den Link für Ihre GLPI-Sprache. Fehlt er, verwendet sie den englischen Link, sofern hinterlegt.

Oben rechts finden Sie unter **Ticketoptionen** die Ticketansichten, verknüpfte Einträge und die Hilfe. Das Drei-Punkte-Menü unten enthält Aktionen für das Ticket.

Unter **Ticketoptionen → Ansicht und Hilfe → Kurze Einführung** können Sie ein Thema auswählen oder mit **Weiter** durch sechs kurze Hinweise gehen. **Schließen** oder **Esc** beendet die Einführung. Sie können sie jederzeit erneut öffnen.

**Später nachsehen:** Öffnen Sie eine Aufgabe und wählen Sie **Termin festlegen**. Die Schnellwahl setzt den Beginn auf heute 15 Uhr (nur vor 15 Uhr) oder auf 9 Uhr morgen, in drei Tagen, einer oder zwei Wochen oder einem Monat. Fehlt der Tag im Zielmonat, gilt dessen letzter Tag. Prüfen Sie Datum, Uhrzeit, Dauer und Zuständigkeit vor dem Speichern. Sie können auch selbst ein Datum eingeben. **Termin entfernen** behält die Aufgabe. Erledigte Aufgaben verschwinden aus der Liste der offenen Aufgaben.

**Ungesendete Texte:** Im Ticketmailer bleiben E-Mail und interne Notiz beim Wechsel und Ausblenden getrennt, solange die Ticketansicht geöffnet ist. **Eingaben verwerfen** betrifft beide Texte. Beim Ticketwechsel, Neuladen, Schließen oder Absturz gibt es keine Wiederherstellung. Es wird nichts automatisch gesendet.

![Ticket Workspace Detailansicht mit geöffneter Arbeitsliste links, übersichtlichem Verlauf in der Mitte und Details-Seitenleiste rechts](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/workspace-worklist-de.png)

#### Mit der Arbeitsliste (Worklist) durch Tickets gehen
Öffnen Sie ein Ticket aus der Übersicht und klicken Sie oben links auf **Arbeitsliste** (*Worklist*).

- Bei aktiver Arbeitsliste entfallen die Blätterpfeile. Zur vollständigen Übersicht gelangen Sie über **Tickets**. Die Kachel **Offene Aufgaben** ersetzt das zusätzliche Listensymbol, solange die Kachel sichtbar ist.
- Mit der Stecknadel lösen Sie Antwort, interne Notiz, Aufgabe oder Dokument vom unteren Rand. Dann scrollt das Formular mit dem Verlauf. Ein weiterer Klick heftet es wieder an.
- Im Verlaufsfilter stehen aktivierte Einträge unter **Aktiv**, die übrigen unter **Inaktiv**. Innerhalb beider Gruppen sind die Einträge alphabetisch sortiert. **…** gruppiert weitere Ticketaktionen.
- Wählen Sie bei einer Aufgabe unter **Status danach**, ob das Ticket auf **Wartend** wechseln soll. Mit **Bildschirmfoto** können Sie in unterstützten Browsern nach Freigabe eine Aufnahme an eine Antwort, interne Notiz oder Aufgabe anhängen. Prüfen Sie den Bildinhalt, bevor Sie ihn weitergeben.
- Die Arbeitsliste zeigt bis zu 100 Tickets Ihrer aktuellen Ergebnisseite, sodass Sie direkt zum nächsten Ticket wechseln können, ohne zurück zur Übersicht zu springen.
- Suchen Sie nach Nummer oder Titel, filtern Sie nach Status, Zuweisung oder hoher Priorität und sortieren oder gruppieren Sie direkt in der Seitenleiste. Die Suche berücksichtigt die gesetzten Filter und durchsucht nur die aktuelle Ergebnisseite. Die Eingabe öffnet den Ergebnisbereich. Wenn Sie den Suchbegriff löschen, klappt der Bereich wieder zu, falls er vorher geschlossen war. Gibt es keinen Treffer, öffnet **In der Ticketübersicht suchen** eine neue Suche mit demselben Begriff in einem neuen Tab. Der Entwurf bleibt im bisherigen Tab.
- **Zuletzt geöffnet** listet bis zu zehn Tickets auf, die Sie in dieser Sitzung bereits geöffnet haben. Suche und Filter ändern diese Liste nicht. Solange sie aufgeklappt ist, erscheinen ihre Tickets nicht noch einmal im Suchergebnis. **Alle Treffer stehen oben** bedeutet, dass Sie die passenden Tickets dort finden.
- **Vor dem Ticketwechsel:** Ticketmailer speichert keine dauerhaften Entwürfe. Öffnen Sie das nächste Ticket in einem neuen Tab, wenn Sie den Text später fertigstellen möchten.

#### Ticketdaten bearbeiten
- Klicken Sie direkt auf den **Tickettitel**, um ihn zu ändern (**Enter** speichert, **Esc** bricht ab).
- Blenden Sie die rechte **Details**-Seitenleiste oben rechts ein oder aus oder ziehen Sie ihren Rand auf die gewünschte Breite.
- **Automatisches Speichern:** Änderungen an Ticketfeldern (wie Status, Priorität, Kategorie oder beteiligten Personen) werden automatisch gespeichert — achten Sie auf die Bestätigung in der Kopfleiste. Antworten, interne Notizen, Aufgaben, Dokumente und Lösungen werden erst gespeichert, wenn Sie auf die jeweilige Schaltfläche klicken.
- Technische Änderungsprotokolle sind standardmäßig ausgeblendet, damit der Verlauf ruhig bleibt. Bei Bedarf blenden Sie sie über **Verlaufsfilter → Verlauf** wieder ein.

#### Antworten, Aufgaben, Dokumente und Weiterleitung
- **Antworten & Interne Notiz:** Schreiben Sie E-Mails oder interne Notizen direkt unter dem Verlauf. Mit **−** minimieren Sie den Editor, mit **×** verwerfen Sie Änderungen. Details stehen im [Handbuch für E-Mails & interne Notizen](https://github.com/rgruenewald/glpi-superpowers/wiki/Benutzerhandbuch-DE).
- **Aufgabe:** Neue Aufgaben sind standardmäßig privat. Beschreiben Sie die Aufgabe und legen Sie bei Bedarf über **Termin planen** Startzeit und Dauer fest. Ein Klick auf einen Eintrag unter **Offene Aufgaben** öffnet ihn zur Bearbeitung.
- **Dokument:** Ziehen Sie eine Datei in das Upload-Feld, wählen Sie Sichtbarkeit und Kategorie und klicken Sie auf **Dokument hinzufügen**.
- **Ticket weiterleiten (sofern für Sie freigegeben):** Klicken Sie in den Details auf **Einheit**, wählen Sie die Zieleinheit, ergänzen Sie optional eine interne Übergabenotiz und bestätigen Sie. Die Vorschau zeigt, wie viele Zuweisungen erhalten bleiben und welchen Status das Ticket danach hat. Bearbeiter bleiben zugewiesen, wenn sie in beiden Einheiten Tickets übernehmen dürfen. Gruppen bleiben zugewiesen, wenn sie in der Zieleinheit zuweisbar sind. Der Status bleibt erhalten, außer wenn keine Zuweisung übrig bleibt. Dann wechselt er auf **Neu**.

---

**Weitergeleitete E-Mails:** Die Option in den Ticketdetails ist zunächst aus. Bei einem eindeutigen Weiterleitungskopf können berechtigte Bearbeiter die Adresse ignorieren oder nach Prüfung als weiteren Antragsteller hinzufügen. Der Text ist kein Identitätsnachweis. Prüfen Sie vor der Bestätigung auch den bisherigen Verlauf: Benachrichtigungen werden aktiviert und ein verknüpftes Konto kann Zugriff erhalten. Ohne eindeutiges, lesbares und zulässiges Konto wird nur die E-Mail-Adresse hinzugefügt. Bestehende Antragsteller bleiben erhalten.

**Weiterleitung an eine andere Einheit:** Markieren Sie Ziele mit dem Stern. Bei aktivierter Speicherung merkt sich dieser Browser pro Benutzer die Favoriten und die letzten fünf erfolgreichen Ziele. Angezeigt werden nur aktuell verfügbare Ziele, jeweils einmal. Die Vorschau bleibt verpflichtend.

## Für Administratoren

Öffnen Sie **Konfiguration → Plugins → GLPI Superpowers**, klicken Sie auf die Kachel **Ticket Workspace**, konfigurieren Sie die folgenden Reiter und schalten Sie das Modul ein. Laden Sie geöffnete Seiten danach neu.

### Zugriff & Ansichten
- **Ticketübersicht** und **Ticketdetails** werden getrennt konfiguriert. Wählen Sie je Reiter **Ticket Workspace** oder **GLPI Standard** und weisen Sie berechtigte Zentral-Profile zu (GLPI prüft Ticket-Leserechte weiterhin selbstständig).
- Ein Wechsel zurück auf **GLPI Standard** oder das Ausschalten des Moduls behält alle Suchgruppen, Voreinstellungen und Profilzuordnungen.
- Die kompakte obere Navigationsleiste, Schnellzugriffe, Logo und Agentenstartseite richten Sie unter [Navigation & Erscheinungsbild](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE#module-einrichten) ein.

### Seitenleiste & Standardfilter
- Unter **Ticketübersicht → Seitenleiste** konfigurieren Sie kompaktes Layout, Tabs, Live-Zähler, den Schwellenwert für das Suchfeld (Standard: 8 Einträge) und das Merken von Breite/Sichtbarkeit pro Browser.
- **Mini-Dashboard anzeigen** schaltet die farbige GLPI-Statusleiste über der Ticketliste ein oder aus (ändert den GLPI-Systemstandard; persönliche Benutzereinstellungen haben Vorrang). Das Einschalten aktiviert Ticket Workspace auch dann, wenn beide Ticketansichten den GLPI-Standard verwenden. Beim Ausschalten der letzten Funktion fragt GLPI nach einer Bestätigung. Der Modulschalter in der Übersicht ändert das Mini-Dashboard nicht.
- **Suchfilter:** Aktivieren oder deaktivieren Sie einzelne der vier Standardgruppen oder 26 Voreinstellungen (13 sind anfangs aktiviert; *Geschlossen* startet aus). Ziehen Sie die Griffe (oder nutzen Sie `Alt + ↑/↓`), um Einträge innerhalb einer Gruppe zu sortieren.
- **Geteilte GLPI-Suchen:** Ziehen Sie geteilte gespeicherte Ticketsuchen per Drag-and-drop oder **+** in Standard- oder eigene Gruppen. **×** entfernt nur die Gruppenzuordnung.
  - **Warnung:** Unter **Geteilte GLPI-Suchen verwalten** löscht **Dauerhaft löschen** die geteilte Suche samt Alarmen für alle Benutzer (erfordert Löschrecht; Tickets bleiben erhalten).
  - Alternativ bearbeiten Sie **Suchfilter (JSON)** direkt. Gültige Änderungen werden automatisch gespeichert. Jede Such-ID darf nur einer Gruppe angehören:

    ```json
    {"groups":[{"label":"Support","ids":[101,102]}]}
    ```

### Ticketdetails & kontrollierte Weiterleitung
- Unter **Ticket Workspace → Ticketdetails** schalten Sie Arbeitsliste, Verlaufslayout, standardmäßig private Aufgaben, die Aktionsleiste (direkte Schaltfläche, **…**-Menü oder ausgeblendet) sowie Reihenfolge und Sichtbarkeit der Feldgruppen. Pflichtfelder und Validierungsfehler bleiben immer erreichbar.
- **Ticketweiterleitung:** Standardmäßig sind keine Profile berechtigt. Wählen Sie explizit Zentral-Profile aus, die offene Tickets an Einheiten außerhalb ihres eigenen Lesebereichs weiterleiten dürfen. Dies gewährt keine zusätzlichen Leserechte in Zieleinheiten. Prüfen Sie vor der Freigabe verknüpfte Assets, Verträge, Lieferanten, OLAs oder SLAs.
