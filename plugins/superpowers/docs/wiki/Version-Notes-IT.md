# Note di versione

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Versioni](https://github.com/rgruenewald/glpi-superpowers/releases) · [Registro completo delle modifiche](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/CHANGELOG.md)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Versionshinweise-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-ES) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-PT-BR)

Queste note spiegano cosa è cambiato per utenti e amministratori rispetto alla wiki precedente, che descriveva la versione 2.4.0. Non sostituiscono i file di rilascio né il registro completo delle modifiche. Prima di dare per disponibile una funzione non ancora pubblicata, controlla la versione installata.

## GLPI Superpowers 4.2.0

I filtri rapidi e l’ordinamento aggiornano l’elenco dei ticket senza ricaricare la pagina quando possibile. Dopo il salvataggio, la vista del ticket richiede solo le nuove voci del registro. Dopo l’aggiornamento dalla versione 4.1.0, ricaricare le schede aperte. Le impostazioni vengono mantenute.

## GLPI Superpowers 4.1.0

La lista di lavoro e l’editor delle email usano le stesse icone per gli stati dei ticket. Gli interruttori hanno un contrasto maggiore nei temi chiari e scuri. Dopo l’aggiornamento dalla versione 4.0.0, ricaricare le schede aperte. Le impostazioni restano invariate.

## GLPI Superpowers 3.4.0

Il modulo opzionale protegge la data di apertura e gestisce risposte degli osservatori, chiusura e rifiuto delle soluzioni. Ticket Workspace aggiunge azioni rapide facoltative, destinazioni preferite e suggerimenti di richiedenti da confermare.

La protezione antispam facoltativa mette in quarantena i messaggi bloccati. Filtra solo i ricevitori Superpowers IMAP. Il rilascio di un messaggio non rimuove il blocco.

## Novità non ancora pubblicate: risposte nel pannello del ticket

Le email e le note private native usano lo stesso pannello, ma mantengono testi separati. Seleziona **Solo ticket** invece di **Email** e conferma la risposta pubblica o la soluzione. Scegli lo stato separatamente. Per inviare una soluzione, scegli **Risolto** in modalità Email invece di cercare un pulsante Soluzione di Ticketmailer.

## GLPI Superpowers 3.0.0

GLPI Superpowers richiede GLPI 12.0.x e PHP 8.3 o successivo tra le versioni supportate da GLPI. Ticketmailer è uno dei cinque moduli, tutti disattivati nelle nuove installazioni.

Le note seguenti descrivono le versioni precedenti di Ticketmailer.

## 2.11.0: creazione manuale dei ticket

Gli amministratori possono indirizzare la creazione manuale a Ticketmailer per entità e profilo dell’interfaccia centrale. L’impostazione predefinita resta GLPI standard. Il modulo di composizione ora include i dettagli del ticket e verifica i modelli di ticket di GLPI. Non è necessaria la migrazione dello schema.

## Sorgenti 2.9.0: caricamento differito del modulo di composizione ed editor affiancato

Consulta **Versioni** per i pacchetti disponibili. I sorgenti della versione 2.9.0 includono queste modifiche:

- All’apertura di un ticket viene precaricato solo il modulo email, se disponibile. La soluzione, la nota interna e i rispettivi editor vengono caricati su richiesta. Al primo clic potrebbe quindi essere necessario attendere.
- Se inizi con una nota interna, i destinatari dell’email vengono verificati solo quando passi a Email.
- Nelle viste ampie del ticket l’editor email si affianca alla cronologia. Puoi spostare il divisore trascinandolo o con i tasti freccia e ripristinarlo con un doppio clic o con Invio. Nelle viste strette si passa da Cronologia a Bozza e viceversa. Le viste non supportate usano la finestra di dialogo.
- Nascondi editor e Scarta modifiche valgono solo per la pagina corrente. Non creano bozze permanenti.
- Il registro degli invii distingue l’invio SMTP dalla registrazione nella cronologia. Non inviare di nuovo un’email già inviata per correggere una voce mancante nella cronologia.

## 2.8.0: permessi di invio e destinatari

L’invio richiede un profilo dell’interfaccia centrale con il diritto di aggiornare i ticket. Il Self-Service mantiene le risposte native. A, CC e CCN ammettono in totale 50 voci. Sugli schermi piccoli le azioni del ticket sono raggruppate.

## 2.7.x: GLPI 12 e nuovi ticket

GLPI 12 è diventato la piattaforma principale nella versione 2.7.0. La versione 2.7.1 corregge un errore di caricamento su GLPI 11. Dalla versione 2.7.2, **Nuova email** imposta la descrizione su un singolo punto per rispettare le regole che richiedono una descrizione. Il corpo del messaggio si trova nella cronologia.

## 2.6.2: allegati inviati

I nuovi file caricati e inviati con successo diventano documenti riutilizzabili del ticket. I documenti esistenti non vengono duplicati e i vecchi caricamenti non vengono recuperati retroattivamente. Il collegamento automatico dei documenti inibisce le notifiche native. Se il collegamento non riesce, il riferimento al commento esistente viene conservato e l’invio SMTP non viene ripetuto.

## 2.6.1: mantenimento dello stato e verifiche del ciclo di vita

- Le risposte e le note interne mantengono lo stato del ticket salvo selezione esplicita di una transizione, anche per i ticket risolti o chiusi per i quali GLPI consente di comunicare.
- Prima dell’invio SMTP o della creazione della nota vengono verificati i permessi nativi sui commenti, le transizioni del ciclo di vita e i campi obbligatori per la risoluzione.
- Risolto resta visibile ma disabilitato quando non è disponibile. Un modulo basato su uno stato del ticket non più attuale viene rifiutato.
- Se il cambio di stato non riesce dopo l’invio, viene segnalato l’errore senza inviare nuovamente l’email.

## 2.6.0: nuove funzioni per la composizione di note interne

Le note interne possono includere allegati, origine del commento e azioni esplicite sullo stato, nel rispetto dei permessi nativi. Il modulo di composizione offre modelli di commento, attività e soluzione. Inserire il testo di un modello non equivale a creare un’attività o a risolvere il ticket. Le notifiche native dei commenti privati restano separate dall’invio delle email composte.

## 2.5.0: configurazione dell’interfaccia

Gli amministratori possono configurare etichette, icone, suggerimenti e visibilità dei pulsanti e dei campi di composizione. Il comando nativo Rispondi può essere reindirizzato a Ticketmailer. Le impostazioni di visibilità non aggirano i permessi o le verifiche lato server.

## 2.4.0: versione di riferimento della documentazione

Le schermate di esempio risalgono a questa generazione del modulo di composizione. I permessi attuali, la verifica dello stato e la conservazione degli allegati possono differire dai comandi raffigurati. Il testo di queste pagine prevale sui dettagli delle schermate.
