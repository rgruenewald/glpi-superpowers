# Notifiche agli operatori

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Area di lavoro dei ticket](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-IT) · [Guida per gli amministratori](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-IT)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-ES) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-PT-BR)

Con **Notifiche agli operatori**, ogni operatore dell’assistenza può scegliere quando ricevere un breve avviso via email sulle attività dei ticket, ad esempio per un nuovo ticket, una risposta del cliente o una nuova assegnazione.

---

## Per gli operatori: attivare gli avvisi via email

Tutte le notifiche sono **disattivate per impostazione predefinita**. Riceverai solo gli avvisi che attivi esplicitamente.

1. Fai clic sul tuo avatar in alto a destra e apri **Preferenze** (impostazioni personali).
2. Apri la scheda **Notifiche dei ticket**.
3. Per ogni entità (reparto), attiva gli avvisi desiderati:
   - **Nuovi ticket**: viene creato un ticket.
   - **Risposte a ticket non assegnati**: un cliente risponde a un ticket non ancora assegnato a una singola persona.
   - **Risposte a ticket assegnati**: un cliente risponde a un ticket assegnato a te.
   - **Assegnazioni di ticket**: un ticket viene assegnato a te.

Le modifiche hanno effetto immediato. Le sottoentità ereditano automaticamente le impostazioni dell’entità superiore, a meno che tu non le sostituisca.

Se modifichi opzioni diverse in più finestre, entrambe le modifiche vengono mantenute. In caso di conflitto, nessuna modifica del tentativo corrente viene salvata. Ricarica la pagina e controlla le impostazioni prima di riprovare.

**Modificare più entità:** il numero accanto a ogni entità indica quanti dei quattro avvisi sono attivi. Apri **Modifica le notifiche per più entità**, seleziona le entità e scegli una preimpostazione. Solo **Applica preimpostazione** sostituisce le impostazioni di tutti e quattro gli interruttori. Scegli tra assegnazioni e risposte ai tuoi ticket oppure nuovi ticket e risposte a ticket non assegnati. **Usa impostazioni ereditate** rimuove la tua personalizzazione. Se l’entità superiore non ha impostazioni, gli avvisi restano disattivati. L’opzione **TUTTE** disattiva gli avvisi per tutte le entità elencate anche senza selezione. Le regole native di GLPI non cambiano.

![Scheda personale Notifiche dei ticket nelle preferenze di GLPI con interruttori per entità per i quattro tipi di notifica](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/agent-notifications-prefs-en.png)

**Cosa riceverai:**
- Il messaggio predefinito contiene un breve avviso e un collegamento al ticket. Il testo dipende dal modello. Il modulo non fornisce **né testo del ticket né allegati**.
- Il modulo esclude le tue azioni, le note private e le risposte di chi ha il diritto di aggiornare i ticket o un profilo operatore abilitato nell’entità del ticket.
- Per ricevere avvisi di assegnazione personale e risposte dei clienti ai tuoi ticket, le notifiche devono essere attive anche sulla tua assegnazione nel ticket. Un’assegnazione con notifiche disattivate conta comunque come assegnazione. Per le risposte dei clienti, i ticket assegnati solo a un gruppo risultano **non assegnati**.

---

## Per gli amministratori

Notifiche agli operatori usa la **coda di notifica nativa di GLPI** e non invia mai le email composte con Ticketmailer.

### 1. Attivare il modulo e selezionare i profili
1. Verifica la configurazione email di GLPI e il processo cron o l’azione automatica per le notifiche in coda.
2. Apri **Configurazione → Plugin → GLPI Superpowers** con il permesso di aggiornare la configurazione.
3. Apri il riquadro **Notifiche agli operatori** e seleziona solo i profili dell’interfaccia centrale autorizzati a vedere i ticket in arrivo.
4. Attendi **Salvato**, attiva l’interruttore del modulo **Notifiche agli operatori**, ricarica le pagine aperte e, se necessario, riavvia i processi di lavoro di lunga durata.

Selezionando un profilo rendi disponibile la scheda **Notifiche dei ticket** nelle preferenze degli utenti interessati senza iscriverli automaticamente. Se disabiliti temporaneamente un profilo o disattivi il modulo, le preferenze esistenti vengono conservate.

> **Possibili conflitti:** Notifiche agli operatori funziona indipendentemente dalle regole di notifica native di GLPI e non le modifica mai. Se le regole native inviano email per gli stessi eventi, gli operatori iscritti potrebbero ricevere avvisi duplicati. Controlla le regole esistenti prima dell’attivazione generale.

### 2. Personalizzare i modelli email
GLPI Superpowers crea quattro modelli GLPI di notifica dei ticket (uno per evento). Per ogni evento, scegli un modello e fai clic su **Modifica modello** per personalizzare in GLPI le traduzioni dell’oggetto, del testo semplice e dell’HTML.

- **Segnaposto supportati:** `##ticket.id##` e `##ticket.url##` (oppure nessuno). Per scelta, il testo del ticket, le note e gli allegati non vengono mai passati a questi modelli.
- **Lingua:** gli avvisi seguono la lingua impostata in GLPI da ciascun destinatario. I modelli forniti includono inglese (EN), tedesco (DE), francese (FR), spagnolo (ES), italiano (IT) e portoghese brasiliano (PT-BR). Una traduzione regionale personalizzata ha la precedenza, ad esempio il francese canadese prima del francese di Francia. Se non ci sono corrispondenze, si usa la lingua predefinita del modello (inglese nei modelli forniti). Senza un modello utilizzabile, i destinatari ricevono un breve avviso con un collegamento al ticket.
- **Modelli condivisi:** modificando un modello condiviso con le regole native di GLPI, la modifica vale per entrambi gli usi. Se vuoi personalizzare un solo evento, duplica prima il modello.
- **Aggiornamenti e disinstallazione:** gli aggiornamenti conservano le modifiche ai modelli. La disattivazione mantiene impostazioni e preferenze. La disinstallazione rimuove le impostazioni del plugin e le preferenze degli utenti, ma non i modelli GLPI né i messaggi già in coda.
