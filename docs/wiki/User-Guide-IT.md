<!-- markdownlint-disable MD013 -->

# Guida per gli utenti: email e note interne (Ticketmailer)

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Area di lavoro dei ticket](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-IT) · [Risoluzione dei problemi](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-IT)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Benutzerhandbuch-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-ES) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-PT-BR)

Con **Ticketmailer** puoi rispondere ai clienti via email, avviare una nuova conversazione via email o scrivere una nota interna per il tuo gruppo senza uscire da GLPI.

> **Da sapere:** i pulsanti e le opzioni visibili dipendono dai tuoi permessi e da come l’amministratore ha configurato GLPI Superpowers.

## Guida rapida: rispondere a un ticket

1. Apri un ticket e fai clic su **Rispondi** (o **Risposta via email** / **Risposta**).
2. Controlla i destinatari (**A**, **CC**, **CCN**) e l’**Oggetto**.
3. Scrivi il messaggio e allega i file necessari al destinatario.
4. Controlla **Stato successivo** (ad esempio, mantieni lo stato corrente, imposta **In attesa** o contrassegna il ticket come **Risolto**).
5. Fai clic una sola volta su **Invia**. L’email inviata compare direttamente nella conversazione del ticket.

> **Importante per i CCN:** gli indirizzi in **CCN** sono nascosti nell’email ricevuta dai destinatari, **ma chiunque nella tua organizzazione possa aprire il ticket può vedere l’intero elenco dei CCN** nella cronologia del ticket e nel registro degli invii. Non usare CCN per indirizzi che devono restare nascosti ai colleghi con accesso al ticket.

---

## Segna come spam

In Ticketmailer o con l’azione rapida facoltativa di Ticket Workspace, verifica il ticket e il mittente. Entrambe le opzioni disponibili sono selezionate. Deselezionane una per spostare solo questo ticket nel cestino o bloccare solo l’indirizzo esatto per tutti i ricevitori filtrati. Conferma. Gli altri ticket non cambiano. Controlla From prima di confermare. Per gli inoltri è l’indirizzo di chi inoltra, non quello citato nel testo.

Seleziona al massimo 50 ticket alla volta.

Filtra per nome. I link aprono utenti ed entità in base ai permessi. La quarantena indica oggetto e data di eliminazione. L’anteprima di testo non carica immagini o allegati e non rilascia il messaggio. Può mancare per messaggi grandi o danneggiati.

Fai clic su un titolo per ordinare. Usa gli imbuti per combinare i filtri. Reimposta cancella tutti i filtri della scheda.

![Segna come spam](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/spam-mark-en.png)

In **Assistenza → Protezione antispam** gli agenti possono bloccare o sbloccare qualsiasi indirizzo. Cerca per indirizzo o dominio, filtra per agente, entità o data e consulta corrispondenze, cronologia e blocchi rimossi. Lo sblocco riguarda solo i nuovi messaggi. Un messaggio bloccato non genera ticket né risposta automatica. Con accesso all’entità e a tutti i suoi ticket, rilascia un messaggio una volta. GLPI applica le regole e crea un ticket o aggiunge una risposta autorizzata a un ticket aperto. I casi dubbi restano in quarantena. Il blocco resta attivo. Restano i limiti di GLPI sugli allegati.

## Pubblicare senza inviare email

Se **Risposta pubblica senza email** è attiva, apri **Rispondi** e scegli **Email** (predefinita) o **Solo ticket**. Le due modalità condividono il testo e i nuovi file caricati. Destinatari, oggetto, opzioni di invio, cronologia e file selezionati dal ticket valgono solo per l’email e vengono conservati quando torni a questa modalità. Rimuovi le immagini incorporate prima di pubblicare. Controlla lo stato e scegli **Pubblica senza inviare email**. Con **Risolto**, scegli invece **Salva soluzione pubblica senza email**. In questo modo registri una soluzione, non una seconda risposta.

