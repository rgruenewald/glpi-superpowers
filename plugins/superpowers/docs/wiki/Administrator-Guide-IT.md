# Guida per gli amministratori

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Installazione](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-IT) · [Guida per gli utenti](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-IT) · [Risoluzione dei problemi](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-IT)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-ES) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-PT-BR)

Riferimento tecnico per gli amministratori che configurano **GLPI Superpowers 4.x** su GLPI 12.0.x (PHP ≥ 8.3).

---

Il plugin segue la lingua delle preferenze utente di GLPI. Supporta inglese (EN), tedesco (DE), francese (FR), spagnolo (ES), italiano (IT) e portoghese brasiliano (PT-BR). Per le altre lingue usa l’inglese. Non serve impostare una lingua separata per il plugin.

## Configurare i moduli

Apri **Configurazione → Plugin → GLPI Superpowers** (`front/config.php`) con il permesso `UPDATE` sulla configurazione. Nelle nuove installazioni tutti e **otto i moduli** sono inizialmente **disattivati**.

![Sette moduli, solo Ticket Workspace attivo](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/module-hub-en.png)

- Fai clic su un riquadro per configurarne le opzioni. Usa l’interruttore del riquadro per attivare o disattivare subito il modulo.
- Disattivando un modulo ne sospendi gli hook e l’interfaccia, ma conservi tutte le impostazioni. Dopo le modifiche ai moduli, ricarica le pagine aperte nel browser.
- **Configurazione necessaria** indica che il modulo è disattivato. Attivando una vista, una funzione di navigazione o la personalizzazione del marchio, attivi il modulo corrispondente se tutti i requisiti sono soddisfatti.
- Basta attivare il mini cruscotto per attivare l’Area di lavoro dei ticket. Disattivando il modulo dalla panoramica, l’impostazione globale del cruscotto di GLPI resta invariata.
- Modificare le funzioni esistenti o cambiare i profili non basta per attivare un modulo. Usa l’interruttore nella panoramica dei moduli. Nelle pagine di dettaglio puoi anche selezionare **Attivo** o **Inattivo** accanto al titolo.
- Quando selezioni una funzione senza profili assegnati, si apre l’elenco. Selezionando il primo profilo salvi insieme entrambe le scelte. La rimozione dell’ultimo profilo richiede conferma: la funzione torna a GLPI standard oppure, se non restano funzioni utilizzabili, il modulo si disattiva.
- La selezione dei profili controlla **solo la disponibilità nell’interfaccia**. Non concede mai permessi su ticket, entità o ricerche di GLPI.

### Prestazioni

Nella pagina iniziale e nella lista dei ticket, GLPI raggruppa gli aggiornamenti in sospeso quando il cruscotto torna visibile. Attiva come sempre l’aggiornamento automatico in GLPI. Il caricamento iniziale, le azioni manuali e la ricerca non cambiano.

Se cambi profilo o entità in un’altra scheda, ricarica questa pagina. Il nuovo profilo potrebbe non avere accesso al cruscotto precedente.

**Elenco ticket di Workspace: intervallo di aggiornamento dopo un minuto di inattività (secondi)**: Il valore predefinito è 15 secondi. Con 30, 60 o 120 secondi, l’elenco (incluse le ricerche salvate) verifica se occorre aggiornare al ritorno nella scheda o al movimento del puntatore. Modifica e selezione continuano a sospendere l’aggiornamento. Con questi intervalli più lunghi, l’aggiornamento si sospende anche quando i risultati hanno il focus della tastiera. La sola espansione della sezione attiva del menu verticale non lo sospende.

Se allargando la finestra si apre automaticamente la barra laterale di Workspace, questa richiede le ricerche di ticket salvate una sola volta. GLPI conta i risultati come di consueto.

La diagnostica verifica PHP OPcache e la modalità debug della sessione. La misurazione locale facoltativa copre anche i dettagli dei ticket, la ricerca globale e la base di conoscenza. Misura localmente il caricamento per tutti gli utenti. Con il modulo attivo, ricarica la pagina iniziale e apri «Caricamento» in fondo (solo amministratori). Nessun salvataggio o invio.

