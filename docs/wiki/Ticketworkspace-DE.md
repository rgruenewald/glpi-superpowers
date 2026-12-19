# Ticket Workspace

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-EN) · [GLPI Superpowers](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Installation](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-DE)

## Meine tägliche Ticketarbeit

Öffnen Sie in der Ticketübersicht einen Filter und dann ein Ticket. Über **Arbeitsliste** wechseln Sie zum nächsten Treffer. Sichern Sie Entwürfe vor dem Wechsel. Sie brauchen die zentrale Oberfläche und Leserechte für Tickets. Für Übersicht und Details muss Ihr Profil jeweils freigeschaltet sein.

### Arbeitsliste

Öffnen Sie ein Ticket aus der Übersicht und klicken Sie im Ticketkopf auf **Arbeitsliste**. Die Liste zeigt bis zu 100 lesbare Tickets der aktuellen GLPI-Ergebnisseite in der bisherigen Reihenfolge. Suchen Sie nach Nummer oder Titel, filtern Sie nach Status, Zuweisung und hoher Priorität oder gruppieren und sortieren Sie die Liste. Ihre Auswahl bleibt im Browser erhalten, der Suchtext nicht. Mit **×** entfernen Sie Filter, Gruppierung und Sortierung einzeln. **Zuletzt geöffnet** zeigt unabhängig davon bis zu zehn unterschiedliche, noch lesbare Tickets der laufenden Sitzung. Beide Bereiche lassen sich einklappen. Solange **Zuletzt geöffnet** offen ist, erscheinen diese Tickets nicht zusätzlich unter **Suchergebnis**. Die Übersicht bleibt unverändert. Sichern Sie Entwürfe vor dem Ticketwechsel.

**Nicht zugeteilt** bedeutet in der Arbeitsliste und im Schnellfilter: Niemand ist persönlich zugewiesen. Eine Gruppe oder ein Lieferant kann zugewiesen sein. Der gleichnamige Standardfilter beschränkt die Auswahl zusätzlich auf offene Tickets. Die Arbeitsliste und die Schnellfilter schränken dagegen die aktuelle Auswahl ein. Wenn sich Profil, Einheiten oder Reihenfolge ändern, kann statt des Gruppennamens **Suchergebnis** erscheinen.

### Vorschau

Zeigen Sie auf eine beliebige Stelle der Ticketzeile, um die Beschreibung und die wichtigsten Ticketdaten zu lesen. Über Namen, Einheit und Änderungsdatum erscheinen stattdessen die jeweiligen Details. Alternativ nutzen Sie die Tabulatortaste oder tippen auf den Eintrag. Escape schließt die Karte. GLPI prüft die Leserechte. Wenn eine erneute Anmeldung nötig ist, öffnen Sie das Benutzerprofil über den Link in der Karte. Die Vorschau allein löst keine Anmeldung aus.

### Ticketliste

Klicken Sie auf eine Ticketzeile, um das Ticket zu öffnen. Kontrollkästchen und Links behalten ihre Funktion. Wenn die Nummer separat sichtbar ist, entfällt ein passender Nummernpräfix wie `[DEMO-080]` in der Liste. Der gespeicherte Titel bleibt unverändert. Wenn die Spalten eingeblendet und nicht selbst sortiert sind, stehen Anforderer und Einheit unter dem Anliegen. Für den vollständigen Einheitenpfad, den genauen Status oder den Zeitstempel zeigen Sie mit der Maus auf die Angabe. Wenn die Statusspalte aktiviert ist, steht standardmäßig ein Symbol vor dem Anliegen. Blau bedeutet „Neu“, ein ausgefüllter grüner Kreis „In Bearbeitung“. Zeigen Sie mit der Maus auf das Symbol, um den genauen Status zu lesen. Bei Gruppierung nach Status genügt die Gruppenüberschrift. Unter **⋯ → Statusanzeige** können Sie stattdessen eine eigene Spalte mit Symbol und Text, nur Symbol oder nur Text wählen. Eine gespeicherte Auswahl bleibt erhalten.

### Seitenwahl