Il testo è **visibile a chi legge il ticket**. Non vengono creati né un’email né una voce nel registro degli invii. Per le informazioni private usa **Nota interna**. **Invia** richiede comunque un destinatario. In caso di interruzione, controlla il ticket prima di riprovare.

## 1. Scrivere una risposta via email

Facendo clic su **Rispondi** apri l’editor email direttamente nel ticket, così puoi leggere la conversazione mentre scrivi.

![Modulo email di Ticketmailer affiancato alla cronologia di un ticket GLPI con A, CC, CCN, etichetta dell’oggetto, editor di testo formattato, allegati, modelli e Stato successivo](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-reply-en.png)

- Ti serve più spazio? Trascina il divisore o usa **−** per ridurre a icona l’editor mentre controlli altro nella stessa pagina del ticket.
- Fai clic su **×** (o **Scarta modifiche**) e conferma per cancellare il messaggio non ancora completato.
- **Nota:** i messaggi non inviati non vengono salvati come bozze. Se ricarichi o lasci la pagina prima dell’invio, perdi il testo digitato.

### Scegliere i destinatari

- **A** contiene automaticamente i richiedenti del ticket.
- **CC** contiene automaticamente gli osservatori del ticket.
- I tecnici assegnati **non** vengono aggiunti automaticamente.
- Fai clic su **+ CC** o **+ CCN** per aggiungere altri destinatari.

Puoi inserire fino a **50 destinatari** in totale (A, CC e CCN insieme):

- **Colleghi e utenti GLPI:** digita almeno due lettere di un nome, nome utente o indirizzo email e scegli tra i suggerimenti.
- **Persone esterne:** digita o incolla direttamente un indirizzo email. Puoi separare più indirizzi con virgole, punti e virgola o andando a capo.
- Fai clic sulla **×** nell’etichetta di un indirizzo per rimuoverlo.

Se un indirizzo contiene un errore, GLPI lo evidenzia e ti chiede di correggerlo prima dell’invio. Nessun indirizzo viene scartato senza avviso.

### Oggetto e associazione delle risposte al ticket corretto

Accanto al campo dell’oggetto vedrai una piccola etichetta come **`[GLPI #123]`**. Aiuta il ricevitore di posta di GLPI ad associare le risposte in arrivo a questo ticket. Ticketmailer non scarica direttamente la posta in arrivo.

Attiva **Opzioni di invio → Invia senza ID del ticket** solo se vuoi iniziare una conversazione email separata. **Le risposte a quel messaggio potrebbero aprire un nuovo ticket.**

### Usare i modelli e gli articoli della base di conoscenza

Posiziona il cursore nella risposta o nella nota privata e apri **Modelli e conoscenza**. **Tutti** cerca contemporaneamente nei modelli di risposta, nei modelli di soluzione e negli articoli della base di conoscenza. Se non inserisci un termine di ricerca, GLPI suggerisce articoli in base al titolo del ticket. Se è disponibile una sola fonte, non serve un filtro. Un segno più dopo il numero dei risultati indica che puoi caricarne altri.

Il filtro mantiene il termine di ricerca. Fai clic su un risultato o usa i tasti freccia per vederne l’anteprima. **Esc** chiude la finestra di selezione senza modifiche. Solo **Inserisci** aggiunge il testo nella posizione del cursore. Non cambia lo stato del ticket. Prima dell’invio verifica che il contenuto sia adatto al destinatario.

I risultati sono raggruppati per fonte. L’anteprima mostra l’entità quando GLPI la fornisce. Per i modelli con lo stesso nome, l’entità compare anche nell’elenco.

**Creare contenuti:** **+ Nuovo** elenca solo le azioni consentite. Se è disponibile una sola azione, si apre direttamente il relativo modulo. Per i modelli, seleziona l’entità e inserisci un titolo e un testo. Se possibile, viene preselezionata l’entità del ticket. **Salva** crea soltanto il modello. **Salva e inserisci** lo inserisce anche nella posizione del cursore. Nessuna delle due azioni cambia lo stato o invia un messaggio.

