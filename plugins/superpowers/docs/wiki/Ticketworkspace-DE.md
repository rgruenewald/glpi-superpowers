# Ticket Workspace

[Startseite](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [English](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-EN) · [E-Mails & interne Notizen](https://github.com/rgruenewald/glpi-superpowers/wiki/Benutzerhandbuch-DE) · [Administratorhandbuch](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE)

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
- **Suchfeld:** Die Lupe durchsucht alle sichtbaren Tickets; der Trichter filtert nur die aktuelle Liste auf dem Bildschirm. Mit **×** leeren Sie das Feld.
- **Schnellfilter:** Grenzen Sie die aktuelle Liste nach Status, Bearbeiter, Anforderer, Priorität oder Zeitraum ein. Einzelne Filter entfernen Sie per **×**, alle auf einmal über das **×** in der Leiste.
- **Einheit wählen:** Filtern Sie über **Einheit suchen** nach Abteilung oder Standort. **×** zeigt wieder alle für Sie zugänglichen Einheiten.
- **Sortieren & Gruppieren:** Sortieren Sie nach jedem Feld (erneuter Klick kehrt die Reihenfolge um) oder gruppieren Sie Tickets nach Status, Einheit, Bearbeiter, Anforderer, Priorität, Kategorie oder Datum. Ein Klick auf eine Gruppenüberschrift klappt die Zeilen ein oder aus.
- **Eigene Suche speichern:** Stellen Sie Ihre Filter ein, klicken Sie auf den **Stern** neben dem Suchfeld, vergeben Sie einen Namen und klicken Sie auf **Speichern**. Ihre persönliche Suche erscheint unter **Meine Suchen**. Mit dem Stern in einer Zeile legen Sie Ihre Standardansicht fest; das Papierkorb-Symbol löscht nur die gespeicherte Suche (nie die Tickets).

#### Ticketliste & Schnellvorschau
- Fahren Sie mit der Maus über eine Ticketzeile (oder nutzen Sie Tab / Antippen), um Beschreibung und Eckdaten direkt in einer Vorschaukarte zu sehen. **Esc** schließt die Vorschau.
- Ein Klick auf die Zeile öffnet das Ticket. Farbige Punkte zeigen den Status auf einen Blick (Blau = *Neu*, Grün = *In Bearbeitung*, Gelb/Orange = *Wartend*). Beim Überfahren erscheint der vollständige Statustext.
- Unten in der Fußzeile stellen Sie die Anzahl der Tickets pro Seite ein oder springen direkt zu einer anderen Seite.

---

### 2. Im Ticket arbeiten

![Ticket Workspace Detailansicht mit geöffneter Arbeitsliste links, übersichtlichem Verlauf in der Mitte und Details-Seitenleiste rechts](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/workspace-worklist-de.png)

#### Mit der Arbeitsliste (Worklist) durch Tickets gehen
Öffnen Sie ein Ticket aus der Übersicht und klicken Sie oben links auf **Arbeitsliste** (*Worklist*).

- Die Arbeitsliste zeigt bis zu 100 Tickets Ihrer aktuellen Ergebnisseite, sodass Sie direkt zum nächsten Ticket wechseln können, ohne zurück zur Übersicht zu springen.
- Suchen Sie nach Nummer oder Titel, filtern Sie nach Status, Zuweisung oder hoher Priorität und sortieren oder gruppieren Sie direkt in der Seitenleiste.
- **Zuletzt geöffnet** listet bis zu zehn Tickets auf, die Sie in dieser Sitzung bereits geöffnet haben.
- **Tipp:** Speichern oder senden Sie unfertige Antworten, Notizen oder Aufgaben, bevor Sie zu einem anderen Ticket wechseln.

#### Ticketdaten bearbeiten
- Klicken Sie direkt auf den **Tickettitel**, um ihn zu ändern (**Enter** speichert, **Esc** bricht ab).
- Blenden Sie die rechte **Details**-Seitenleiste oben rechts ein oder aus oder ziehen Sie ihren Rand auf die gewünschte Breite.
- **Automatisches Speichern:** Änderungen an Ticketfeldern (wie Status, Priorität, Kategorie oder beteiligten Personen) werden automatisch gespeichert — achten Sie auf die Bestätigung in der Kopfleiste. Antworten, interne Notizen, Aufgaben, Dokumente und Lösungen werden erst gespeichert, wenn Sie auf die jeweilige Schaltfläche klicken.
- Technische Änderungsprotokolle sind standardmäßig ausgeblendet, damit der Verlauf ruhig bleibt. Bei Bedarf blenden Sie sie über **Verlaufsfilter → Verlauf** wieder ein.

#### Antworten, Aufgaben, Dokumente und Weiterleitung
- **Antworten & Interne Notiz:** Schreiben Sie E-Mails oder interne Notizen direkt unter dem Verlauf. Mit **−** minimieren Sie den Editor, mit **×** verwerfen Sie Änderungen. Details stehen im [Handbuch für E-Mails & interne Notizen](https://github.com/rgruenewald/glpi-superpowers/wiki/Benutzerhandbuch-DE).
- **Aufgabe:** Neue Aufgaben sind standardmäßig privat. Beschreiben Sie die Aufgabe und legen Sie bei Bedarf über **Termin planen** Startzeit und Dauer fest. Ein Klick auf einen Eintrag unter **Offene Aufgaben** öffnet ihn zur Bearbeitung.
- **Dokument:** Ziehen Sie eine Datei in das Upload-Feld, wählen Sie Sichtbarkeit und Kategorie und klicken Sie auf **Dokument hinzufügen**.
- **Ticket weiterleiten (sofern für Sie freigegeben):** Klicken Sie in den Details auf **Einheit**, wählen Sie die Zieleinheit, ergänzen Sie optional eine interne Übergabenotiz und bestätigen Sie. Bei der Weiterleitung werden zugewiesene Personen und Gruppen entfernt und der Status auf **Neu** gesetzt, damit das Zielteam übernehmen kann.

---

## Für Administratoren

Öffnen Sie **Konfiguration → Plugins → GLPI Superpowers**, klicken Sie auf die Kachel **Ticket Workspace**, konfigurieren Sie die folgenden Reiter und schalten Sie das Modul ein. Laden Sie geöffnete Seiten danach neu.

### Zugriff & Ansichten
- **Ticketübersicht** und **Ticketdetails** werden getrennt konfiguriert. Wählen Sie je Reiter **Ticket Workspace** oder **GLPI Standard** und weisen Sie berechtigte Zentral-Profile zu (GLPI prüft Ticket-Leserechte weiterhin selbstständig).
- Ein Wechsel zurück auf **GLPI Standard** oder das Ausschalten des Moduls behält alle Suchgruppen, Voreinstellungen und Profilzuordnungen.
- Die kompakte obere Navigationsleiste, Schnellzugriffe, Logo und Agentenstartseite richten Sie unter [Navigation & Erscheinungsbild](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE#module-einrichten) ein.

### Seitenleiste & Standardfilter
- Unter **Ticketübersicht → Seitenleiste** konfigurieren Sie kompaktes Layout, Tabs, Live-Zähler, den Schwellenwert für das Suchfeld (Standard: 8 Einträge) und das Merken von Breite/Sichtbarkeit pro Browser.
- **Mini-Dashboard anzeigen** schaltet die farbige GLPI-Statusleiste über der Ticketliste ein oder aus (ändert den GLPI-Systemstandard; persönliche Benutzereinstellungen haben Vorrang). Das Einschalten aktiviert Ticket Workspace auch dann, wenn beide Ticketansichten den GLPI-Standard verwenden. Beim Ausschalten der letzten Funktion fragt GLPI nach einer Bestätigung. Der Modulschalter in der Übersicht ändert das Mini-Dashboard nicht.
- **Suchfilter:** Aktivieren oder deaktivieren Sie einzelne der vier Standardgruppen oder 18 Voreinstellungen (11 sind anfangs aktiv; *Geschlossen* startet aus). Ziehen Sie die Griffe (oder nutzen Sie `Alt + ↑/↓`), um Einträge innerhalb einer Gruppe zu sortieren.
- **Geteilte GLPI-Suchen:** Ziehen Sie geteilte gespeicherte Ticketsuchen per Drag-and-drop oder **+** in Standard- oder eigene Gruppen. **×** entfernt nur die Gruppenzuordnung.
  - **Warnung:** Unter **Geteilte GLPI-Suchen verwalten** löscht **Dauerhaft löschen** die geteilte Suche samt Alarmen für alle Benutzer (erfordert Löschrecht; Tickets bleiben erhalten).
  - Alternativ bearbeiten Sie **Suchfilter (JSON)** direkt (jede Such-ID darf nur einer Gruppe angehören) und klicken auf **Speichern**:

    ```json
    {"groups":[{"label":"Support","ids":[101,102]}]}
    ```

### Ticketdetails & kontrollierte Weiterleitung
- Unter **Ticket Workspace → Ticketdetails** schalten Sie Arbeitsliste, Verlaufslayout, standardmäßig private Aufgaben, die Aktionsleiste (direkte Schaltfläche, **…**-Menü oder ausgeblendet) sowie Reihenfolge und Sichtbarkeit der Feldgruppen. Pflichtfelder und Validierungsfehler bleiben immer erreichbar.
- **Ticketweiterleitung:** Standardmäßig sind keine Profile berechtigt. Wählen Sie explizit Zentral-Profile aus, die offene Tickets an Einheiten außerhalb ihres eigenen Lesebereichs weiterleiten dürfen. Dies gewährt keine zusätzlichen Leserechte in Zieleinheiten. Prüfen Sie vor der Freigabe verknüpfte Assets, Verträge, Lieferanten, OLAs oder SLAs.
