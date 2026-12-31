# Area di lavoro dei ticket

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Email e note interne](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-IT) · [Guida per gli amministratori](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-IT)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-ES) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-PT-BR)

L’**Area di lavoro dei ticket** rende più semplice e veloce trovare, ordinare e gestire i ticket, sia nella panoramica sia nei singoli ticket.

*Preferisci un breve video? [Guarda la guida interattiva di un minuto (voce narrante in inglese)](https://github.com/user-attachments/assets/6ac4fc8b-823d-446f-b460-5f7150508c83).*

---

## Per gli operatori: il lavoro quotidiano sui ticket

### 1. Trovare i ticket nella panoramica

![Panoramica dell’area di lavoro dei ticket con navigazione superiore compatta, ricerche salvate raggruppate nella barra laterale sinistra, filtri rapidi ed elenco dei ticket semplificato](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/workspace-overview-en.png)

#### Barra laterale delle ricerche salvate
A sinistra dell’elenco dei ticket, i filtri sono raggruppati in sezioni comprimibili (ad esempio **I miei ticket**, **Tutti i ticket**, **Richiedono attenzione** e **Archivio**) con conteggi in tempo reale.

- Fai clic su un filtro per cambiare subito vista.
- Usa **Trova un filtro** per cercare rapidamente negli elenchi di filtri più lunghi.
- Comprimi la barra laterale con il comando in alto a destra oppure trascina il bordo destro per ridimensionarla. Un doppio clic sul bordo ripristina la larghezza iniziale. Il browser ricorda la larghezza e i gruppi compressi.

#### Ricerca rapida, filtri, ordinamento e raggruppamento
- **Ricerca globale (`Ctrl+K` / `⌘K`):** passa a un ticket o a una voce di menu dall’intestazione compatta.
- **Casella di ricerca:** la lente di ingrandimento avvia una nuova ricerca tra tutti i ticket non eliminati che puoi vedere. L’imbuto restringe la ricerca corrente su tutte le pagine. Inserisci `123` o `#123` per trovare esattamente il ticket 123. Gli altri termini vengono cercati nel titolo e nella descrizione. Fai clic su **×** per cancellare.
- **Filtri rapidi:** restringi l’elenco corrente per stato, assegnatario, richiedente, priorità o intervallo di date. Fai clic su **×** nell’etichetta di un filtro attivo per rimuoverlo oppure su **×** nella barra degli strumenti per cancellare tutti i filtri rapidi. Quando possibile, i filtri rapidi e l’ordinamento aggiornano solo l’elenco dei risultati.
- **Selezione dell’entità:** filtra per reparto o entità con **Trova entità**. Fai clic su **×** per mostrare tutte le entità a cui hai accesso.
- **Ordina e raggruppa:** ordina per qualsiasi campo (fai di nuovo clic per invertire l’ordine) oppure raggruppa i ticket per stato, entità, assegnatario, richiedente, priorità, categoria o data. Fai clic sul titolo di un gruppo per comprimerlo o espanderlo. Se il browser non può salvare le preferenze, l’ordinamento mantiene il raggruppamento e la visualizzazione dello stato. Dopo aver reimpostato la ricerca, GLPI può applicare il raggruppamento della sessione corrente già al primo caricamento.
- **Salvare una ricerca personale:** applica i filtri, fai clic sulla **stella** accanto alla casella di ricerca, inserisci un nome e fai clic su **Salva**. La ricerca personale compare in **Le mie ricerche**. Fai clic sulla stella nella riga per impostarla come vista predefinita oppure sul cestino per eliminare una ricerca personale (i ticket non vengono mai eliminati).

#### Elenco dei ticket e anteprima rapida
- Passa il puntatore sulla riga di un ticket (oppure premi Tab o tocca la riga su uno schermo tattile) per vedere in anteprima la descrizione e i dettagli principali senza aprire il ticket. Premi **Esc** per chiudere l’anteprima.
- Fai clic su una riga per aprire il ticket. La colonna dello stato usa per impostazione predefinita **Icona e testo**. Usa **Visualizzazione dello stato** per mostrare solo il testo, solo l’icona oppure, se disponibile, l’icona prima dell’oggetto. La tua preferenza salvata ha la precedenza.
- Usa i comandi a piè di pagina per cambiare il numero di ticket per pagina o passare da una pagina all’altra.

---

#### Azioni rapide nell’elenco dei ticket

La barra agisce sui ticket selezionati. Il menu **…** della riga e la matita riguardano solo quel ticket. Le azioni sono in ordine alfabetico in ogni gruppo. Per impostazione predefinita, trasferimento e cestino sono sulla barra e la nota interna sotto **…**. Le disposizioni salvate restano invariate. Per segnalare lo spam, attivare la protezione antispam e spostare l’azione sulla barra nelle impostazioni dell’elenco. Comparirà anche nel menu della riga in base ai permessi. Verificare i numeri prima di confermare.

- **Assegna a me** ti assegna il ticket se GLPI lo consente. Le assegnazioni esistenti vengono mantenute. Ricarica la pagina se un’altra persona ha modificato prima il ticket.

Fai clic su un’immagine per ingrandirla. Trascina le azioni tra i gruppi o usa il menu e le frecce. L’ordine alfabetico vale per ogni gruppo. L’anteprima mostra la nuova barra.

![Due ticket selezionati e menu separato del ticket 7](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/quick-actions-en.png)

Superpowers verifica ogni ticket per l’autoassegnazione, le note interne e i trasferimenti. L’anteprima mostra lo stato finale e le assegnazioni mantenute. Controllare le modifiche non confermate prima di riprovare. GLPI comunica l’esito delle altre azioni. L’anteprima avvisa anche se il ticket perderà la categoria.

In **Ticket Workspace → Panoramica ticket** è possibile attivare separatamente barra, menu e modifica dei campi, limitare i profili e riordinare o nascondere le azioni. Le tre opzioni sono disattivate per impostazione predefinita. Restano validi i permessi GLPI e i limiti di trasferimento.

### 2. Lavorare all’interno di un ticket

Ogni intestazione mostra il tipo di voce, la data e l’ora, poi l’autore. Un’icona e un testo distinguono le e-mail in entrata e in uscita. Passa il puntatore su un indirizzo per vederne l’origine. Con i dettagli del ticket di Workspace attivi, Superpowers conserva l’indirizzo del campo «Da» di ogni nuova email importata fino alla cancellazione definitiva della voce o del ticket. Non è una prova di identità. Il richiedente attuale e l’indirizzo del profilo sono indicati separatamente. Senza dati affidabili, il mittente delle vecchie risposte resta sconosciuto.

Le viste **Non letti** e **Richiedono risposta** nella barra laterale coprono tutti i ticket che puoi vedere nelle entità selezionate. I filtri rapidi restringono la ricerca corrente su tutte le pagine. Se manca un conteggio non significa che i risultati siano zero.

- Quando apri un ticket e l’ultimo messaggio pertinente diventa visibile nella scheda attiva, il ticket viene contrassegnato come letto per te. Usa la busta per contrassegnarlo di nuovo come non letto. L’anteprima, la presa in carico o la ricarica della pagina non lo contrassegnano come letto. Riaprirlo può contrassegnarlo come letto. I filtri di lettura personali richiedono l’accesso ai dettagli personalizzati del ticket. Un nuovo messaggio pubblico di un altro partecipante riconosciuto lo contrassegna di nuovo come non letto. Vengono salvati solo gli ID di utente, ticket ed evento, non il contenuto del messaggio.
- **Richiedono risposta** mostra le richieste iniziali aperte e le risposte dei clienti che richiedono una risposta. **Ancora nessuna risposta pubblica** limita i risultati ai ticket che non hanno mai ricevuto una risposta pubblica dal gruppo. Le voci automatiche anonime e le note interne non contano. La richiesta iniziale conta se chi l’ha creata è tra i richiedenti. Il filtro considera clienti i richiedenti e riconosce come risposte del gruppo quelle dei singoli assegnatari o gli invii confermati di Ticketmailer. Ruoli ambigui, autori sconosciuti e note private non contano come risposte dei clienti. I ruoli riflettono le assegnazioni attuali. Non sempre si possono distinguere le azioni automatiche eseguite con un account personale.
- **Risposte dei clienti non lette** include i ticket aperti con una risposta del cliente che non hai letto, anche se nel frattempo il gruppo ha risposto.
- **In attesa di risposta** richiede lo stato In attesa e una risposta del gruppo come ultimo commento pubblico. **In scadenza oggi** controlla il termine per la risoluzione. I filtri delle attività usano invece l’inizio pianificato delle tue attività aperte. Un avviso segnala le risposte dei clienti successive all’ultima modifica dell’attività.
- In **Opzioni del ticket → Visualizzazione del ticket**, **Compatta** riduce gli spazi, **Grande** ingrandisce il testo dei messaggi e le etichette dei campi e **Standard** ripristina la vista originale. Se il salvataggio delle preferenze è attivo, il browser memorizza la scelta per utente. In **Dettagli del ticket**, gli amministratori possono inserire un collegamento HTTPS al manuale per ciascuna lingua: inglese (EN), tedesco (DE), francese (FR), spagnolo (ES), italiano (IT) e portoghese brasiliano (PT-BR). La guida rapida usa il collegamento per la tua lingua di GLPI oppure, se non trova una corrispondenza, quello inglese se configurato.

Usa **Opzioni del ticket** in alto a destra per le viste del ticket, gli elementi collegati e la guida. Il menu a tre punti in basso contiene le azioni del ticket.

In **Opzioni del ticket → Vista e guida → Primi passi**, scegli un argomento o usa **Avanti** per leggere sei brevi suggerimenti. Per terminare la guida usa **Chiudi** o **Esc**. Puoi riaprirla in qualsiasi momento.

**Riprendere un’attività più tardi:** apri un’attività e scegli **Pianifica una data**. I collegamenti rapidi impostano l’inizio alle 15:00 di oggi (solo prima delle 15:00) oppure alle 9:00 di domani, fra tre giorni, fra una o due settimane o fra un mese. Se il giorno non esiste nel mese successivo, viene usato l’ultimo giorno di quel mese. Prima di salvare controlla data, ora, durata e assegnatario. Puoi anche inserire una data personalizzata. **Rimuovi pianificazione** conserva l’attività. Le attività completate scompaiono dall’elenco delle attività aperte.

**Testo non inviato:** finché la vista del ticket resta aperta, Ticketmailer mantiene separati i testi dell’email e della nota interna quando cambi modalità o nascondi l’editor. **Scarta modifiche** riguarda entrambi i testi. Non puoi recuperarli dopo aver cambiato ticket, ricaricato la pagina o chiuso la scheda, né dopo un arresto anomalo. Nulla viene inviato automaticamente.

![Vista di dettaglio dell’area di lavoro dei ticket con elenco di lavoro aperto a sinistra, cronologia della conversazione al centro e barra laterale Dettagli a destra](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/workspace-worklist-en.png)

#### Passare da un ticket all’altro con l’elenco di lavoro
Apri un ticket dalla panoramica e fai clic su **Elenco di lavoro** nell’intestazione in alto a sinistra.

- Quando è disponibile, l’elenco di lavoro sostituisce le frecce di navigazione tra le pagine. Scegli **Ticket** per tornare alla panoramica completa. Quando è visibile, il riquadro **Attività aperte** sostituisce l’icona aggiuntiva dell’elenco.
- Usa la puntina per sganciare dal fondo della pagina il modulo di risposta, nota privata, attività o documento. Il modulo scorrerà con la cronologia. Fai di nuovo clic per fissarlo.
- I filtri della cronologia mostrano prima le voci **Attive**, poi quelle **Inattive**, in ordine alfabetico all’interno di ogni gruppo. **…** raggruppa le altre azioni del ticket.
- Per un’attività usa **Stato successivo** per scegliere se impostare il ticket su **In attesa**. Nei browser supportati scegli **Cattura schermata** e seleziona una fonte per allegare una schermata a una risposta, una nota privata o un’attività. Controlla il contenuto prima di condividerlo.
- L’elenco di lavoro mostra fino a 100 ticket della pagina corrente dei risultati. Puoi così passare al ticket successivo senza tornare all’elenco completo.
- Cerca per numero o titolo del ticket, filtra per stato, assegnazione o priorità alta e ordina o raggruppa direttamente nel pannello laterale. La ricerca rispetta i filtri attivi e cerca solo nella pagina corrente dei risultati. Quando digiti si apre la sezione dei risultati. Cancellando la ricerca ripristini lo stato precedente della sezione, espansa o compressa. Se non ci sono corrispondenze, **Cerca nella panoramica dei ticket** avvia una nuova ricerca dello stesso termine in una nuova scheda, lasciando la bozza nella scheda originale.
- **Aperti di recente** elenca fino a dieci ticket aperti durante questa sessione. Le ricerche e i filtri non cambiano l’elenco. Quando è espanso, i suoi ticket non vengono ripetuti nei risultati. Se vedi **Tutte le corrispondenze sono elencate sopra**, cerca i ticket corrispondenti in quell’elenco.
- **Prima di cambiare ticket:** Ticketmailer non salva bozze permanenti. Apri il ticket successivo in una nuova scheda se devi finire di scrivere più tardi.

#### Modificare i dettagli del ticket
- Fai clic sul **titolo del ticket** per modificarlo direttamente (**Invio** salva, **Esc** annulla).
- Mostra o nascondi la barra laterale destra **Dettagli** dall’intestazione in alto a destra oppure trascinane il bordo per ridimensionarla.
- **Salvataggio automatico:** le modifiche ai campi del ticket (come stato, priorità, categoria o persone) vengono salvate automaticamente. Controlla la conferma nell’intestazione. Risposte, note interne, attività, documenti e soluzioni vengono salvati solo quando fai clic sul rispettivo pulsante di salvataggio o invio.
- I registri tecnici delle modifiche sono nascosti per impostazione predefinita per rendere la conversazione più leggibile. Puoi mostrarli in qualsiasi momento in **Filtro della cronologia → Storico**.

#### Risposte, attività, documenti e trasferimenti
- **Risposta e nota interna:** scrivi email o note private direttamente sotto la cronologia. Usa **−** per ridurre a icona e **×** per scartare. Consulta la [guida alle email e alle note interne](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-IT).
- **Attività:** le nuove attività sono private per impostazione predefinita. Aggiungi una descrizione e, se vuoi, scegli **Pianifica una data** per impostare l’ora di inizio e la durata. Fai clic su una riga in **Attività aperte** per modificarla.
- **Documento:** trascina un file nell’area di caricamento, scegli visibilità e categoria e fai clic su **Aggiungi documento**.
- **Trasferisci ticket (se abilitato per te):** fai clic su **Entità** nella barra laterale Dettagli, scegli l’entità di destinazione, aggiungi eventualmente una nota privata per il passaggio di consegne e conferma. L’anteprima mostra quante assegnazioni rimangono e lo stato risultante. Restano i tecnici autorizzati a prendere in carico ticket in entrambe le entità e i gruppi assegnabili nella destinazione. Lo stato passa a **Nuovo** solo se non rimangono assegnazioni.

---

**Email inoltrate:** attiva il suggerimento nei dettagli del ticket (disattivato per impostazione predefinita). Con un’intestazione chiara gli agenti autorizzati possono ignorare l’indirizzo o confermare un richiedente aggiuntivo. Il testo non prova l’identità. Verifica indirizzo e cronologia: si attivano le notifiche e l’account collegato può ottenere accesso. Senza un account univoco, visibile e valido si aggiunge solo l’indirizzo. I richiedenti esistenti restano invariati.

**Trasferimenti:** usa la stella per i preferiti. Se il salvataggio è attivo, il browser ricorda per utente i preferiti e le ultime cinque destinazioni usate con successo. Compaiono solo destinazioni disponibili, senza duplicati. L’anteprima resta obbligatoria.

## Per gli amministratori

Apri **Configurazione → Plugin → GLPI Superpowers**, fai clic sul riquadro **Area di lavoro dei ticket**, configura le schede descritte di seguito e attiva l’interruttore del modulo. Dopo le modifiche ricarica le pagine aperte.

### Accesso e viste
- **Panoramica dei ticket** e **Dettagli del ticket** si configurano separatamente. Scegli **Area di lavoro dei ticket** o **GLPI standard** per ogni scheda e assegna i profili abilitati dell’interfaccia centrale. GLPI continua a verificare l’accesso in lettura ai ticket.
- Tornando a **GLPI standard** o disattivando il modulo, conservi tutti i gruppi di ricerca, le preimpostazioni e le assegnazioni dei profili.
- Configura la barra di navigazione superiore compatta, i collegamenti rapidi, il logo e la pagina iniziale degli operatori in [Navigazione e aspetto](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-IT#configurare-i-moduli).

### Barra laterale della panoramica e filtri standard
- In **Panoramica dei ticket → Barra laterale**, configura la disposizione compatta, le schede, i conteggi in tempo reale, la soglia per la ricerca dei filtri (predefinita: 8 voci) e la memorizzazione di larghezza e visibilità per browser.
- **Mostra mini cruscotto** attiva o disattiva la barra di stato colorata di GLPI sopra l’elenco dei ticket. La modifica aggiorna il valore predefinito di sistema di GLPI, ma le preferenze personali hanno ancora la precedenza. Attivando la barra, attivi l’Area di lavoro dei ticket anche se entrambe le viste dei ticket usano i valori predefiniti di GLPI. Per disattivare l’ultima funzione occorre confermare. L’interruttore del modulo nella panoramica lascia invariato il cruscotto.
- **Filtri di ricerca:** attiva o disattiva ciascuno dei quattro gruppi di preimpostazioni o dei 26 filtri predefiniti integrati (13 sono attivi inizialmente, *Chiusi* è disattivato). Trascina le maniglie o usa `Alt + ↑/↓` per riordinare le voci all’interno di un gruppo.
- **Ricerche condivise di GLPI:** trascina le ricerche di ticket salvate e condivise in GLPI o usa **+** per assegnarle a gruppi predefiniti o personalizzati. **×** rimuove solo l’assegnazione al gruppo.
  - **Attenzione:** in **Gestisci ricerche condivise di GLPI**, **Elimina definitivamente** rimuove la ricerca condivisa e i relativi avvisi per tutti gli utenti. Richiede il permesso di eliminazione definitiva e non modifica i ticket.
  - In alternativa, modifica direttamente **Filtri di ricerca (JSON)**. Le modifiche valide vengono salvate automaticamente. Ogni ID di ricerca può appartenere a un solo gruppo:

    ```json
    {"groups":[{"label":"Support","ids":[101,102]}]}
    ```

### Dettagli del ticket e trasferimento controllato
- In **Area di lavoro dei ticket → Dettagli del ticket**, configura l’elenco di lavoro, la disposizione della cronologia, la creazione di attività private per impostazione predefinita, la disposizione della barra delle azioni (pulsante diretto, menu **…** o azione nascosta), l’ordine e la visibilità dei gruppi di campi. I campi obbligatori e gli errori di convalida restano sempre accessibili.
- **Trasferimento dei ticket:** per impostazione predefinita nessun profilo è autorizzato. Seleziona esplicitamente i profili dell’interfaccia centrale che possono trasferire ticket aperti a entità al di fuori del proprio ambito di lettura. Questo non concede ulteriori diritti di lettura sulle entità di destinazione. Prima di autorizzare i trasferimenti tra entità, controlla i beni, i contratti, i fornitori, gli OLA o gli SLA collegati.