Scegli **Dalla risposta corrente** o **Dalla nota privata corrente** per partire dalla bozza. L’opzione è nascosta se la bozza è vuota. Se hai evidenziato un passaggio prima di aprire la finestra di selezione, scegli un tipo di modello o di articolo in **Selezione**, **Intera risposta** o **Intera nota privata**. Le note private richiedono conferma. Rileggi il testo semplice e rimuovi i dati riservati e personali. **Salva** crea il modello senza inserire nuovamente il testo. **Torna alla ricerca** ripristina i risultati precedenti.

Gli **articoli della base di conoscenza** vengono salvati senza un pubblico assegnato e non come FAQ. Usa **Apri articolo** per gestire la visibilità in GLPI. In base ai permessi, dall’anteprima puoi modificare l’articolo in una nuova scheda oppure scegliere **Segnala un errore** per salvare un commento all’articolo. Può vederlo chi ha accesso ai commenti. L’azione non apre un ticket e non garantisce l’invio di una notifica.

---

## 2. Allegare file e cronologia del ticket

I nuovi file sono riservati a questa risposta. Trascorse 24 ore dalla sua apertura, la pulizia successiva elimina i file inutilizzati. Gli allegati inviati restano disponibili.

L’anteprima e l’email escludono le copie della cronologia contrassegnate automaticamente nelle risposte precedenti. Le citazioni manuali, i testi meno recenti senza contrassegno e i messaggi completi nel ticket restano invariati.

### Aggiungere nuovi file o schermate

- Fai clic su **Allega file** o trascina i file nell’area di caricamento.
- Per inserire un’immagine direttamente nel testo, incolla una schermata o usa il pulsante delle immagini dell’editor.
- Dopo l’invio, i file caricati vengono salvati automaticamente nel ticket. Tu o un collega potrete riutilizzarli nelle risposte successive.

### Riutilizzare file già presenti nel ticket

In **File del ticket**, posiziona il puntatore su un file di testo semplice o un’immagine supportata oppure raggiungilo con la tastiera per vederne l’anteprima. Seleziona i file e premi **Esc** per chiudere la finestra di selezione.

Usa **File del ticket** per allegare file già caricati nel ticket o nelle sue risposte pubbliche. I file delle note interne private non compaiono **mai** qui, per evitare di inviarli per errore ai clienti.

### Includere la conversazione precedente

Attiva **Includi cronologia** per citare la conversazione pubblica precedente sotto il tuo messaggio.

- Le note interne private e i relativi allegati non vengono **mai** inclusi.
- Prima di attivare l’opzione, rileggi comunque la conversazione: una risposta pubblica precedente potrebbe contenere dettagli che non vuoi condividere con i nuovi destinatari.

---

## 3. Scrivere una nota interna

Vuoi lasciare una nota visibile solo al tuo gruppo? Fai clic su **Nota interna** in fondo al ticket oppure passa a **Nota interna** nell’editor.

![Editor della nota interna integrato in un ticket GLPI con avviso di riservatezza e pulsante Aggiungi nota interna](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-note-en.png)

- Le note interne **non hanno campi per i destinatari email** e **non vengono mai inviate ai clienti**.
- Un avviso giallo ricorda che solo gli utenti autorizzati possono vedere la nota.
- Finché il ticket resta aperto, puoi passare da **Email** a **Nota interna** e viceversa. I due testi restano separati.
- Fai clic su **Aggiungi nota interna** per salvarla nella cronologia.

> **Nota:** alle note interne si applicano le normali regole di GLPI per le note private. In base alle impostazioni di GLPI della tua organizzazione, i colleghi che seguono il ticket potrebbero comunque ricevere una notifica standard di GLPI sulla tua nota.

---

## 4. Scegliere lo stato del ticket

Prima di fare clic su **Invia** (o **Aggiungi nota interna**), controlla **Stato successivo**:

- **Stato corrente / Invariato:** mantiene il ticket nello stato attuale.
- **In attesa:** utile quando aspetti una risposta dal cliente. L’amministratore può preselezionarlo per le email.
- **In lavorazione:** porta il ticket alla fase di lavoro attivo, se i tuoi permessi lo consentono.
- **Risolto:** per le email, Ticketmailer salva la soluzione solo dopo aver inviato il messaggio e averlo registrato nella cronologia. Se GLPI segnala che il cambio di stato non è riuscito, verifica e correggi separatamente lo stato del ticket. **Non inviare di nuovo l’email.**

Se qualcun altro ha aggiornato lo stato del ticket mentre scrivevi, GLPI ti chiederà prima di ricaricare la pagina per non sovrascrivere la modifica.

---

## 5. Avviso sulla casella di posta di GLPI

Ticketmailer ti avvisa quando un destinatario coincide con l’indirizzo email usato per accedere a un ricevitore di posta attivo di GLPI. Un messaggio a quella casella può rientrare in GLPI e generare un ciclo. Questo controllo non rileva alias, inoltri o caselle con nomi di accesso diversi da indirizzi email.

1. Ricontrolla l’indirizzo e rimuovilo se è stato aggiunto per errore.
2. Conferma l’eccezione e invia solo se intendi davvero scrivere a quell’indirizzo.

---

## 6. Verificare se l’email è stata inviata

Fai clic una sola volta su **Invia** e attendi la conferma. L’email viene inviata subito. Non sono previsti nuovi tentativi automatici in background.

Se hai dubbi sull’invio di un messaggio, apri la scheda **Registro degli invii email** del ticket:

| Esito | Significato | Cosa fare |
| --- | --- | --- |
| **Non confermato** | L’invio non è confermato. | Verifica con l’amministratore prima di riprovare. |
| **Inviato / Registrato** | L’email è stata consegnata al server di posta e aggiunta alla cronologia del ticket. | Se è comparso un avviso sullo stato, controlla separatamente lo stato del ticket. |
| **Non riuscito** | Non è stato possibile inviare l’email. | Controlla il messaggio di errore o chiedi aiuto all’amministratore. |
| **Inviato / In sospeso** o **Inviato / Non riuscita** | Il server di posta ha accettato il messaggio, ma la registrazione nella cronologia è ancora in sospeso o incompleta. | **Non fare di nuovo clic su Invia**, altrimenti il cliente riceverà due volte l’email. Chiedi all’amministratore di controllare il ticket. |

---

## 7. Scrivere una nuova email (senza ticket)

Vuoi contattare qualcuno per primo e creare contemporaneamente un ticket?

![Pagina Nuova email in GLPI con selezione dell’entità mittente, campi A, CC e CCN, oggetto, editor di testo formattato e caricamento degli allegati](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-new-email-en.png)

1. Fai clic su **Nuova email** nella barra di navigazione superiore (o su **Assistenza → Nuova email**). *(Se l’amministratore ha attivato **Solo Ticketmailer**, basta fare clic su **Crea ticket**.)*
2. Scegli il **Mittente** (il reparto o l’entità da cui scrivi).
3. Inserisci almeno un destinatario in **A**, scrivi l’oggetto e il messaggio e allega i file necessari.
4. Controlla la firma e fai clic una sola volta su **Crea ticket e invia**.

GLPI crea automaticamente il ticket, associa i destinatari in **A** come richiedenti e quelli in **CC** come osservatori e invia la tua email come primo messaggio. Puoi fare clic su **Annulla** in qualsiasi momento per uscire senza creare un ticket.

---

## Ti serve aiuto?

- [Guida all’area di lavoro dei ticket](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-IT): lavorare con code, filtri, elenco di lavoro, attività e documenti
- [Notifiche agli operatori](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-IT): attivare gli avvisi email personali sulle attività dei ticket
- [Risoluzione dei problemi](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-IT): cosa fare se manca un pulsante o un invio non riesce
- [Guida per gli amministratori](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-IT): riferimento per la configurazione destinato agli amministratori IT