Entrambi i tempi partono dall’inizio della navigazione. Non sommarli. Il conteggio include i file in cache e può essere incompleto. Questi valori non indicano quando la pagina è diventata utilizzabile. Confronta più caricamenti della stessa pagina con lo stesso profilo e una cache simile. La disattivazione ha effetto dal prossimo caricamento completo. `window.superpowersTiming`: `responseMs`, `loadMs`, `resources`.

Con 30, 60 o 120 secondi, le richieste automatiche si sospendono anche quando l’elenco è fuori vista. Viene precaricato lo script di ricerca o dei campi di dettaglio in base alla vista. Con la misurazione locale, `performance.getEntriesByName("superpowers:workspace-ready")[0]?.startTime` nella console del browser indica i millisecondi dalla navigazione alla prima verifica riuscita: il campo di ricerca o il pulsante dei dettagli è inizializzato, visibile e raggiungibile al centro. Senza verifica riuscita non c’è un valore. Non misura l’intera pagina né la latenza di un clic.

Solo la pagina delle impostazioni delle prestazioni verifica se PHP OPcache è piena, se PHP può scrivere nella directory della cache locale di GLPI, se il registro generale delle query è attivo e se ci sono azioni automatiche in attesa in modalità GLPI. In attesa non significa in ritardo. Verificare la pianificazione di sistema prima di passare alla modalità CLI. Il controllo non verifica le cache remote né l’esecuzione CLI. In assenza di permessi o informazioni, lo stato resta sconosciuto.

### Navigazione e aspetto

- **Menu e disposizione:** imposta la posizione del menu centrale di GLPI (`A sinistra` o `In alto`). La modifica aggiorna il valore predefinito di sistema di GLPI. Le preferenze personali hanno la precedenza.
- **Intestazione e navigazione:** scegli **Superpowers** o **GLPI standard** per ciascun profilo.
  - **Compatta** riunisce in un’unica riga in alto i collegamenti fissati, la ricerca globale (`Ctrl+K` / `⌘K`) e **Nuova email**. **Estesa** mantiene una seconda riga.
  - Fissa o riordina i collegamenti del menu principale di GLPI con **+** o trascinandoli (`Alt + ←/→`). Compaiono solo le voci consentite dal profilo dell’utente. **Menu GLPI** permette sempre di accedere al menu nativo.
- **Logo e colori:** carica un logo PNG, JPG o WebP (fino a 2 MB) oppure importalo una volta tramite un URL HTTPS diretto. Viene salvata solo una copia PNG locale ridimensionata. Scegli una cornice rettangolare, arrotondata o circolare e configura i colori per **Modalità chiara** e **Modalità scura** con avvisi integrati sul contrasto.
- **Pagina iniziale e collegamenti:** imposta separatamente per ogni profilo la destinazione del logo e la pagina iniziale dell’operatore, aperta una volta per sessione (`Panoramica dei ticket` o `GLPI standard`). Per **Panoramica dei ticket**, GLPI Superpowers usa la prima opzione disponibile: la ricerca personale predefinita dell’operatore, la ricerca condivisa configurata, il filtro preimpostato configurato o l’elenco standard dei ticket. I collegamenti diretti ai ticket continuano ad aprire il ticket.

### Regole dei ticket

Le modifiche alle regole vengono salvate subito. Attiva il modulo separatamente. Le regole valgono sul server per tutte le entità, indipendentemente da Ticket Workspace. Per impostazione predefinita GLPI non cambia.
![Regole per data di apertura, risposte degli osservatori, chiusura e rifiuto](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticket-rules-en.png)


- Proteggi la data di apertura dopo la creazione. Le eccezioni seguono il profilo attivo senza concedere diritti.
- Le risposte pubbliche degli osservatori senza altri ruoli possono mantenere il ticket in attesa o riprendere la lavorazione (Nuovo senza assegnazione). Le note private sono escluse.
- Seleziona i tipi di soluzione per la chiusura immediata senza cambiare il termine dell’entità.
- Per un rifiuto esplicito nel modulo GLPI, seleziona i tipi di soluzione e lo stato: Nuovo, In lavorazione o Chiuso. Le assegnazioni restano invariate. Senza selezione o per risposte normali decide GLPI. Dopo la chiusura non è possibile rifiutare.

