# Risoluzione dei problemi

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Guida per gli amministratori](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-IT)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Fehlerbehebung-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-ES) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-PT-BR)

## Prima di tutto: accertare l’esito dell’invio

Controlla entrambe le colonne nel **Registro degli invii email**. Un errore del browser o un commento mancante non dimostrano che l’invio SMTP sia fallito. Né **Nota interna** né **Solo ticket** creano voci nel registro degli invii. Dopo un’interruzione, prima di salvare di nuovo controlla la cronologia e, per **Risolto**, la soluzione.

| Invio (SMTP) | Cronologia | Passo successivo |
| --- | --- | --- |
| Non confermato | In sospeso | Verifica con un amministratore prima di riprovare. |
| Non riuscito | Non registrato | Esamina l’errore di invio e correggine la causa. |
| Inviato | Registrato | Il server di posta ha accettato l’email. Se è comparso un avviso sullo stato, verifica separatamente lo stato del ticket. |
| Inviato | In sospeso o non riuscita | **Non inviare di nuovo.** Controlla la cronologia e i documenti del ticket. |

Il successo di SMTP indica che il sistema di trasporto ha accettato il messaggio. Non garantisce la consegna nella posta in arrivo e non è una conferma di lettura. Dopo un arresto anomalo, una richiesta interrotta o un esito ambiguo del trasporto, verifica l’esito nel sistema di posta prima di riprovare manualmente. Ticketmailer non ripete automaticamente gli invii in caso di errori parziali.

Con **Nuova email**, il ticket potrebbe già esistere anche se l’invio non è mai iniziato. Controlla prima l’ID del ticket o cerca per oggetto e ora di creazione. Non creare un altro ticket finché l’esito è incerto. L’assenza di una voce nel registro non basta a chiarire l’esito.

## Azione di risposta assente o accesso negato

1. Verifica che GLPI Superpowers e il modulo Ticketmailer siano attivi e compatibili con GLPI 12.0.x, PHP ≥ 8.3 e i requisiti dell’ambiente GLPI.
2. Controlla l’interfaccia centrale, il permesso UPDATE sui ticket nel profilo attivo, l’accesso all’entità, i permessi di lettura e aggiornamento di questo ticket e quello di aggiungere un commento.
3. Controlla la regola di risposta per entità e profilo e la visibilità globale dei pulsanti. Il comando nativo Rispondi, se in primo piano o reindirizzato, può sostituire l’accesso separato.
4. Ricarica la pagina dopo le modifiche ai permessi o alla configurazione. Cambiare la visibilità non aggira i permessi.

Per inviare una soluzione via email scegli **Stato successivo → Risolto** nel pannello. Non esiste un pulsante Soluzione separato di Ticketmailer. Se **Risolto** non è disponibile, controlla i permessi di transizione, i campi obbligatori e se il ticket è già risolto o chiuso. Non modificare i permessi del profilo solo per aggirare una restrizione corretta del ciclo di vita.

## Crea ticket apre un’email o blocca la creazione

Controlla **Creazione dei ticket** per l’entità e il profilo attivi, non la regola di risposta. In modalità **Solo Ticketmailer**, parti da **Crea ticket**, non da un elemento collegato o da Kanban. Controlla il mittente, l’indirizzo in A e i campi obbligatori in **Dettagli del ticket**. Se il modello non può essere applicato, chiedi a un amministratore di verificare la categoria e il modello. Dopo un errore SMTP, cerca il ticket esistente prima di riprovare.

## Modulo rifiutato prima dell’invio

