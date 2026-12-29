<div align="center">

<img src="plugins/superpowers/logo.png" width="96" height="96" alt="GLPI Superpowers logo">

# GLPI Superpowers

**Eight modular, opt-in upgrades that make daily ticket work in GLPI 12 faster, clearer, and calmer — in one plugin, with zero core patches.**

**GLPI 12.0.x (packaged target: 12.0.3)** · **PHP ≥ 8.3** · **7 Opt-In Modules** · **6 languages** · **GPL-3.0-or-later**

[Why Superpowers](#why-glpi-superpowers) · [Modules](#eight-independent-modules) · [Security & Limits](#before-you-install-security-privacy-and-limits) · [Quick Start](#quick-start) · [Documentation](#documentation) · [Development](#development) · [Releases](https://github.com/rgruenewald/glpi-superpowers/releases)

</div>

https://github.com/user-attachments/assets/6ac4fc8b-823d-446f-b460-5f7150508c83

<p align="center">
  <sub>1-minute interactive walkthrough captured on GLPI 12.0.3 with synthetic demo data and English voiceover. Direct file: <a href="plugins/superpowers/assets/readme/superpowers-tour.mp4">MP4 walkthrough</a>.</sub>
</p>

---

## Why GLPI Superpowers?

Support teams spend hours every day triaging queues, switching tickets, and emailing customers. **GLPI Superpowers** bundles eight focused upgrades into a single GLPI plugin — without modifying GLPI core or forcing an all-or-nothing rollout.

- **One plugin, zero lock-in** — Install once; **all eight modules start off**. Enable only what your team needs, scope UI features per GLPI profile, and disable modules after meeting their shutdown requirements without losing its settings.
- **Faster ticket triage** — Organize shared and personal saved searches into collapsible sidebar groups, narrow views with quick filters, and step through tickets via a slide-out worklist.
- **Direct email replies inside the ticket** — Compose with **To, CC, BCC**, rich text, templates, and attachments through GLPI’s existing SMTP transport. Every sent email is recorded in the ticket timeline and a durable audit log.
- **Native GLPI boundaries** — GLPI continues to own tickets, saved searches, entities, SMTP settings, and permissions. The interface follows your GLPI user language across 6 languages, with English as the fallback.

---

## A Closer Look

### Ticket Workspace — Organized queues and faster triage

Group shared saved searches in a resizable sidebar with live counts, filter the current view without leaving the list, and scan subjects, requesters, entities, and priorities at a glance.

<p align="center">
  <img src="plugins/superpowers/assets/readme/ticket-workspace-overview.png" width="960" alt="Ticket Workspace overview in GLPI showing grouped saved searches in the left sidebar, entity and quick-filter controls, and a clean ticket list">
</p>

### Ticketmailer + Ticket Details — Reply by email or internal note without losing context

Work directly in the ticket with a slide-out **Worklist**, clean **Details** sidebar, and a docked **Email** / **Internal note** composer supporting **To, CC, BCC** (expandable via `+ CC` / `+ BCC`), `[GLPI #id]` subject routing, templates, attachments, public ticket history, and post-send status transitions. Delivery and timeline recording are tracked separately in the **Email delivery log**.

<p align="center">
  <img src="plugins/superpowers/assets/readme/ticket-detail-composer.png" width="960" alt="Ticket Workspace detail view with docked Ticketmailer email composer showing To, expandable CC and BCC controls, subject routing marker, rich-text editor, attachments, templates, status transition, and details sidebar">
</p>

### Quick actions in the ticket list

Select tickets for a bulk change, or open the three-dot menu to act on just one ticket. Check the ticket numbers before confirming. The optional shortcuts use existing GLPI permissions.

<img src="plugins/superpowers/docs/wiki/images/v3/quick-actions-en.png" width="960" alt="Two tickets selected in the action bar, with the separate row menu open for ticket 7">

### Modular Control Hub — Enable only what your team needs

Every module is managed from a single page under **Setup → Plugins → GLPI Superpowers**. Fresh installs start with all modules switched off, and you can restrict interface features by profile. Ticket rules apply on the server across all entities.

<p align="center">
  <img src="plugins/superpowers/assets/readme/module-hub.png" width="960" alt="GLPI Superpowers configuration hub showing seven modules with Ticket Workspace active and Ticket rules off">
</p>

<p align="center">
  <sub>Example configuration, not the initial state. All eight modules start off.</sub>
</p>

---

## Eight Independent Modules

All eight modules are independently selectable and start **off** on a fresh install.

| Module | What it adds | Highlights |
| --- | --- | --- |
| **Navigation & Appearance** | Streamlined central navigation and start behavior | Compact top header, pinned shortcuts, custom logo target, branding/colors, and once-per-session agent landing page |
| **Ticket Workspace** | Modern ticket overview and detail workflow | Grouped searches, optional row and bulk actions, confirmed requester suggestions from forwarded messages, and entity transfers with favorites and a preview |
| **[Performance](plugins/superpowers/docs/wiki/Administrator-Guide-EN.md#performance)** | Reduce background dashboard requests | Defer automatic updates until visible, check OPcache and optionally measure page loads in the browser |
| **[Spam protection](plugins/superpowers/docs/wiki/Administrator-Guide-EN.md#spam-protection)** | Filter dedicated GLPI receivers before ticket creation | Confirm global sender blocks, quarantine messages without a reply and release individual messages through GLPI ticket and reply rules |
| **[Ticket rules](plugins/superpowers/docs/wiki/Administrator-Guide-EN.md#ticket-rules)** | Server-side rules independent of Ticket Workspace | Protect opening dates, handle observer replies and control closure or rejection by solution type |
| **Knowledge Base** | Enhanced article and FAQ reading | Start-page shortcuts (favorites & recently opened), preview search with type/entity/favorite filters, collapsible article tree, image zoom, duplicate H1 suppression, and metadata below content — without changing content or permissions |
| **Ticketmailer** | Ticket-context outbound email and native internal notes | Direct SMTP composer (`To`/`CC`/`BCC`, templates, attachments, proactive **New email**, optional public reply without email) with timeline and delivery log integration |
| **Agent Notifications** | Opt-in email alerts via GLPI’s native queue | Per-entity agent preferences for new tickets, external replies, and assignments with editable GLPI templates. Never delivers composed Ticketmailer emails |

Guides for every module (including **Navigation & Appearance** under **Administration**) are available in all six languages in [Documentation](#documentation).

---

## Before You Install: Security, Privacy, and Limits

Review these design boundaries before enabling **Ticketmailer** or **Agent Notifications**:

- **BCC is not private within GLPI.** Every user with ticket read access can see the full BCC list in both the timeline followup and the audit detail. BCC recipients are omitted only from the outbound email’s visible `To`/`CC` headers.
- **Spam protection is separate from Ticketmailer.** Superpowers IMAP receivers are filtered unless excluded. Native IMAP and POP are not intercepted. Use a fixed GLPI entity rule. Sender actions use From; your mail infrastructure must handle spoofing. Resolve pending imports before switching off the module. Return all receivers to IMAP before deactivating the plugin. Uninstall deletes quarantined originals and the audit log.
- **Exactly one SMTP attempt — no retries or inbox.** Ticketmailer has no IMAP/inbound processing, persistent draft storage, delivery queue, automatic retry, or separate SMTP settings. If SMTP succeeds but the timeline followup fails, the result is **incomplete** — **do not resend**, as the email has already been sent. Check the **Email delivery log** first.
- **Two separate mail paths.** Ticketmailer sends composed emails directly through GLPI’s configured SMTP transport and sets `_disablenotif=1` on the resulting public followup so GLPI does not send a duplicate notification. **Internal note** mounts GLPI’s native private `ITILFollowup` (keeping native private-followup notifications). **Agent Notifications** uses GLPI’s native notification queue and never delivers composed Ticketmailer emails.
- **Access control and attachments.** Viewing the send log, message details, or stored attachments requires `Ticket::canViewItem()`. Sending requires the central interface and active profile ticket `UPDATE` rights. Replies also require entity access, ticket `READ` + `UPDATE`, followup creation permission, and the applicable reply policy; **New email** requires `CREATE`, `READ`, and `UPDATE` in the selected sender entity. Private followups and their documents are never offered or sent.
- **Best-effort mailbox guard.** Recipients matching an active `glpi_mailcollectors.login` email address trigger a warning and require an explicit CSRF-protected override. Aliases, forwarding, and non-email collector logins are **not** detected.
- **Avoid duplicate actions.** Do not run plugins with overlapping functions alongside GLPI Superpowers.

---

## Quick Start

> Superpowers does not import data from standalone predecessors. Before installing, back up the database, configuration, plugin files and documents. **Deactivate the old plugins without uninstalling them.** Uninstalling can delete data. Do not rename their directories.

**Compatibility:** **GLPI 12.0.x** (`12.0.0–12.0.99`) and **PHP ≥ 8.3** within GLPI’s supported range. The packaged integration target is **GLPI 12.0.3**.

> **GLPI Marketplace status:** The listing for **GLPI Superpowers** has been submitted and is pending review (not yet verified as live; the standalone predecessor plugin is listed separately). Until **GLPI Superpowers** appears in the Marketplace, install from a versioned GitHub release package below.

### Option A: Manual installation from a release package (available now)

1. Download the versioned `superpowers-<version>.tar.gz` archive (and `SHA256SUMS`) from [Releases](https://github.com/rgruenewald/glpi-superpowers/releases) — do not use a raw repository source archive.
2. Verify the checksum and extract into GLPI’s `plugins/` (or `marketplace/`) directory so GLPI finds `plugins/superpowers/setup.php`.
3. Install and enable via **Setup → Plugins**, or from the GLPI root as the web server user (replace `ADMIN` with an administrator login):

   ```bash
   php bin/console plugin:install superpowers --username=ADMIN
   php bin/console plugin:activate superpowers
   ```

4. Open **Setup → Plugins → GLPI Superpowers** (`front/config.php`), enable the modules and profiles you want, and reload open GLPI pages.
5. For **Ticketmailer**, test GLPI’s core SMTP configuration first, open a synthetic ticket, send one test reply, and confirm both the test mailbox and the timeline followup.

### Option B: GLPI Marketplace (once the listing is live)

1. Open **Setup → Plugins → Marketplace** in GLPI 12 and search for **GLPI Superpowers** (not the standalone predecessor).
2. Install, enable, and configure modules under **Setup → Plugins → GLPI Superpowers**.

For Superpowers upgrades and checksum verification, see the installation guides in all six languages under [Documentation](#documentation).

---

## Documentation

All six first-class supported languages are listed once here. **Navigation & Appearance** is covered in **Administration**.

| Language | Installation | Administration | Ticket Workspace | Ticketmailer | Notifications | Knowledge Base | Troubleshooting | Version notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| English | [EN](plugins/superpowers/docs/wiki/Installation-EN.md) | [EN](plugins/superpowers/docs/wiki/Administrator-Guide-EN.md) | [EN](plugins/superpowers/docs/wiki/Ticketworkspace-EN.md) | [EN](plugins/superpowers/docs/wiki/User-Guide-EN.md) | [EN](plugins/superpowers/docs/wiki/Agentnotifications-EN.md) | [EN](plugins/superpowers/docs/wiki/Knowledgebase-EN.md) | [EN](plugins/superpowers/docs/wiki/Troubleshooting-EN.md) | [EN](plugins/superpowers/docs/wiki/Version-Notes-EN.md) |
| Deutsch | [DE](plugins/superpowers/docs/wiki/Installation-DE.md) | [DE](plugins/superpowers/docs/wiki/Administratorhandbuch-DE.md) | [DE](plugins/superpowers/docs/wiki/Ticketworkspace-DE.md) | [DE](plugins/superpowers/docs/wiki/Benutzerhandbuch-DE.md) | [DE](plugins/superpowers/docs/wiki/Agentnotifications-DE.md) | [DE](plugins/superpowers/docs/wiki/Knowledgebase-DE.md) | [DE](plugins/superpowers/docs/wiki/Fehlerbehebung-DE.md) | [DE](plugins/superpowers/docs/wiki/Versionshinweise-DE.md) |
| Français | [FR](plugins/superpowers/docs/wiki/Installation-FR.md) | [FR](plugins/superpowers/docs/wiki/Administrator-Guide-FR.md) | [FR](plugins/superpowers/docs/wiki/Ticketworkspace-FR.md) | [FR](plugins/superpowers/docs/wiki/User-Guide-FR.md) | [FR](plugins/superpowers/docs/wiki/Agentnotifications-FR.md) | [FR](plugins/superpowers/docs/wiki/Knowledgebase-FR.md) | [FR](plugins/superpowers/docs/wiki/Troubleshooting-FR.md) | [FR](plugins/superpowers/docs/wiki/Version-Notes-FR.md) |
| Español | [ES](plugins/superpowers/docs/wiki/Installation-ES.md) | [ES](plugins/superpowers/docs/wiki/Administrator-Guide-ES.md) | [ES](plugins/superpowers/docs/wiki/Ticketworkspace-ES.md) | [ES](plugins/superpowers/docs/wiki/User-Guide-ES.md) | [ES](plugins/superpowers/docs/wiki/Agentnotifications-ES.md) | [ES](plugins/superpowers/docs/wiki/Knowledgebase-ES.md) | [ES](plugins/superpowers/docs/wiki/Troubleshooting-ES.md) | [ES](plugins/superpowers/docs/wiki/Version-Notes-ES.md) |
| Italiano | [IT](plugins/superpowers/docs/wiki/Installation-IT.md) | [IT](plugins/superpowers/docs/wiki/Administrator-Guide-IT.md) | [IT](plugins/superpowers/docs/wiki/Ticketworkspace-IT.md) | [IT](plugins/superpowers/docs/wiki/User-Guide-IT.md) | [IT](plugins/superpowers/docs/wiki/Agentnotifications-IT.md) | [IT](plugins/superpowers/docs/wiki/Knowledgebase-IT.md) | [IT](plugins/superpowers/docs/wiki/Troubleshooting-IT.md) | [IT](plugins/superpowers/docs/wiki/Version-Notes-IT.md) |
| Português (Brasil) | [PT-BR](plugins/superpowers/docs/wiki/Installation-PT-BR.md) | [PT-BR](plugins/superpowers/docs/wiki/Administrator-Guide-PT-BR.md) | [PT-BR](plugins/superpowers/docs/wiki/Ticketworkspace-PT-BR.md) | [PT-BR](plugins/superpowers/docs/wiki/User-Guide-PT-BR.md) | [PT-BR](plugins/superpowers/docs/wiki/Agentnotifications-PT-BR.md) | [PT-BR](plugins/superpowers/docs/wiki/Knowledgebase-PT-BR.md) | [PT-BR](plugins/superpowers/docs/wiki/Troubleshooting-PT-BR.md) | [PT-BR](plugins/superpowers/docs/wiki/Version-Notes-PT-BR.md) |

---

## Development

From the repository root in a checked-out worktree, start an isolated GLPI / MariaDB / Mailpit stack with synthetic data:

```bash
./scripts/bootstrap-worktree
```

See [local development and end-to-end verification](docs/verification/docker-e2e.md) and the package reference in [plugins/superpowers/README.md](plugins/superpowers/README.md).

## Contributing and Security

Bug reports and contributions are welcome. When [opening an issue](https://github.com/rgruenewald/glpi-superpowers/issues), include your GLPI/PHP versions, reproduction steps, and redacted errors. Never include SMTP credentials, real recipient lists, or private ticket content.

- [CONTRIBUTING.md](CONTRIBUTING.md) — development workflow and contribution guidelines
- [SECURITY.md](SECURITY.md) — vulnerability reporting

---

## License

Copyright © Ronny Gruenewald. Licensed under the [GNU General Public License v3.0 or later](LICENSE).
