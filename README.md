<div align="center">

<img src="plugins/superpowers/logo.png" width="96" height="96" alt="GLPI Superpowers logo">

# GLPI Superpowers

**Five modular, opt-in upgrades that make daily ticket work in GLPI 12 faster, clearer, and calmer — in one plugin, with zero core patches.**

**GLPI 12.0.x** · **PHP ≥ 8.3** · **5 Opt-In Modules** · **6 languages** · **GPL-3.0-or-later**

[Why Superpowers](#why-glpi-superpowers) · [Modules](#five-independent-modules) · [Quick Start](#quick-start) · [Documentation](#documentation) · [Releases](https://github.com/rgruenewald/glpi-superpowers/releases)

</div>

https://github.com/user-attachments/assets/6ac4fc8b-823d-446f-b460-5f7150508c83

<p align="center">
  <sub>1-minute interactive walkthrough captured on GLPI 12.0.3 with synthetic demo data and English voiceover.</sub>
</p>

---

## Why GLPI Superpowers?

Support teams spend hours every day triaging queues, switching tickets, and emailing customers. **GLPI Superpowers** bundles five focused, production-safe improvements into a single GLPI plugin — without modifying GLPI core or forcing an all-or-nothing rollout.

- **One plugin, zero lock-in** — Install once; **all five modules start off**. Enable only what your team needs, scope features per GLPI profile, and disable any module at any time without losing its settings.
- **Faster ticket triage** — Organize shared and personal saved searches into collapsible sidebar groups, narrow views with quick filters, and step through tickets via a slide-out worklist.
- **Real email replies right inside the ticket** — Compose with **To, CC, BCC**, rich text, templates, and attachments through GLPI’s existing SMTP transport. Every sent email is recorded in the ticket timeline and a durable audit log.
- **Native GLPI boundaries** — GLPI continues to own tickets, saved searches, entities, SMTP settings, and permissions. The interface follows your GLPI language, with English as the fallback.

---

## A Closer Look

### Ticket Workspace — Organized queues and faster triage

Group shared saved searches in a resizable sidebar with live counts, filter the current view without leaving the list, and scan subjects, requesters, entities, and priorities at a glance.

<p align="center">
  <img src="plugins/superpowers/assets/readme/ticket-workspace-overview.png" width="960" alt="Ticket Workspace overview in GLPI showing grouped saved searches in the left sidebar, entity and quick-filter controls, and a clean ticket list">
</p>

### Ticketmailer + Ticket Details — Reply by email or internal note without losing context

Work directly in the ticket with a slide-out **Worklist**, clean **Details** sidebar, and a docked **Email** / **Internal note** composer supporting **To, CC, BCC**, `[GLPI #id]` subject routing, templates, attachments, public ticket history, and post-send status transitions.

<p align="center">
  <img src="plugins/superpowers/assets/readme/ticket-detail-composer.png" width="960" alt="Ticket Workspace detail view with docked Ticketmailer email composer showing To, CC, BCC, subject routing marker, rich-text editor, attachments, templates, status transition, and details sidebar">
</p>

### Modular Control Hub — Enable only what your team needs

Every module is managed from a single page under **Setup → Plugins → GLPI Superpowers**. Fresh installs start with all modules switched off, and each feature can be rolled out profile by profile.

<p align="center">
  <img src="plugins/superpowers/assets/readme/module-hub.png" width="960" alt="GLPI Superpowers configuration hub showing toggles and active status for Navigation and Appearance, Ticket Workspace, Ticketmailer, Agent Notifications, and Knowledge Base">
</p>

---

## Five Independent Modules

All five modules are independently selectable and start **off** on a fresh install.

| Module | What it adds | Highlights | English | Deutsch |
| --- | --- | --- | --- | --- |
| **Navigation & Appearance** | Streamlined central navigation and start behavior | Compact top header, pinned shortcuts, custom logo target, branding/colors, and once-per-session agent landing page | [Guide](plugins/superpowers/docs/wiki/Administrator-Guide-EN.md#configure-modules) | [Anleitung](plugins/superpowers/docs/wiki/Administratorhandbuch-DE.md#module-einrichten) |
| **Ticket Workspace** | Modern ticket overview and detail workflow | Grouped saved searches, quick filters, hover previews, slide-out worklist, inline tasks/documents, and controlled entity transfer | [Guide](plugins/superpowers/docs/wiki/Ticketworkspace-EN.md) | [Anleitung](plugins/superpowers/docs/wiki/Ticketworkspace-DE.md) |
| **Knowledge Base** | Distraction-free article and FAQ reading | Removes duplicate native titles when content starts with H1 and moves metadata below the article | [Guide](plugins/superpowers/docs/wiki/Knowledgebase-EN.md) | [Anleitung](plugins/superpowers/docs/wiki/Knowledgebase-DE.md) |
| **Ticketmailer** | Ticket-context outbound email and native internal notes | Direct SMTP composer (`To`/`CC`/`BCC`, templates, attachments, proactive **New email**) with timeline and delivery log integration | [Guide](plugins/superpowers/docs/wiki/User-Guide-EN.md) | [Anleitung](plugins/superpowers/docs/wiki/Benutzerhandbuch-DE.md) |
| **Agent Notifications** | Opt-in email alerts via GLPI’s native queue | Per-entity agent preferences for new tickets, external replies, and assignments with editable GLPI templates | [Guide](plugins/superpowers/docs/wiki/Agentnotifications-EN.md) | [Anleitung](plugins/superpowers/docs/wiki/Agentnotifications-DE.md) |

---

## Quick Start

**GLPI Superpowers** is available directly in the **official GLPI Marketplace**.

1. Open **Marketplace** in your GLPI 12 administration and search for **GLPI Superpowers**.
2. Install and enable the plugin.
3. Open **Setup → Plugins → GLPI Superpowers**, enable the modules and profiles you want, and reload GLPI.

For manual installation, upgrades, or offline migration from a standalone predecessor plugin, see [Installation (EN)](plugins/superpowers/docs/wiki/Installation-EN.md), [Installation (DE)](plugins/superpowers/docs/wiki/Installation-DE.md), and [Releases](https://github.com/rgruenewald/glpi-superpowers/releases).

---

## Documentation

| Language | Installation | Administration | Ticket Workspace | Ticketmailer | Notifications | Knowledge Base | Troubleshooting | Version notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| English | [EN](plugins/superpowers/docs/wiki/Installation-EN.md) | [EN](plugins/superpowers/docs/wiki/Administrator-Guide-EN.md) | [EN](plugins/superpowers/docs/wiki/Ticketworkspace-EN.md) | [EN](plugins/superpowers/docs/wiki/User-Guide-EN.md) | [EN](plugins/superpowers/docs/wiki/Agentnotifications-EN.md) | [EN](plugins/superpowers/docs/wiki/Knowledgebase-EN.md) | [EN](plugins/superpowers/docs/wiki/Troubleshooting-EN.md) | [EN](plugins/superpowers/docs/wiki/Version-Notes-EN.md) |
| Deutsch | [DE](plugins/superpowers/docs/wiki/Installation-DE.md) | [DE](plugins/superpowers/docs/wiki/Administratorhandbuch-DE.md) | [DE](plugins/superpowers/docs/wiki/Ticketworkspace-DE.md) | [DE](plugins/superpowers/docs/wiki/Benutzerhandbuch-DE.md) | [DE](plugins/superpowers/docs/wiki/Agentnotifications-DE.md) | [DE](plugins/superpowers/docs/wiki/Knowledgebase-DE.md) | [DE](plugins/superpowers/docs/wiki/Fehlerbehebung-DE.md) | [DE](plugins/superpowers/docs/wiki/Versionshinweise-DE.md) |
| Français | [FR](plugins/superpowers/docs/wiki/Installation-FR.md) | [FR](plugins/superpowers/docs/wiki/Administrator-Guide-FR.md) | [FR](plugins/superpowers/docs/wiki/Ticketworkspace-FR.md) | [FR](plugins/superpowers/docs/wiki/User-Guide-FR.md) | [FR](plugins/superpowers/docs/wiki/Agentnotifications-FR.md) | [FR](plugins/superpowers/docs/wiki/Knowledgebase-FR.md) | [FR](plugins/superpowers/docs/wiki/Troubleshooting-FR.md) | [FR](plugins/superpowers/docs/wiki/Version-Notes-FR.md) |
| Español | [ES](plugins/superpowers/docs/wiki/Installation-ES.md) | [ES](plugins/superpowers/docs/wiki/Administrator-Guide-ES.md) | [ES](plugins/superpowers/docs/wiki/Ticketworkspace-ES.md) | [ES](plugins/superpowers/docs/wiki/User-Guide-ES.md) | [ES](plugins/superpowers/docs/wiki/Agentnotifications-ES.md) | [ES](plugins/superpowers/docs/wiki/Knowledgebase-ES.md) | [ES](plugins/superpowers/docs/wiki/Troubleshooting-ES.md) | [ES](plugins/superpowers/docs/wiki/Version-Notes-ES.md) |
| Italiano | [IT](plugins/superpowers/docs/wiki/Installation-IT.md) | [IT](plugins/superpowers/docs/wiki/Administrator-Guide-IT.md) | [IT](plugins/superpowers/docs/wiki/Ticketworkspace-IT.md) | [IT](plugins/superpowers/docs/wiki/User-Guide-IT.md) | [IT](plugins/superpowers/docs/wiki/Agentnotifications-IT.md) | [IT](plugins/superpowers/docs/wiki/Knowledgebase-IT.md) | [IT](plugins/superpowers/docs/wiki/Troubleshooting-IT.md) | [IT](plugins/superpowers/docs/wiki/Version-Notes-IT.md) |
| Português (Brasil) | [PT-BR](plugins/superpowers/docs/wiki/Installation-PT-BR.md) | [PT-BR](plugins/superpowers/docs/wiki/Administrator-Guide-PT-BR.md) | [PT-BR](plugins/superpowers/docs/wiki/Ticketworkspace-PT-BR.md) | [PT-BR](plugins/superpowers/docs/wiki/User-Guide-PT-BR.md) | [PT-BR](plugins/superpowers/docs/wiki/Agentnotifications-PT-BR.md) | [PT-BR](plugins/superpowers/docs/wiki/Knowledgebase-PT-BR.md) | [PT-BR](plugins/superpowers/docs/wiki/Troubleshooting-PT-BR.md) | [PT-BR](plugins/superpowers/docs/wiki/Version-Notes-PT-BR.md) |

---

## License

Copyright © Ronny Gruenewald. Licensed under the [GNU General Public License v3.0 or later](LICENSE).