### Guide degli altri moduli

- [Area di lavoro dei ticket](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-IT#per-gli-amministratori): barra laterale della panoramica, filtri standard preimpostati, gruppi di ricerca JSON, dettagli del ticket e trasferimento controllato tra entità
- [Base di conoscenza](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-IT#per-gli-amministratori): vista di lettura semplificata per articoli e FAQ
- [Notifiche agli operatori](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-IT#per-gli-amministratori): avvisi facoltativi in coda sugli eventi dei ticket e modelli GLPI

---

## Protezione antispam

Come Super-Admin, attiva la protezione e sospendi la raccolta. Dedica un ricevitore GLPI con porta esplicita, **Superpowers IMAP**, TLS con verifica del certificato, UIDPLUS e From come richiedente. Prima delle regole in conflitto o dinamiche, crea una regola con il solo criterio di uguaglianza a questo ricevitore. Assegna l’entità solo in GLPI. I nuovi ricevitori Superpowers IMAP vengono filtrati automaticamente. Escludi i ricevitori in **Eccezioni**. Ricontrolla eccezioni se cambia la casella o l’entità. Un instradamento ambiguo ferma la raccolta. IMAP standard ignora il filtro. Usa cartelle diverse per i messaggi in arrivo, accettati e rifiutati. Ogni lotto verifica tutto il registro di audit. Controlla la durata della raccolta quando il registro cresce.

Usa solo regole di rifiuto senza risposta. Sospendi la raccolta prima di modificare le regole. I messaggi in quarantena contano nel limite comune di raccolta. Se il registro mailgate segnala un’importazione interrotta, sospendi il ricevitore. Confronta UIDVALIDITY e UID con la casella e verifica ticket e follow-up prima del recupero manuale. Il messaggio resta nella casella e non viene reimportato automaticamente.

Ogni ciclo di raccolta considera i messaggi presenti al suo avvio. I nuovi messaggi entrano nel ciclo successivo. In questo modo è possibile ricontrollare i messaggi illeggibili anche se continuano ad arrivare nuove email.

Le eccezioni si salvano automaticamente. Superpowers usa From senza autenticarlo. Filtra le falsificazioni sul server di posta. Le risposte dirette dei partecipanti autorizzati da GLPI su un ticket aperto della stessa entità superano il blocco. Il numero del ticket non basta.

Solo i Super-Admin gestiscono domini, protezione prioritaria, ripristino, eliminazione definitiva e audit separato. Una catena danneggiata impedisce la scrittura nel registro. Un ripristino completo del database non è rilevabile localmente. Controlla **SpamRetention**: elimina gli originali cifrati, anche rilasciati, dopo 30 giorni per impostazione predefinita (1–365). Sospendi la raccolta e risolvi le importazioni in sospeso prima di disattivare il modulo. GLPI raccoglierà le email senza filtro. Ripristina IMAP prima di disattivare tutto il plugin. La disinstallazione cancella i dati del plugin.

Solo i super amministratori possono gestire i caratteri jolly in entrambi gli elenchi. La protezione ha la precedenza. Esempi per dominio, prefisso, sottodomini ed estensioni diverse: `*@example.org`, `news-*@example.org`, `*@*.example.org`, `*@example.*`.

I super amministratori impostano il periodo di conservazione nella quarantena.

![Mittenti bloccati](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/spam-list-en.png)

## Ticketmailer: funzioni e permessi

Ticketmailer è un **client per l’invio di email dal contesto dei ticket**, non una casella di posta in arrivo né una coda di notifica. Non dispone di lettore IMAP, salvataggio permanente delle bozze, coda di invio o impostazioni SMTP separate. Le risposte in arrivo dipendono dai ricevitori di posta già configurati in GLPI.

- **Invio di risposte:** richiede l’interfaccia centrale, l’accesso all’entità, i permessi `READ` e `UPDATE` sul ticket, il permesso di creare commenti e l’autorizzazione sia del profilo sia della regola di risposta.
- **Nuova email per avviare una conversazione:** richiede l’interfaccia centrale e i permessi `CREATE`, `READ` e `UPDATE` sui ticket nell’entità mittente selezionata.
- **Audit e allegati:** per consultare il registro degli invii, vedere i dettagli dei messaggi o scaricare gli allegati salvati è necessario superare il controllo `Ticket::canViewItem()`.
- **Amministrazione:** richiede il permesso `UPDATE` sulla configurazione di GLPI.

---

## Trasporto in uscita e scelta del mittente

- Configura e verifica SMTP nelle impostazioni email native di GLPI. Ticketmailer invia direttamente tramite `GLPIMailer` e **non** instrada **mai** le email composte attraverso la coda di notifica di GLPI.
- Ogni invio convalidato comporta **un solo tentativo SMTP** senza ripetizioni automatiche.
- **Risposte:** l’indirizzo e il nome nel campo `From` dipendono dall’entità del ticket.
- **Nuova email:** l’utente seleziona un’entità mittente autorizzata. Questa determina l’indirizzo `From`, l’entità del ticket, il modello e la firma senza cambiare l’entità attiva dell’utente in GLPI.

---

## Modelli per entità, firme e regole di risposta

In **Ticketmailer → Risposte e cronologia**, assegna i profili dell’interfaccia centrale che possono usare Ticketmailer. Gli altri profili mantengono le azioni native dei ticket di GLPI.

Se necessario, attiva qui **Risposta pubblica senza email**. Nelle nuove installazioni è disattivata.

In **Azioni e campi** puoi fissare **Soluzione** e **Richiedi approvazione**. Entrambe sono disattivate per impostazione predefinita. Possono apparire solo le azioni consentite da GLPI per il ticket e non nascoste nei dettagli del ticket. **Entità superiori nell’elenco dei mittenti** mostra il percorso dell’entità senza cambiare i mittenti disponibili.

In **Modello per entità** e **Creazione dei ticket**, i risultati si aggiornano mentre digiti. La ricerca copre tutte le entità accessibili e mostra fino a 20 risultati per pagina. Modificando un modello, aggiorni automaticamente il modello effettivo dell’entità e delle sottoentità visibili che lo ereditano.

| Impostazione | Funzione |
| --- | --- |
| **Modello di notifica** | Fornisce l’oggetto iniziale e la firma modificabile (non attiva l’invio tramite il motore di notifica). |
| **Firma** | Firma in testo formattato ripulito con le variabili supportate. Se vuota, viene cercata risalendo l’albero delle entità. |
| **Preseleziona “In attesa” per le risposte** | Imposta **Stato successivo** su **In attesa** dove consentito. |
| **Voce più recente della cronologia per prima** | Determina l’ordine di visualizzazione della cronologia. |
| **Regola di risposta per profilo** | Imposta la regola di risposta per il profilo. |

### Precedenza delle regole di risposta

Ordine di valutazione: **corrispondenza esatta di entità e profilo** → **valore predefinito dell’entità** → **valore predefinito globale (`Disponibile`)**.

I tre valori salvati `Disponibile`, `In primo piano` e `Nascondi risposta nativa` sono mantenuti per compatibilità. Non modificano la visualizzazione del pulsante di risposta.

**Mostra il pulsante Rispondi** è attivo per impostazione predefinita. Chi può rispondere con Ticketmailer vede il pulsante **Rispondi** di Ticketmailer al posto della voce nativa del menu di GLPI. Disattiva questa opzione per mantenere la voce nativa. La regola di risposta non modifica questa impostazione.

---

## Modalità di creazione manuale dei ticket

In **Ticketmailer → Creazione dei ticket**, imposta il **Valore predefinito globale** per le entità esistenti e nuove. Il valore iniziale è **GLPI standard**. Le eccezioni esistenti vengono conservate: il profilo prevale sull’entità e l’entità sul valore predefinito globale. Per rimuovere un’eccezione, seleziona **Valore predefinito globale** per l’entità o **Valore predefinito dell’entità** per il profilo.

- **`GLPI standard` (predefinita):** mantiene separati il comando nativo **Crea ticket** e **Nuova email**.
- **`Solo Ticketmailer`:** indirizza **Crea ticket** dell’interfaccia centrale e **Aggiungi** dell’elenco dei ticket al modulo di composizione di Ticketmailer (`front/new.php`). Blocca la creazione dal modulo nativo centrale e la creazione rapida in Kanban. Self-Service, ricevitori di posta, API e creazione automatica restano invariati.
  - *Prima di attivare la modalità:* prova con un solo profilo gli indirizzi dei mittenti, SMTP, i permessi di creazione, lettura e aggiornamento dei ticket e i campi obbligatori dei modelli di ticket.

---

## Destinatari, controllo delle caselle di posta e regole della cronologia

- **Valori predefiniti:** richiedenti → `A`; osservatori → `CC`. Gli assegnatari **non** vengono aggiunti automaticamente. Limite: **50 voci complessive** tra `A`, `CC` e `CCN`. Le risposte ammettono anche solo CCN. **Nuova email** richiede almeno un destinatario in `A`. Il server rifiuta le voci non valide.
- **Controllo delle caselle di posta (non esaustivo):** confronta i destinatari normalizzati con gli indirizzi email validi in `glpi_mailcollectors.login` dei ricevitori attivi e richiede una conferma esplicita protetta contro gli attacchi CSRF. **Non** rileva alias, inoltri e nomi di accesso dei ricevitori diversi da indirizzi email.
- **Cronologia e `_disablenotif=1`:** dopo un invio SMTP riuscito viene creato un solo `ITILFollowup` pubblico con `_disablenotif=1` per evitare che GLPI invii una seconda email di notifica.
- **Note interne:** usano nello stesso pannello il modulo nativo di GLPI per un `ITILFollowup` privato, senza passare per SMTP o per l’audit di Ticketmailer. **Restano valide le notifiche native dei commenti privati.**
- **Allegati:** i file caricati e inviati vengono salvati in `GLPI_PLUGIN_DOC_DIR/superpowers/` e collegati come documenti del ticket di GLPI senza notifiche di collegamento. Gli URL di download impongono il controllo `Ticket::canViewItem()`.
- **Esiti incompleti:** l’invio (`status=sent`) e la registrazione nella cronologia (`timeline_status=recorded`) sono tracciati separatamente. Se SMTP ha successo ma la creazione del commento o il collegamento dei documenti non riesce, l’esito è **incompleto** e l’invio SMTP non viene ripetuto.

---

## Privacy, conservazione e disinstallazione

> **Visibilità intenzionale dei CCN:** gli indirizzi CCN completi vengono salvati e sono visibili a **tutti gli utenti con accesso in lettura al ticket** sia nel commento della cronologia sia nei dettagli protetti di audit. I CCN sono esclusi solo dalle intestazioni visibili `To`/`CC` dell’email in uscita. Prima dell’attivazione generale, valuta questo aspetto con i responsabili dei dati.

- **Dati conservati:** il database di GLPI contiene elenchi dei destinatari, oggetto, corpo del messaggio ripulito in HTML e testo semplice, metadati degli allegati, esiti di audit (`glpi_plugin_superpowers_logs`), configurazione dei moduli e preferenze degli utenti. I file in uscita sono conservati in `GLPI_PLUGIN_DOC_DIR/superpowers/` e nei documenti GLPI. Includi nei backup sia il database sia i file. Non è prevista una cancellazione automatica allo scadere di un periodo di conservazione.
- **Disattivazione e disinstallazione:** la disattivazione conserva tutte le tabelle. La disinstallazione **elimina tutte le tabelle del plugin, compreso il registro di audit**. Prima di disinstallare esporta la cronologia di audit necessaria. Consulta [Installazione e aggiornamenti](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-IT).