Unter der Ticketliste wählen Sie die Anzahl pro Seite. Die Fußzeile bleibt beim Scrollen sichtbar. Bei bis zu fünf Seiten sind auf größeren Bildschirmen alle Seiten direkt anwählbar. Auf dem Smartphone blättern Sie mit den Pfeilen.

## Tickets finden und organisieren

### Suchfeld

Die Lupe durchsucht alle nicht gelöschten Tickets der aktiven Einheiten. Der Trichter filtert nur die aktuelle Ansicht. Bei wenig Platz sehen Sie nur die Symbole.

### Filter

Wählen Sie direkt **Mir zugeteilt**, **Neue Tickets** oder **Nicht zugeteilt**. Für eine einzelne Suche nach Einheit nutzen Sie **Erweiterte Filter**. Im Schnellfilter wählen Sie Status, Bearbeiter, Anforderer, Priorität oder einen Zeitraum für Erstellung oder Änderung. Die Auswahl schränkt die aktuelle Suche ein. Unter **Aktive Filter** entfernen Sie einzelne Schnellfilter mit **×**. Das **×** in der Werkzeugleiste entfernt alle Schnellfilter auf einmal und stellt die zugrunde liegende Suche wieder her. Bei einer eigenen Sortierung setzt **×** die Reihenfolge auf die zuletzt geänderten Tickets zurück. Im Gruppierungsfeld hebt **×** die Gruppierung auf. Über **Erweiterte Filter** öffnen Sie die GLPI-Suche.

### Filterregeln

„Meine Tickets“ bezieht sich auf den angemeldeten Bearbeiter, „Alle Tickets“ auf alle sichtbaren Tickets der aktiven Einheiten. Offen bedeutet weder gelöst noch geschlossen. „Ohne Antwort oder Aufgabe“ verlangt bei meinen offenen Tickets null Antworten und null Aufgaben. „Nicht zugeteilt“ meint offene Tickets ohne persönlichen Bearbeiter, auch bei zugeteilter Gruppe. „Überfällig“ prüft die überschrittene GLPI-Lösungszeit, „Hohe Priorität oder höher“ mindestens Stufe 4, jeweils nur bei offenen Tickets. Die beiden Tagesfilter berücksichtigen alle Status. Der Papierkorb bleibt ausgeschlossen.

### Einheit

Geben Sie unter **Einheit finden** einen Namen ein. Die übergeordneten Einheiten bleiben sichtbar. Einheiten derselben Ebene sind alphabetisch sortiert. **×** wechselt zu allen zugänglichen Einheiten. **Erweiterte Einheitenauswahl** öffnet den GLPI-Baum für die Auswahl mit Untereinheiten. Die Auswahl gilt für die GLPI-Sitzung.

### Sortieren

Wählen Sie ein Feld. Wählen Sie dasselbe Feld erneut, um die Reihenfolge umzukehren. **Erweiterte Sortierung** öffnet die GLPI-Regeln für mehrere Felder.

### Gruppieren

Wählen Sie Status, Einheit, Bearbeiter, Anforderer, Änderungsdatum, Erstellungsdatum, Priorität oder Kategorie. Die Gruppierung steht bei der Sortierung an erster Stelle. Die Liste bleibt seitenweise aufgeteilt. „5 von 15“ bedeutet: Fünf der 15 Tickets dieser Gruppe stehen auf dieser Seite. Nach der Auswahl öffnet sich im selben Menü die Gruppenliste mit Trefferzahlen. Suchen Sie nach einem Namen und wählen Sie die Gruppe aus, um ohne zusätzlichen Filter zu ihr zu springen. Bei Einheiten bleibt die Hierarchie sichtbar. **Gruppierung ändern** führt zurück zur Feldauswahl, **Alle Gruppen anzeigen** zurück zum Anfang der gruppierten Liste. Ein Klick auf die Überschrift klappt die Zeilen der aktuellen Seite ein oder aus. Bei Gruppierung nach Status entfällt die Statusspalte. Mehrere zugeteilte Personen bilden eine gemeinsame Gruppe. Der Browser merkt sich Gruppierung und Statusanzeige pro Benutzer.

### Eigene Suchen

