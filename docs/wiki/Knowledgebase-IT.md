# Base di conoscenza

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Guida per gli amministratori](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-IT)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-ES) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-PT-BR)

Il modulo **Base di conoscenza** facilita la lettura degli articoli e delle FAQ senza modificare il testo salvato, la procedura di modifica o i permessi.

## Per i lettori

La pagina iniziale aggiunge la ricerca e i collegamenti rapidi sopra l’articolo Home esistente. **I miei preferiti** usa i preferiti di GLPI. **Aperti di recente** elenca fino a sei articoli visitati in questa scheda, purché siano caricati nell’albero corrente. Gli elenchi vuoti non vengono mostrati. Usa **Albero degli articoli** per mostrare o nascondere la navigazione di GLPI.

**Albero degli articoli** si trova all’estrema sinistra della barra degli strumenti. Accanto, **Tutti gli articoli** torna alla panoramica senza filtri attivi sugli articoli. Il menu a tre punti **Opzioni degli articoli** include **Gestione degli articoli**, che apre l’elenco GLPI con i criteri di ricerca avanzata. **Azioni** elenca i comandi disponibili in ordine alfabetico. **Visibilità** mostra l’entità e l’impostazione per le sottoentità. Usa **Mostra articolo iniziale** per espandere un articolo iniziale vuoto senza allegati né sottoarticoli. Il contenuto esistente resta visibile.

La stella accanto al **titolo dell’articolo** aggiunge o rimuove l’articolo dai preferiti. Se hai i permessi necessari, accanto alla stella compaiono **Condividi** e **Modifica**. Il menu a tre punti accanto al titolo raggruppa gli altri comandi in **Attività**, **Accesso e pubblicazione** e **Gestione**, in ordine alfabetico all’interno di ogni gruppo.

I filtri della barra degli strumenti restringono insieme l’albero, i collegamenti rapidi e la ricerca con anteprime. L’articolo aperto resta leggibile.

- **Tutti**, **Interni** o **FAQ**: gli articoli interni sono quelli non contrassegnati come FAQ. Il contrassegno da solo non determina l’accesso. Solo chi può leggere gli articoli interni può selezionare il tipo.
- **Entità**: apri **Tutte le entità** per cercare un’entità per nome o selezionarla nell’albero. Lo stesso menu permette di includere le sottoentità. Compare solo se sono attive più entità. Non cambia né l’entità attiva di GLPI né i permessi di condivisione.
- La stella **Solo preferiti** limita i risultati ai tuoi preferiti di GLPI. Una stella piena indica che il filtro è attivo.

Seleziona **Tutti** per rimuovere il filtro sul tipo di articolo. Rimuovi i filtri per entità e preferiti con la croce sotto la casella di ricerca. **Reimposta filtri** cancella tutti i filtri. I filtri valgono in questa scheda a parità di profilo ed entità attive.

Digita nella casella di ricerca sopra l’articolo. L’anteprima parte dopo una breve pausa o subito se selezioni **Cerca**. La ricerca usa i risultati di GLPI e mostra in anteprima un estratto del testo. Seleziona un risultato con i tasti freccia e premi Invio oppure scegli **Apri articolo**. **Torna ai risultati** ripete la ricerca precedente. Esc chiude la ricerca. Per tornare ai risultati, il browser memorizza nella scheda la ricerca e l’ID dell’articolo, non il testo dell’articolo. Se il salvataggio dei dati nel browser è bloccato, gli articoli recenti e il ritorno ai risultati potrebbero non essere disponibili.

Fai clic su un’immagine senza collegamento oppure scegli **Ingrandisci immagine** sotto il testo. Esc chiude l’immagine. Espandi se necessario le sezioni vuote dei documenti e degli elementi collegati.

- Se l’articolo inizia già con un titolo principale (`H1`), il titolo duplicato di GLPI sopra l’articolo viene nascosto automaticamente. Se manca un titolo iniziale, il titolo standard resta visibile.
- I dettagli dell’ultimo aggiornamento e i collegamenti agli autori si spostano sotto il testo dell’articolo per dare risalto al contenuto.
- La modifica, il contenuto degli articoli e i permessi di accesso restano del tutto invariati.

## Per gli amministratori

Nella vista articoli **Superpowers**, queste impostazioni si applicano a tutti i profili selezionati sia nella base di conoscenza sia nelle FAQ. Inizialmente tutte e otto le opzioni sono attive. Il passaggio a **GLPI standard** conserva la selezione per un uso successivo.

- **Pagina iniziale:** scegli separatamente se mostrare i preferiti, gli articoli aperti di recente e quelli da esplorare. Disattivando gli articoli recenti, Superpowers smette di salvare gli ID degli articoli per la cronologia di lettura in questa vista.
- **Ricerca e navigazione:** attiva separatamente la ricerca con anteprime e il pulsante dell’albero degli articoli. La ricerca con anteprime sostituisce la casella di ricerca nella barra laterale ed è necessaria per i filtri degli articoli nella barra degli strumenti. Disattivando le anteprime, rimuovi questi filtri e ripristini la ricerca di GLPI nella barra laterale. Disattivando il salvataggio dei termini di ricerca nella scheda, rimuovi **Torna ai risultati** ma mantieni le anteprime.
- **Lettura degli articoli:** scegli se comprimere le sezioni vuote dei documenti e degli elementi collegati e se ingrandire con un clic le immagini senza collegamento.

Dopo le modifiche, ricarica gli articoli aperti.

1. Apri **Configurazione → Plugin → GLPI Superpowers** con il permesso di aggiornare la configurazione.
2. Apri il riquadro **Base di conoscenza**, scegli la vista articoli **Superpowers** e seleziona i profili che devono usarla.
3. Attiva l’interruttore del modulo **Base di conoscenza** e ricarica le pagine aperte degli articoli o delle FAQ.

Tornando a **GLPI standard** o disattivando il modulo, ripristini subito la disposizione originale senza perdere la selezione dei profili né gli articoli.
