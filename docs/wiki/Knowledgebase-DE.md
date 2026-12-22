# Wissensdatenbank (Knowledge Base)

[Startseite](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Administratorhandbuch](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-EN) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-PT-BR)

Das Modul **Wissensdatenbank** sorgt für eine ruhigere Leseansicht bei Artikeln und FAQs, ohne Inhalte, Bearbeitung oder Berechtigungen zu verändern.

## Für Leser

Auf der Startseite stehen die Suche und Schnellzugriffe über dem vorhandenen Home-Artikel. **Meine Favoriten** übernimmt GLPI-Favoriten. **Zuletzt geöffnet** zeigt bis zu sechs im selben Tab besuchte Artikel, sofern sie im aktuellen Artikelbaum geladen sind. Leere Listen entfallen. Über **Artikelbaum** blenden Sie die vollständige GLPI-Navigation ein oder aus.

Ganz links in der Kopfleiste steht **Artikelbaum**. Daneben führt **Alle Artikel** zur Übersicht ohne aktive Artikelfilter. Im Drei-Punkte-Menü **Artikeloptionen** finden Sie die Artikelverwaltung. **Artikelverwaltung** öffnet die klassische GLPI-Liste mit erweiterten Suchkriterien. Unter **Aktionen** stehen die verfügbaren Befehle alphabetisch sortiert. **Sichtbarkeit** zeigt die Einheit und die Einstellung für Untereinheiten. Ist der Home-Artikel leer und hat keine Anhänge oder Unterartikel, können Sie ihn über **Startseitenartikel anzeigen** aufklappen. Gepflegte Inhalte bleiben sichtbar.

Der Stern am **Artikeltitel** fügt den Artikel zu Ihren Favoriten hinzu oder entfernt ihn wieder. Daneben stehen je nach Berechtigung **Teilen** und **Bearbeiten**. Das Drei-Punkte-Menü am Titel gruppiert die übrigen Befehle nach **Aktivität**, **Zugriff und Veröffentlichung** und **Verwaltung**. Innerhalb jeder Gruppe sind die Befehle alphabetisch sortiert.

Mit den Filtern direkt in der Kopfleiste grenzen Sie den Artikelbaum, die Schnellzugriffe und die Suche mit Vorschau gemeinsam ein. Der geöffnete Artikel bleibt lesbar.

- **Alle**, **Intern** oder **FAQ**: „Intern“ bedeutet ohne FAQ-Kennzeichnung. Die Kennzeichnung allein bestimmt nicht, wer einen Artikel lesen darf. Die Auswahl erscheint nur bei Zugriff auf interne Artikel.
- **Einheit**: Öffnen Sie **Alle Einheiten**, suchen Sie nach dem Namen oder wählen Sie eine Einheit im Baum. Im selben Menü können Sie Untereinheiten einbeziehen. Die Auswahl erscheint nur bei mehreren aktiven Einheiten. Die aktive GLPI-Einheit und die Freigaben ändern sich nicht.
- Der Stern **Nur Favoriten** beschränkt die Auswahl auf Ihre GLPI-Favoriten. Ein ausgefüllter Stern zeigt den aktiven Filter an.

Wählen Sie **Alle**, um den Artikeltyp zurückzusetzen. Filter für Einheit und Favoriten entfernen Sie mit dem Kreuz unter der Suche. **Filter zurücksetzen** löscht alle Filter. Die Auswahl gilt im aktuellen Tab für dasselbe Profil und dieselben aktiven Einheiten.

Geben Sie einen Begriff ins Suchfeld über dem Artikel ein. Die Vorschau startet nach einer kurzen Eingabepause oder sofort mit **Suchen**. Die Suche nutzt die GLPI-Treffer und zeigt einen Textauszug als Vorschau. Wählen Sie mit den Pfeiltasten einen Treffer aus und öffnen Sie ihn mit Enter oder **Artikel öffnen**. **Zurück zu den Treffern** sucht erneut nach dem bisherigen Begriff. Esc schließt die Suche. Für die Rückkehr merkt sich der Browser im Tab den Suchbegriff und die Artikelnummer, nicht den Artikeltext. Ohne Browserspeicher können Verlauf und Rückkehr entfallen.

Klicken Sie auf ein nicht verlinktes Bild oder wählen Sie **Bild vergrößern** unter dem Text. Esc schließt das Bild. Leere Dokument- und Verknüpfungsbereiche lassen sich bei Bedarf aufklappen.

- Beginnt ein Artikel bereits mit einer Hauptüberschrift (`H1`), wird der doppelte GLPI-Standardtitel darüber automatisch ausgeblendet. Fehlt eine Hauptüberschrift, bleibt der normale Titel sichtbar.
- Angaben zur letzten Aktualisierung und Autorenlinks stehen aufgeräumt unter dem Artikeltext, sodass der Inhalt sofort im Fokus steht.
- Bearbeitung, gespeicherte Texte und Zugriffsrechte bleiben vollständig unverändert.

## Für Administratoren

In der Artikelansicht **Superpowers** gelten die folgenden Einstellungen für alle ausgewählten Profile, sowohl in der Wissensdatenbank als auch in den FAQ. Anfangs sind alle acht Optionen eingeschaltet. Ein Wechsel zu **GLPI-Standard** behält die Auswahl für später bei.

- **Startseite:** Zeigen Sie Favoriten, zuletzt geöffnete Artikel und Artikel zum Entdecken unabhängig voneinander an. Ohne „Zuletzt geöffnet“ speichert Superpowers in dieser Ansicht keine Artikelnummern für den Leseverlauf.
- **Suche und Navigation:** Schalten Sie die Suche mit Vorschau und die Schaltfläche „Artikelbaum“ unabhängig voneinander ein. Die Suche mit Vorschau ersetzt das Suchfeld in der Seitenleiste. Die Artikelfilter in der Kopfleiste sind nur mit der Vorschau verfügbar. Schalten Sie die Vorschau aus, entfallen diese Filter und in der Seitenleiste erscheint wieder die GLPI-Suche. Wenn Sie den Suchbegriff nicht im Tab speichern lassen, entfällt „Zurück zu den Treffern“. Die Vorschau funktioniert weiterhin.
- **Artikel lesen:** Legen Sie fest, ob leere Dokument- und Verknüpfungsbereiche eingeklappt werden und ob sich nicht verlinkte Bilder beim Anklicken vergrößern lassen.

Laden Sie bereits geöffnete Artikel nach Änderungen neu.

1. Öffnen Sie **Konfiguration → Plugins → GLPI Superpowers** mit Berechtigung zum Ändern der Konfiguration.
2. Öffnen Sie die Kachel **Wissensdatenbank**, wählen Sie die Ansicht **Superpowers** und legen Sie die gewünschten Profile fest.
3. Schalten Sie das Modul **Wissensdatenbank** ein und laden Sie geöffnete Artikel- oder FAQ-Seiten neu.

Ein Wechsel zurück auf **GLPI Standard** oder das Ausschalten des Moduls stellt das ursprüngliche Layout sofort wieder her — Profilauswahl und Artikel bleiben erhalten.