Wenden Sie Ihren Suchbegriff zuerst an. Klicken Sie dann auf den Stern neben dem Suchfeld der Ticketliste, geben Sie einen Namen ein und wählen Sie **Speichern**. GLPI speichert die Suche privat mit den angewandten Regeln, dem Suchbegriff, der Sortierung, der Gruppierung und der Einheitenauswahl. Wenn Sie den Filter unter **Eigene Suchen** mit einem normalen Klick öffnen, wechselt GLPI bei Bedarf die Einheit für die gesamte Sitzung, auch für andere Tabs. Welche Suchen sichtbar sind, hängt von den aktiven Einheiten und Ihren Rechten ab. Der Stern in einer Filterzeile legt dagegen die Standardsuche fest. Über den Papierkorb neben einer eigenen Suche löschen Sie diese nach Bestätigung endgültig. Die Tickets bleiben erhalten. Falls GLPI das Speichern nicht bestätigt, laden Sie die Liste neu und prüfen Sie **Eigene Suchen**, bevor Sie die Suche erneut speichern.

## Tickets bearbeiten und weitergeben

### Ticketdetails

Unter **Ticketoptionen** finden Sie die GLPI-Reiter. Ziehen Sie den Rand der rechten Seitenleiste oder blenden Sie die Leiste im Ticketkopf über **Details** ein und aus. Klicken Sie auf den Titel, um das Anliegen direkt zu bearbeiten. Eingabe oder Verlassen des Felds speichert, Escape bricht ab. Technische Änderungen sind standardmäßig ausgeblendet. Unter **Verlaufsfilter → Verlauf** können Sie sie einblenden. Der Editor bleibt beim Scrollen im Ticketverlauf sichtbar. Unter **Wissensdatenbank** zeigt ein Treffer beim Darüberfahren oder beim Fokussieren seiner Aktionen eine Textvorschau. Symbol und Farbe der Kopfzeile kennzeichnen den Beitragstyp. Zeigen Sie auf das Symbol, um die Bezeichnung zu lesen. Unter **Aktionsleiste** wählen Sie für jede verfügbare Aktion zwischen direkter Anzeige, dem Menü **…** und Ausblenden. Unter **Ticket Workspace → Ticketdetails** legen Sie Reihenfolge, Sichtbarkeit und Startzustand der Gruppen fest. Felder erscheinen direkt, unter **Weitere Angaben** oder gar nicht. Pflichtfelder und Fehler bleiben erreichbar.

### Aufgabe

Neue Aufgaben sind standardmäßig privat. **Offene Aufgaben** zeigt die Zuständigkeit, den Beginn und die Dauer (z. B. +00:30 für 30 Minuten). Klicken Sie zum Bearbeiten auf die Zeile. Ohne Bearbeitungsrecht springen Sie zum Beitrag. Bei neuen Aufgaben und Dokumenten minimiert **−** den Entwurf, **×** verwirft ihn nach Bestätigung. Beschreiben Sie die Aufgabe und wählen Sie bei Bedarf **Termin festlegen** für Start und Dauer direkt im Formular. Ohne diesen Schritt bleibt eine neue Aufgabe ohne Termin. Unter **Weitere Optionen** steht das **Aufgabendatum** des Eintrags. Es ist unabhängig vom geplanten Beginn. **Zur Wissensdatenbank hinzufügen** bereitet nach dem Speichern einen Artikel mit dem Aufgabentext vor. Das durchgestrichene Kalendersymbol entfernt nur Termin und Dauer. Der Papierkorb löscht die Aufgabe endgültig. Beim Wechsel zu einer anderen Eingabe bleibt der Entwurf auf derselben Ticketseite erhalten. Eine Planung ist keine automatische Erinnerung.

### Dokument

Ziehen Sie die Datei ins Uploadfeld und prüfen Sie Kategorie und Sichtbarkeit. Bestätigen Sie mit **Dokument hinzufügen**. Die Aktion **Lösung** liegt standardmäßig unter **…** und erfasst eine eigene GLPI-Lösung statt einer internen Notiz.

### Ticket transferieren

