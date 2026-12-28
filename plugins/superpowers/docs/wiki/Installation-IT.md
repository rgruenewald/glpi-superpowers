# Installazione e aggiornamenti

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Guida per gli amministratori](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-IT) · [Risoluzione dei problemi](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-IT)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-ES) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-PT-BR)

Questa guida è destinata agli amministratori GLPI che installano, aggiornano o rimuovono **GLPI Superpowers 3.x**.

## Requisiti

- **GLPI 12.0.x** e **PHP ≥ 8.3** tra le versioni supportate da GLPI.
- Un backup aggiornato del database GLPI, della configurazione, dei file dei plugin e dei documenti.
- Non eseguire plugin con funzioni sovrapposte insieme a GLPI Superpowers.

> Superpowers non importa i dati dei precedenti plugin autonomi. Prima di installarlo, esegui il backup del database, della configurazione, dei file dei plugin e dei documenti. **Disattiva i vecchi plugin senza disinstallarli.** La disinstallazione può eliminare dati. Non rinominare le loro directory.

---

## Opzione A: installazione dal Marketplace GLPI (se disponibile)

Verifica se il Marketplace offre **GLPI Superpowers** per la tua versione di GLPI. Se non è in elenco, usa il pacchetto indicato nell’opzione B.

1. Accedi a GLPI come amministratore e apri **Configurazione → Plugin → Marketplace**.
2. Cerca **GLPI Superpowers**.
3. Fai clic su **Scarica / Installa**, poi su **Attiva**.
4. Apri **Configurazione → Plugin → GLPI Superpowers**. All’inizio tutti e sette i moduli sono **disattivati**. Abilita solo i moduli e i profili necessari e ricarica le pagine aperte.

---

## Opzione B: installazione manuale da un pacchetto pubblicato su GitHub

Usa un [pacchetto di rilascio](https://github.com/rgruenewald/glpi-superpowers/releases) con numero di versione, mai un semplice archivio del repository.

1. Scarica `superpowers-<version>.tar.gz` e confronta la somma di controllo SHA-256 con quella in `SHA256SUMS`.
2. Estrai l’archivio nella cartella `plugins/` (o `marketplace/`) di GLPI in modo che GLPI trovi direttamente `superpowers/setup.php`. Non annidare una seconda cartella `superpowers/` e non aggiungere la versione al nome.
3. Imposta proprietario e permessi come di consueto per il server web (lettura consentita al server web, scrittura mai consentita a tutti). Non servono Node.js, npm o Composer: il pacchetto contiene i file necessari all’esecuzione e le traduzioni compilate.

Struttura prevista delle cartelle:

```text
<glpi>/plugins/superpowers/
├── setup.php
├── hook.php
├── src/
├── inc/
├── front/
├── ajax/
├── templates/
├── public/
├── locales/
└── sql/
```

4. Installa e attiva il plugin da **Configurazione → Plugin** oppure usa la riga di comando di GLPI con l’utente del server web (sostituisci `ADMIN` con il nome utente di un amministratore):

   ```bash
   php bin/console plugin:install superpowers --username=ADMIN
   php bin/console plugin:activate superpowers
   ```

5. Apri **Configurazione → Plugin → GLPI Superpowers** (`front/config.php`) e abilita i moduli necessari seguendo la [guida per gli amministratori](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-IT).

---

## Verifica dopo l’installazione (consigliata prima della messa in produzione)

Verifica ogni modulo attivo con un ticket fittizio e una casella di posta di prova sotto il tuo controllo:

- **Navigazione e aspetto / Area di lavoro dei ticket:** verifica che i profili selezionati vedano l’intestazione, i gruppi della barra laterale, l’elenco di lavoro e la vista di dettaglio previsti, nel rispetto dei permessi nativi di GLPI su entità e ticket.
- **Base di conoscenza:** apri un articolo di prova con un profilo abilitato. Se le anteprime di ricerca sono attive, verifica che i filtri degli articoli restringano l’albero e i risultati senza cambiare l’entità attiva di GLPI.
- **Ticketmailer:** configura e verifica prima le impostazioni SMTP native di GLPI. Controlla che un profilo autorizzato dell’interfaccia centrale possa inviare un’email di prova, che **A** contenga per impostazione predefinita i richiedenti e **CC** gli osservatori, che il messaggio arrivi una sola volta nella casella di prova e che il commento pubblico nella cronologia **non** generi una seconda email di notifica nativa.
- **Solo ticket** (se attivo): pubblica una risposta di prova. Verifica che appaia nella cronologia senza creare una voce nel registro degli invii.
- **Note interne:** verifica che passando da **Email** a **Nota interna** e viceversa i due testi restino separati nel pannello. Alle note interne si applicano ancora le notifiche native dei commenti privati.
- **Notifiche agli operatori:** controlla il processo cron o l’azione automatica della coda di notifica di GLPI. Prima di estendere l’attivazione, fai una prova con un solo profilo che abbia attivato le notifiche e una sola entità.

---

## Aggiornare GLPI Superpowers

1. Consulta le [note di versione](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-IT) e il [registro delle modifiche](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/CHANGELOG.md).
2. Esegui un backup del database e dei file del plugin.
3. Se il **Marketplace GLPI** offre un aggiornamento, puoi installarlo da lì. Altrimenti disattiva il plugin, sostituisci `plugins/superpowers/` con il contenuto del nuovo pacchetto, esegui **Aggiorna** se richiesto e riattiva il plugin.
4. Se mancano traduzioni, svuota la cache di GLPI. Ricarica le sessioni aperte ed esegui una rapida verifica del funzionamento.

> **Non fare mai clic su Disinstalla durante un aggiornamento.** La disinstallazione elimina tutte le tabelle del plugin.

---

## Disattivazione e disinstallazione

- **Disattiva:** interrompe l’integrazione nell’interfaccia e gli hook, ma conserva tutta la configurazione, le preferenze degli utenti e le tabelle di audit di Ticketmailer.
- **Disinstalla:** **elimina definitivamente tutte le tabelle del plugin**, incluse le impostazioni dei moduli, le preferenze di notifica degli utenti e il registro di audit di Ticketmailer (`glpi_plugin_superpowers_logs`). Prima di disinstallare, esporta i dati di audit necessari o creane una copia di sicurezza. I commenti dei ticket e i documenti nativi di GLPI restano intatti.

---

## Ambiente di sviluppo locale

Chi contribuisce al progetto può avviare un ambiente isolato con Docker, MariaDB e Mailpit dalla radice del repository (`scripts/dev worktree start`). Consulta le [indicazioni per contribuire](https://github.com/rgruenewald/glpi-superpowers/blob/main/CONTRIBUTING.md) e la [guida all’installazione del repository](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/docs/INSTALLATION.md). Gli ambienti di sviluppo non sono destinati alla produzione.
