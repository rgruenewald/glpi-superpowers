<div align="center">

<img src="plugins/superpowers/logo.png" width="96" height="96" alt="GLPI Superpowers logo">

# GLPI Superpowers

**Six modular, opt-in upgrades that make daily ticket work in GLPI 12 faster, clearer, and calmer — in one plugin, with zero core patches.**

**GLPI 12.0.x** · **PHP ≥ 8.3** · **6 Opt-In Modules** · **English & Deutsch** · **GPL-3.0-or-later**

[Why Superpowers](#why-glpi-superpowers) · [Modules](#six-independent-modules) · [Quick Start](#quick-start) · [Documentation](#documentation) · [Releases](https://github.com/rgruenewald/glpi-superpowers/releases)

</div>

<p align="center">
  <img src="plugins/superpowers/assets/readme/superpowers-tour.webp" width="960" alt="Animated walkthrough of GLPI Superpowers showing Ticket Workspace saved-search groups, Ticketmailer docked email and internal note composition, and the modular configuration hub">
</p>

<p align="center">
  <sub>Animated highlight preview captured on GLPI 12.0.3 with synthetic demo data. <a href="plugins/superpowers/assets/readme/superpowers-tour.mp4">Watch or download the full 1-minute interactive 1440×900 MP4 with English voiceover</a>.</sub>
</p>

---

## Why GLPI Superpowers?

Support teams spend hours every day triaging queues, switching tickets, and emailing customers. **GLPI Superpowers** bundles six focused, production-safe improvements into a single GLPI plugin — without modifying GLPI core or forcing an all-or-nothing rollout.

- **One plugin, zero lock-in** — Install once; **all six modules start off**. Enable only what your team needs, scope features per GLPI profile, and disable any module at any time without losing its settings.
- **Faster ticket triage** — Organize shared and personal saved searches into collapsible sidebar groups, narrow views with quick filters, and step through tickets via a slide-out worklist.
- **Real email replies right inside the ticket** — Compose with **To, CC, BCC**, rich text, templates, and attachments through GLPI’s existing SMTP transport. Every sent email is recorded in the ticket timeline and a durable audit log.
- **Native GLPI boundaries** — GLPI continues to own tickets, saved searches, entities, SMTP settings, and permissions. Full **English** and **German** UI and handbooks included.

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

## Six Independent Modules

All six modules are independently selectable and start **off** on a fresh install.

| Module | What it adds | Highlights | English | Deutsch |
| --- | --- | --- | --- | --- |
| **Navigation** | Streamlined central navigation and start behavior | Compact top header, pinned shortcuts, custom logo target, branding/colors, and once-per-session agent landing page | [Guide](plugins/superpowers/docs/wiki/Administrator-Guide-EN.md#configure-modules) | [Anleitung](plugins/superpowers/docs/wiki/Administratorhandbuch-DE.md#module-einrichten) |
| **Appearance** | Cleaner, higher-density tables | Compact central search results without changing stored data or permissions | [Guide](plugins/superpowers/docs/wiki/Administrator-Guide-EN.md#configure-modules) | [Anleitung](plugins/superpowers/docs/wiki/Administratorhandbuch-DE.md#module-einrichten) |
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

| Topic | English | Deutsch |
| --- | --- | --- |
| Full Handbook (Wiki) | [Wiki Home](https://github.com/rgruenewald/glpi-superpowers/wiki) | [Wiki Startseite](https://github.com/rgruenewald/glpi-superpowers/wiki) |
| Installation & Upgrades | [Installation Guide](plugins/superpowers/docs/wiki/Installation-EN.md) | [Installationshandbuch](plugins/superpowers/docs/wiki/Installation-DE.md) |
| Administrator Guide | [Administrator Guide](plugins/superpowers/docs/wiki/Administrator-Guide-EN.md) | [Administratorhandbuch](plugins/superpowers/docs/wiki/Administratorhandbuch-DE.md) |
| Ticket Workspace | [Ticket Workspace](plugins/superpowers/docs/wiki/Ticketworkspace-EN.md) | [Ticket Workspace](plugins/superpowers/docs/wiki/Ticketworkspace-DE.md) |
| Ticketmailer User Guide | [User Guide](plugins/superpowers/docs/wiki/User-Guide-EN.md) | [Benutzerhandbuch](plugins/superpowers/docs/wiki/Benutzerhandbuch-DE.md) |
| Agent Notifications | [Agent Notifications](plugins/superpowers/docs/wiki/Agentnotifications-EN.md) | [Agent Notifications](plugins/superpowers/docs/wiki/Agentnotifications-DE.md) |
| Knowledge Base | [Knowledge Base](plugins/superpowers/docs/wiki/Knowledgebase-EN.md) | [Knowledge Base](plugins/superpowers/docs/wiki/Knowledgebase-DE.md) |
| Troubleshooting | [Troubleshooting](plugins/superpowers/docs/wiki/Troubleshooting-EN.md) | [Fehlerbehebung](plugins/superpowers/docs/wiki/Fehlerbehebung-DE.md) |

---

## License

Copyright © Ronny Gruenewald. Licensed under the [GNU General Public License v3.0 or later](LICENSE).