Wählen Sie unter **Ticket Workspace → Ticketdetails → Tickettransfer** ausdrücklich zentrale Agentenprofile aus. Die Auswahl ist zunächst leer. Nur ausgewählte Agenten mit Lese- und Änderungsrecht am offenen Ticket können über **Einheit** auch Ziele außerhalb ihres Zugriffs auswählen. Filtern Sie die Liste, wählen Sie das Ziel und bestätigen Sie den Transfer. Das Info-Symbol öffnet die Einheitendetails, sofern Sie darauf zugreifen dürfen. Das erweitert keine Leserechte. Der Transfer entfernt bisherige Bearbeiter und Bearbeitergruppen und setzt den Status auf **Neu**. Die neue Einheit übernimmt die Zuweisung. Eine optionale interne Notiz wird als privater GLPI-Beitrag angelegt, nicht als Aufgabe oder Ticketmailer-E-Mail. Native Benachrichtigungen gelten weiter. Speichern Sie Entwürfe vor dem Transfer. Bei verknüpften Geräten, Verträgen, zugewiesenen Lieferanten, OLA oder unpassenden Service-Levels lassen Sie die Zuordnung vorab administrativ prüfen.

## Mit Kunden kommunizieren

### Neue E-Mail

In der kompakten Kopfzeile öffnet diese Aktion bei entsprechender Berechtigung den Ticketmailer. Über den Pfeil daneben erreichen Sie **Neues Ticket (GLPI)**, sofern das Profil die native Erstellung zulässt.

### Bearbeiten

Änderungen an Ticketfeldern und Personen werden automatisch gespeichert. Achten Sie auf die Rückmeldung im Ticketkopf. Bei einem Konflikt sichern Sie Ihre Entwürfe und laden das Ticket neu. Für Verknüpfungen und Service-Levels steht bei Bedarf die GLPI-Speicheraktion bereit. Antworten, interne Notizen, Aufgaben und Lösungen bestätigen Sie ausdrücklich. E-Mails bearbeiten Sie bei aktivem Ticketmailer unter dem Verlauf. **Vorlagen** durchsucht die freigeschalteten Antwort- und Lösungsvorlagen gemeinsam. Klicken Sie auf eine Vorlage, um den Text zu kopieren. Mit **−** minimieren Sie den Editor. **Antworten** öffnet Ihren Entwurf erneut, solange Sie im selben Ticket bleiben. **×** verwirft geänderte Entwürfe nach Bestätigung. **Verlauf unten anhängen** ergänzt den öffentlichen Verlauf beim Versand unter dem Nachrichtentext, nicht als Datei.

