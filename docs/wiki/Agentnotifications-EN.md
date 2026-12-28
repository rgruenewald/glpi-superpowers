# Agent Notifications

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Ticket Workspace](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-EN) · [Administrator guide](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-EN)

[Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-PT-BR)

**Agent Notifications** lets support agents choose for themselves when they want a short email alert about ticket activity — such as a new ticket, a customer reply, or a new assignment.

---

## For agents: Turn on your email alerts

All notifications are **off by default**, so you only receive the alerts you explicitly turn on.

1. Click your user avatar in the top-right corner and open **Preferences** (Personal settings).
2. Open the **Ticket notifications** tab.
3. For each entity (department), turn on the alerts you want:
   - **New tickets** — a new ticket is created.
   - **Replies to unassigned tickets** — a customer replies to a ticket that has no individual assignee yet.
   - **Replies to assigned tickets** — a customer replies to a ticket assigned to you.
   - **Ticket assignments** — you are newly assigned to a ticket.

Changes take effect immediately. Child entities automatically inherit the settings from their parent entity unless you override them.

If you change different switches in separate windows, both changes are kept. If changes conflict, nothing from that save is applied. Reload the page and check the settings before trying again.

**Change several entities:** The number next to each entity shows how many of the four alerts are active. Open **Change notifications for several entities**, select entities and choose a preset. Only **Apply preset** replaces all four switches. Choose your assignments and replies, or new tickets and replies to unassigned tickets. **Use inherited settings** removes your override. Without a parent setting, alerts then stay off. The **ALL** option turns alerts off for every listed entity, even without a selection. Native GLPI rules are unaffected.

![Personal Ticket notifications tab in GLPI Preferences showing per-entity switches for all four notification types](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/agent-notifications-prefs-en.png)

**What you will receive:**
- The default message contains a short alert and a ticket link. The wording depends on the template. The module supplies **no ticket text or attachments**.
- The module excludes your own actions, private notes and replies from people with ticket update rights or an eligible agent profile in the ticket’s entity.
- To receive personal assignment alerts and customer replies to your tickets, notifications must also be enabled on your assignment in the ticket. A muted assignment still counts as an assignment. Tickets assigned only to a group count as **unassigned** for customer replies.

---

## For administrators

Agent Notifications uses **GLPI’s native notification queue** and never delivers composed Ticketmailer emails.

### 1. Enable the module and select profiles
1. Verify GLPI’s email configuration and queued-notification cron/automatic action.
2. Open **Setup → Plugins → GLPI Superpowers** with configuration update permission.
3. Open the **Agent notifications** tile and select only central profiles that are authorized to see incoming tickets.
4. Wait for **Saved**, turn on the **Agent notifications** module switch, reload open pages, and restart long-lived workers if applicable.

Selecting a profile makes the **Ticket notifications** tab available in those users’ preferences without subscribing them automatically. Existing user preferences are preserved if you temporarily disable a profile or deactivate the module.

> **Conflict notice:** Agent Notifications runs independently of native GLPI notification rules and never modifies them. If native GLPI rules send emails for the same events, opted-in agents may receive duplicate alerts. Review existing rules before rollout.

### 2. Customize email templates
GLPI Superpowers creates four GLPI ticket notification templates (one per event). Under each event, choose a template and click **Edit template** to customize its subject, plain text, and HTML translations in GLPI.

- **Supported placeholders:** `##ticket.id##` and `##ticket.url##` (or none). Ticket body text, notes, and attachments are intentionally never passed to these templates.
- **Language:** Alerts follow each recipient’s GLPI language. The supplied templates include English, French, German, Italian, Brazilian Portuguese and Spanish. A custom regional translation takes precedence, for example Canadian French before French (France). If no translation matches, the template default applies (English as supplied). Without a usable template, recipients get a short notice with a ticket link.
- **Shared templates:** Editing a template shared with native GLPI rules affects both. Clone the template first if you only want to customize one event.
- **Upgrades & uninstall:** Updates preserve template edits. Deactivating retains settings and preferences; uninstalling removes plugin settings and user preferences (GLPI templates and already-queued messages remain intact).
