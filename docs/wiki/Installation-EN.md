# Installation and Upgrades

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Administrator guide](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-EN) · [Troubleshooting](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-EN)

[Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-PT-BR)

This guide is intended for GLPI administrators installing, upgrading, or removing **GLPI Superpowers 4.x**.

## Requirements

- **GLPI 12.0.x** and **PHP ≥ 8.3** within GLPI’s supported range.
- A current backup of the GLPI database, configuration, plugin files, and documents.
- Do not run plugins with overlapping functions alongside GLPI Superpowers.

> Superpowers does not import data from standalone predecessors. Before installing, back up the database, configuration, plugin files and documents. **Deactivate the old plugins without uninstalling them.** Uninstalling can delete data. Do not rename their directories.

---

## Option A: Install from the GLPI Marketplace (if available)

Check whether the Marketplace offers **GLPI Superpowers** for your GLPI version. If it is not listed, use the release package in Option B.

1. Sign in to GLPI as an administrator and open **Setup → Plugins → Marketplace**.
2. Search for **GLPI Superpowers**.
3. Click **Download / Install**, then **Enable**.
4. Open **Setup → Plugins → GLPI Superpowers**. All eight modules start **off** — enable only the modules and profiles your environment needs and reload open pages.

---

## Option B: Manual installation from a GitHub release package

Use a versioned [release package](https://github.com/rgruenewald/glpi-superpowers/releases), never a raw repository archive.

1. Download `superpowers-<version>.tar.gz` and verify its SHA-256 checksum against `SHA256SUMS`.
2. Extract the archive into GLPI’s `plugins/` (or `marketplace/`) directory so GLPI finds `superpowers/setup.php` directly — do not nest a second `superpowers/` directory or add a version suffix.
3. Apply your standard web-server ownership and permissions (readable by the web server, never world-writable). Node.js, npm, and Composer are not required; the release archive includes runtime files and compiled translations.

Expected directory layout:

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

4. Install and activate via **Setup → Plugins** in the UI, or via the GLPI CLI as your web-server user (replace `ADMIN` with an administrator login):

   ```bash
   php bin/console plugin:install superpowers --username=ADMIN
   php bin/console plugin:activate superpowers
   ```

5. Open **Setup → Plugins → GLPI Superpowers** (`front/config.php`) and enable the required modules using the [administrator guide](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-EN).

---

## Post-install verification (Recommended before production)

Verify each enabled module with a synthetic ticket and a controlled test mailbox:

- **Navigation & Appearance / Ticket Workspace:** Confirm the selected profiles see the expected header, sidebar groups, worklist, and detail view without bypassing native GLPI entity or ticket permissions.
- **Knowledge Base:** Open a test article with an eligible profile. If search previews are enabled, check that article filters narrow the tree and results without changing the active GLPI entity.
- **Ticketmailer:** Configure and test GLPI’s core SMTP settings first. Verify that a permitted central-interface profile can send one test email, that **To** defaults to requesters and **CC** to observers, that the message arrives once in the test mailbox, and that the resulting public timeline followup does **not** trigger a second native notification email.
- **Ticket only** (if enabled): Post a public test reply. Confirm it appears in the timeline without creating a delivery log entry.
- **Internal notes:** Confirm switching between **Email** and **Internal note** keeps both texts separate in the dock. Note that native private-followup notifications still apply to internal notes.
- **Agent Notifications:** Verify GLPI’s notification queue cron/automatic action and test with a single opted-in profile and entity before broad rollout.

---

## Upgrading GLPI Superpowers

1. Review the [version notes](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-EN) and [changelog](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/CHANGELOG.md).
2. Back up the database and plugin files.
3. If the **GLPI Marketplace** offers an update, you can install it there. Otherwise, disable the plugin, replace `plugins/superpowers/` with the new release archive, run **Update** if prompted, and re-enable.
4. Clear GLPI’s cache if translated strings are missing, reload open sessions, and run a quick smoke check.

> **Never click Uninstall during an upgrade.** Uninstalling drops all plugin tables.

---

## Disabling vs. uninstalling

- **Disable:** Stops UI integration and hooks while retaining all configuration, user preferences, and Ticketmailer audit tables.
- **Uninstall:** **Permanently drops all plugin tables**, including module settings, user notification preferences, and the Ticketmailer audit log (`glpi_plugin_superpowers_logs`). Export or back up any required audit records before uninstalling. Core GLPI ticket followups and GLPI documents remain intact.

---

## Local development environment

Contributors can run an isolated Docker + MariaDB + Mailpit stack from the repository root (`scripts/dev worktree start`). See [contributing](https://github.com/rgruenewald/glpi-superpowers/blob/main/CONTRIBUTING.md) and the [repository installation guide](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/docs/INSTALLATION.md). Development stacks are not intended for production deployment.