[Antworten, interne Notizen und Versand prüfen](https://github.com/rgruenewald/glpi-superpowers/wiki/Benutzerhandbuch-DE)

## Meine Oberfläche anpassen

### Ticketübersicht

Klicken Sie links auf eine Filterzeile, um die Suche zu öffnen. **Filter finden** steht oben anstelle der Überschrift, wenn das Filterfeld eingeblendet ist. Im Drei-Punkte-Menü öffnet **Gespeicherte Suchen verwalten** die GLPI-Verwaltung. **Suchen anderer Bereiche** wechselt zu anderen Objekttypen. Mit Konfigurationsrechten können Sie unter **Suchfilter für alle einrichten** die gemeinsamen Filter und Gruppen festlegen. Das Filterfeld erscheint standardmäßig ab acht Einträgen. Mit der Schaltfläche rechts oben klappen Sie die Seitenleiste ein. Zum Öffnen klicken Sie auf das Symbol links neben der Ticketliste. Ziehen Sie den rechten Rand oder nutzen Sie dort die Pfeiltasten. Doppelklick oder Pos1 stellt die Standardbreite wieder her. Auf schmalen Bildschirmen öffnen Sie die Liste bei Bedarf. Unter **Ticket Workspace → Ticketübersicht → Seitenleiste** lassen sich Darstellung, Reiter, Trefferzahlen, Filterfeld und das Merken von Breite und Sichtbarkeit je Benutzer und Browser einstellen. „Alle Einheiten“ bedeutet, dass alle für das aktive Profil zugänglichen Einheiten ausgewählt sind. Gruppen gespeicherter Suchen sind anfangs geöffnet. Der Browser merkt sich geschlossene Gruppen. Sie können alle Tickets durchsuchen oder die aktuelle Ansicht filtern, Einheiten auswählen und die Ergebnisse bei Inaktivität aktualisieren. Das × im Suchfeld löscht die Eingabe und stellt nach einer Suche die Ausgangsansicht wieder her. Im Drei-Punkte-Menü rechts in der Werkzeugleiste finden Sie je nach Berechtigung Tabellen- und Kartenansicht, Papierkorb, Spaltenauswahl, Aktualisieren und Export. Wenn Ticket Workspace das Suchformular nicht erkennt, verwenden Sie die Filter von GLPI.

### Anzeige

Das Datum folgt Ihren GLPI-Einstellungen. Änderungen von heute sind hervorgehoben. Ein Strich in der Spalte **Bearbeiter** bedeutet, dass keine Person eingetragen ist. Blenden Sie die Spalte **Kategorie** ein, um die hinterlegte GLPI-Kategorie zu sehen. Die Zahl am Filter zeigt nur die aktiven Schnellfilter. Mit **Strg+K** (Mac: **⌘K**) öffnen Sie außerhalb von Eingabefeldern die globale Suche der kompakten Kopfzeile.

## Einstellungen für Administratoren

Öffnen Sie **Konfiguration → Plugins → GLPI Superpowers** mit dem Recht, die Konfiguration zu ändern. Öffnen Sie die Kachel **Ticket Workspace** und wählen Sie die gewünschten Funktionen. Schalten Sie das Modul auf der Kachel ein und laden Sie offene Seiten neu. Starten Sie dauerhaft laufende Hintergrundprozesse neu.

Sie benötigen die zentrale Oberfläche und Leserechte für Tickets. Wählen Sie für Ticketübersicht und Ticketdetails jeweils die gewünschten Profile aus. Logo und Startseite richten Sie unter [Navigation](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE) ein.

Wählen Sie für **Ticketübersicht** und **Ticketdetails** getrennt zwischen **GLPI-Standard** und **Ticket Workspace**. Die Auswahl gilt für alle aufgeführten Erweiterungen des jeweiligen Reiters. Änderungen werden sofort gespeichert. Beim Wechsel zum Standard bleiben Suchgruppen und Agentenprofile erhalten. Das Mini-Dashboard ist unabhängig davon.

**Ticket Workspace → Ticketdetails** bietet Schalter für Arbeitsliste, Verlauf, Aufgaben und Bearbeitung. Ohne Änderungen gelten die bisherigen Vorgaben: etwa private neue Aufgaben, ein blauer Rahmen am aktiven Editor und ausgeblendete technische Änderungen. Untergeordnete Einstellungen bleiben beim Ausschalten erhalten. Ohne private Vorbelegung entscheidet GLPI über die Sichtbarkeit neuer Aufgaben. Die Einstellungen ändern keine Berechtigungen. Die Arbeitsliste nennt die Suchgruppe der aktuellen Ergebnisseite, zum Beispiel **Alle Tickets · 19**. Ohne zugehörige Gruppe erscheint **Suchergebnis**.

### Standardfilter

Im Baum **Suchfilter** schalten Sie ganze Standardgruppen oder einzelne Filter ein und aus. Die vier Gruppen und 18 Vorlagen bleiben im Baum erhalten. Elf Vorlagen sind anfangs aktiv, darunter „Alle“ unter „Alle Tickets“ und „Gelöst“ im Archiv. „Geschlossen“ ist zunächst ausgeschaltet. Wenn Sie eine Gruppe ausblenden, bleiben die Einstellungen der einzelnen Filter erhalten. Name, Kriterien und Gruppe sind fest vorgegeben. Innerhalb der Gruppe sortieren Sie die Einträge durch Ziehen am Griff oder mit Alt + ↑/↓. Für andere Kriterien deaktivieren Sie die Vorlage und fügen eine eigene Suche hinzu. Freigegebene Suchen können Sie einzeln ausblenden. Zum Bearbeiten öffnen Sie unter **Freigegebene GLPI-Suchen verwalten** den Namen der Suche.

### Freigegebene Suchen zuordnen oder löschen

Über **+** oder durch Ziehen ordnen Sie eine freigegebene GLPI-Ticketsuche auch einer Standardgruppe zu. **×** hebt nur die Zuordnung auf.

**Achtung:** Unter **Ticketübersicht → Freigegebene GLPI-Suchen verwalten** löscht **Endgültig löschen** nach Bestätigung die Suche und ihre Benachrichtigungen für alle. Die Schaltfläche erscheint nur mit Löschrecht und nicht für Standardfilter. Tickets bleiben erhalten.

„Weitere Suchen“ entfällt, wenn die Liste leer ist. Jede Suche gehört höchstens einer Gruppe an. Wenn Sie die letzte Suche aus einer eigenen Gruppe verschieben, fragt GLPI vor dem Entfernen der leeren Gruppe nach. Private Suchen bleiben privat. Passende freigegebene Suchen erscheinen nicht zusätzlich unter „Weitere Suchen“.

### Gespeicherte Ticketsuchen gruppieren

Öffnen Sie **Ticket Workspace → Ticketübersicht**. Wählen Sie **Ticket Workspace**. Mit Konfigurationsrecht führt auch **Suchfilter für alle einrichten** in der Ticketseitenleiste direkt hierher. **Gespeicherte Suchen verwalten** öffnet die GLPI-Verwaltung. Die Startansicht finden Sie unter **Navigation & Darstellung → Startseite & Links**.

Klicken Sie auf das Bild der gewünschten Ansicht. Mit der Lupe vergrößern Sie das Bild, ohne die Auswahl zu ändern. Die Vorschau der Seitenleiste zeigt die eingestellten Optionen mit Beispielzahlen. Unter **Suchfilter** bearbeiten Sie Gruppennamen direkt in der Liste.

Unter **Weitere Suchen** stehen noch nicht zugeordnete gemeinsame Suchen. **Eigene Suchen** bleiben privat. Über **+** neben **Suchfilter** legen Sie eine Gruppe an. Geben Sie einen Namen ein und ordnen Sie mindestens eine gespeicherte Ticketsuche zu. Ziehen Sie Filter in die gewünschte Gruppe oder verwenden Sie **+** neben dem Gruppennamen. Ziehen Sie am Griff, um Gruppen oder Filter umzusortieren. Mit der Tastatur verwenden Sie am Griff Alt und die Pfeiltasten nach oben oder unten. Die Auswahl im Dropdown übernimmt den Filter sofort in die Gruppe und entfernt ihn aus seiner bisherigen Gruppe. Sind alle Filter zugeordnet, entfällt **Weitere Suchen**. Gruppennamen werden beim Verlassen des Felds gespeichert, Verschiebungen beim Ablegen. Jede Gruppe braucht einen Namen und mindestens einen Filter. Änderungen unter **Suchfilter (JSON)** bestätigen Sie mit **Speichern**.

Die Auswahl zeigt nur freigegebene Suchen mit Zugriff. Bereits konfigurierte, nicht verfügbare Suchen bleiben als ID erhalten. Alternativ bearbeiten Sie die JSON-Daten direkt. Jede ID darf nur in einer Gruppe stehen. Wählen Sie Gruppennamen, die alle Ticketleser der zentralen Oberfläche sehen dürfen. GLPI prüft weiterhin den Zugriff auf Suchen und Einheiten.

    {"groups":[{"label":"Support","ids":[101,102]}]}

**Mini-Dashboard anzeigen** schaltet die farbige Statusleiste über der Ticketübersicht ein oder aus. Beim Wiedereinschalten verwendet GLPI das Standarddashboard. Falls Sie zuvor ein anderes Dashboard verwendet haben, wählen Sie es in den GLPI-Einstellungen erneut aus. Wie die Menüposition ist dies ein GLPI-Systemstandard. Persönliche Einstellungen und Berechtigungen bleiben maßgeblich. Das Abschalten des Moduls oder Plugins setzt beide Standards nicht zurück.

Das Abschalten des Moduls löscht keine gespeicherten GLPI-Suchen.