- **Destinatario non valido:** usa indirizzi validi e i separatori documentati. Una voce non valida fa rifiutare l’intera richiesta e non viene scartata in silenzio. Limita A, CC e CCN a 50 voci complessive.
- **Nessun destinatario:** le risposte ai ticket accettano A, CC o CCN. Le nuove conversazioni richiedono un destinatario in A.
- **Oggetto o corpo obbligatorio:** inserisci un oggetto significativo e un messaggio non vuoto. Anche i campi nascosti richiedono valori validi.
- **Origine del commento non disponibile:** seleziona un’origine attiva che consenta i commenti oppure cancella la selezione facoltativa.
- **Stato del ticket cambiato:** ricarica il modulo, controlla lo stato attuale e seleziona di nuovo la transizione desiderata. Un modulo non aggiornato non viene inviato.
- **Avviso sulla casella di posta:** verifica il nome di accesso del ricevitore attivo corrispondente. Conferma l’eccezione solo se intendi davvero inviare a quell’indirizzo.
- **Allegato troppo grande o inaccessibile:** riduci la dimensione totale, controlla i limiti di caricamento di GLPI e PHP e verifica l’accesso al documento selezionato. I documenti rimossi o illeggibili non possono essere riutilizzati.

## L’invio SMTP non riesce o il messaggio non arriva

Controlla host SMTP, porta, TLS e autenticazione di GLPI e la configurazione del mittente dell’entità. Ticketmailer non ha credenziali separate. Usa l’errore di audit e i registri di GLPI e del server di posta per distinguere i problemi di connessione, autenticazione, regole sul mittente e filtri successivi all’invio.

Non pubblicare in una segnalazione credenziali, token, messaggi completi dei clienti o elenchi di destinatari non oscurati. Un invio SMTP riuscito seguito da un filtro antispam o da un successivo avviso di mancata consegna non equivale a un errore di invio SMTP.

## Messaggio inviato ma ticket incompleto

Seleziona l’oggetto nel registro degli invii e controlla i **Dettagli tecnici**:

- **Creazione del commento:** il messaggio è stato inviato anche se manca la voce nella cronologia.
- **Collegamento dei documenti:** il commento potrebbe già esistere. Dalla versione 2.6.2 il collegamento nel registro di audit viene mantenuto anche se il collegamento dei documenti non riesce.
- **Cambio di stato:** anche se la transizione richiesta non è riuscita, il messaggio potrebbe essere stato inviato o la nota potrebbe essere stata creata. Controlla lo stato attuale del ticket e i permessi sul ciclo di vita.

Ripristina o documenta ciò che manca in GLPI seguendo le normali procedure autorizzate. **Non premere di nuovo Invia solo per creare un commento, collegare un documento o cambiare lo stato.** Per una nuova conversazione, verifica anche se il nuovo ticket esiste già prima di avviarne un’altra.

## Un allegato inviato non compare tra le opzioni di una risposta successiva

Dalla versione 2.6.2, dopo l’invio i nuovi file caricati vengono salvati come documenti selezionabili del ticket. Gli aggiornamenti non recuperano i file caricati in precedenza. Verifica l’accesso al documento, la leggibilità del file e il collegamento al commento nel registro degli invii.

## Contenuto, stato o notifiche inattesi

- Controlla i valori predefiniti dell’entità e le preferenze personali per il modello, la firma e lo stato In attesa.
- Se **In attesa** è preselezionato, scegli **Invariato** per mantenere lo stato corrente.
- Senza una transizione esplicita, dalla versione 2.6.1 le risposte e le note mantengono lo stato. Le versioni precedenti possono comportarsi diversamente.
- Un modello di soluzione inserisce testo nella posizione del cursore. Solo **Stato successivo → Risolto** richiede il cambio di stato.
- I commenti che registrano le email non generano notifiche native. Le note interne possono ancora generare le notifiche native dei commenti privati.
- La piena visibilità dei CCN nella cronologia e nell’audit è intenzionale. Consulta l’[informativa sulla privacy](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-IT#privacy-conservazione-e-disinstallazione).

## Segnalare un errore

Indica le versioni del plugin, di GLPI e di PHP, il profilo e l’entità attivi, i passaggi per riprodurre il problema con dati fittizi, i risultati attesi e ottenuti, l’ID e lo stato del record di audit e se l’invio SMTP è avvenuto. Usa [GitHub Issues](https://github.com/rgruenewald/glpi-superpowers/issues). Per problemi di sicurezza segui le [indicazioni sulla sicurezza](https://github.com/rgruenewald/glpi-superpowers/blob/main/SECURITY.md) invece di pubblicare dettagli sensibili.
