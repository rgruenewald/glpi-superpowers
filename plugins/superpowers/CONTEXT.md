# superpowers — project context

One GLPI plugin for daily ticket work. All eight modules are independently selectable and off on a fresh install. GLPI owns tickets, saved searches, entities and permissions. Disabling a module retains its settings. See [module boundaries](../../docs/plugin-strategy.md).

## Identity

- **Name:** `superpowers` (GLPI plugin directory / gettext domain)
- **Type:** GLPI 12 plugin
- **Runtime:** GLPI 12.0.x only, PHP ≥ 8.3 within the GLPI host range. Packaged gate: 12.0.3. Actual verification requires run evidence. GLPI is the external host, not a Composer dependency.
- **License:** GPL-3.0-or-later
- **Version constant:** `PLUGIN_SUPERPOWERS_VERSION` in `setup.php` (currently 4.2.0) <!-- x-release-please-version -->

## Module boundaries

- **Performance** (`src/Performance.php`) scopes automatic refresh to visible dashboards and optionally measures page loads in memory for all users. Only profiles with configuration read and update rights get the translated page-end disclosure. First byte includes network and server time; load completion is not an interaction metric, and buffered resources are not a request count. After a suspended tab returns, the current dashboard instance catches up once if its interval elapsed, even if the browser delayed the timer. It never replaces GLPI search or AJAX handlers. Workspace ticket lists retain their 15-second polling guard by default. Opt-in idle intervals (30/60/120 seconds after one inactive minute) slow only automatic polling and recheck due results on tab or pointer return. Adaptive lists pause outside the viewport and keep deadlines anchored to request start. Performance preloads only the registered workspace search or fields dependency for the current view. Local measurement adds a single `superpowers:workspace-ready` User Timing mark on the first successful visibility and center hit test after mounting the search input or detail toggle. This is not a full-page or click latency metric. The next asynchronous result replacement must not move that deadline or clear filter edits made in flight. Adaptive checks protect keyboard focus within results and ignore only the passive, expanded active section of GLPI’s vertical menu. `PerformanceCheck` runs only on its admin settings page with configuration read and update rights. Two read-only queries check the general query log flag and GLPI’s waiting web actions. Local cache permissions and OPcache capacity do not establish remote cache or scheduler health.
- **Navigation** (`src/Navigation.php`) owns the logo destination, shortcuts and session landing. It does not require the workspace.
- **Knowledge Base** enhances article and FAQ routes with shortcuts, native GLPI search excerpts, navigation and image zoom. The reader does not modify stored article content or grant access. Reader labels and the sort locale arrive in page metadata. Logo, branding, reader and performance scripts alone do not require the browser translation dictionary. The module switch, article view and profile selection control activation, not the standalone plugin flag. With preview search, `ajax/knowledge_filters.php` loads only filter metadata from GLPI's permission-scoped browse query and active entities. After loading choices, the reader requests only the article index on first use of a type or entity filter, without querying entity names again. Restoring those filters still loads choices and index together. The browser intersects this with GLPI rows and native favorites without changing the active entity.
- **Ticket Workspace** (`src/Board.php`, `src/WorkspaceSettings.php`) registers overview and details separately. `src/TicketDetails.php` is the workspace context, not the mailer's ticket-creation form.
- **Ticket rules** (`src/TicketRules.php`, `src/TicketRuleSettings.php`) applies optional server-side rules for opening dates, solution types, observer replies and rejected solutions independently of the workspace.
- **Ticketmailer** handles direct email and mounts the native private note. Its specific contract follows below.
- **Agent Notifications** (`src/Notifications.php`, `src/Preferences.php`) queues opted-in ticket events, never composed email. Shared hooks in `setup.php` apply mailer suppression first.

## Runtime and configuration

- Keep one plugin and one GLPI entry point. `setup.php` connects the global hooks. `src/Core/Integration/PageAssets.php` registers administration assets before the modules, then applies cache keys and preloads. `src/Modules.php` checks readiness independently of the current user's access and rechecks under lock before persisting a shutdown. Repairing a dependency never silently reactivates a module.
- `src/Core/Settings/SettingsWriter.php` protects complete form submissions with a shared lock, a fresh revision check and a transaction. `SettingsSections` dispatches changes to the owners of the historical workspace JSON, including `Navigation/NavigationSettings` and `KnowledgeSettings`. `SettingsSnapshot` reads the same document without changing its storage keys. `Core/Access/ProfileSelection` distinguishes unrestricted access (null) from nobody (an empty list); neither grants native GLPI rights.
- `src/SettingsView.php` prepares data for `templates/settings/`. Keep Twig autoescaping on; the existing GLPI controls and self-escaping PHP fragments are exceptions, not a way to insert submitted HTML. Ticketmailer uses a separate revision per editable form (global switches, template or creation policy per entity). Its profile selection still belongs to the module revision. Autosave reads the relevant revision when dequeuing, not when the change was made.

## Workspace search and worklist

Load the search group editor and its stylesheet only for Workspace overview settings, including the legacy `front/config.php?section=searches` link, independently of Performance.

`StandardFilters::catalog()` defines section order, preset representatives, manual assignments and hidden shared searches for both the landing picker and the sidebar. `public/js/overview-sidebar.js` attaches available native rows after GLPI loads them. Personal searches stay out of the landing picker. A matching search can represent a preset, but deletion must recheck **all** matching IDs and current permissions under lock (`src/SharedSearchRemoval.php`).

A preset starts a search. Quick filters narrow the current search. The detail worklist filters only the current GLPI results page. `public/js/workspace-view.js` passes a group heading as a display hint, never as authorization. `public/js/workspace/worklist.js` separates list selection and ordering from rendering. `Board` registers view-specific dependencies before `public/js/overview.js` and `public/js/details.js`. These entry points keep per-page state and remount on GLPI DOM updates.

## Ticketmailer contract

Ticket-context reply client with a proactive **New email** action: **Email** (default) sends once via GLPI’s configured direct mail transport, stores durable plugin audit, and records a public `ITILFollowup`; **Internal note** mounts GLPI’s native private `ITILFollowup` form/lifecycle without Ticketmailer audit/SMTP.

## Vocabulary

| Term | Meaning |
| --- | --- |
| Audit log | Row in `glpi_plugin_superpowers_logs` (intent + outcome) |
| Timeline followup | Standard GLPI `ITILFollowup` on the ticket (`_disablenotif=1`) |
| Reply policy | Per entity/(optional) profile mode: `available` \| `promoted` \| `hide_native` |
| Mailbox guard | Best-effort match of recipients vs active `glpi_mailcollectors.login` emails |
| Mailbox override | Explicit CSRF-protected POST flag when collector match exists |
| Actor defaults | Requesters → To; observers → CC; assignees not auto-added |
| Secure download | `front/download.php` streams by audit+attachment id after ticket view ACL |

## Hard invariants

1. Ticketmailer Email compose/send must **not** call GLPI notification-delivery APIs (`NotificationEvent::raiseEvent`, `Notification::raiseEvent`, `NotificationMailing::send`, etc.). Native Internal note preserves GLPI's configured followup notifications.
2. Email only: after validation, create audit intent (`status=pending`, `timeline_status=pending`) → **exactly one** SMTP attempt → no auto-resend.
3. Internal note posts GLPI's native private `ITILFollowup` form/controller/model; no Ticketmailer recipients, signature, audit, mailer, or outbound timeline formatter.
4. Email success requires `status=sent` **and** `timeline_status=recorded`. SMTP ok + followup fail → incomplete outcome, keep sent audit, set `timeline_status=failed`.
5. ACL: outbound email requires the central interface and the active GLPI profile’s ticket UPDATE right. Replies also require ticket/entity access and followup creation permission. All three stored reply policy modes allow replies; download + audit detail need `Ticket::canViewItem()`. Login + CSRF on POST/AJAX.
6. Email recipients: server rejects malformed non-empty tokens (no silent drop). To, CC and BCC allow 50 entries combined. BCC-only replies are allowed; New email requires at least one To recipient. SMTP headers omit BCC from To/CC.
7. **BCC is ticket-visible** by design (timeline + audit detail). Not a privacy feature. UI warns before Email send.
8. Mailbox match → warn + require override; aliases/forwarding/non-email logins **not** detected.
9. GLPI 12 native Answer suppression uses `timeline_answer_actions`; for eligible tickets, `show_action_reply` (on by default) replaces the `answer` descriptor with `hide_in_menu=true`. Turning it off leaves GLPI’s action untouched. The legacy `hide_native_answer` value does not control this. Never hide via DOM/CSS.
10. No plugin SMTP config UI; read GLPI core `smtp_*` only. No new editor library (GLPI-bundled rich text).
11. i18n: Keep the EN, DE, FR, ES, IT and PT-BR catalogs complete. Use gettext for PHP/Twig and literal t() keys in JS. Rebuild MO files and browser subsets with `python3 scripts/verify/translations.py --build` (Babel). Follow the GLPI user language with English fallback. Agent alerts follow the recipient’s language; keep existing template translations intact.

## Architecture (pointers)

```
setup.php / hook.php     plugin meta, hooks, install/uninstall
inc/*.class.php          PluginSuperpowers* domain logic
front/*.php              compose, new, send, log, download
ajax/*.php               validate, upload, forward_preview
templates/*.html.twig    compose / log_entry UI
sql/                     install + versioned updates
locales/                 superpowers.pot, six PO catalogs and compiled MO files
../../docker/ + compose  GLPI 12 + MariaDB + Mailpit
tests/                   PHPUnit acceptance
```

**Canonical product contract:** `docs/specifications/glpi-ticket-email-client-v2/spec.md`
**Historical (superseded on conflict):** `docs/archive/contracts/ticket-mailer/`
**Local planning state:** `.agent/` is ignored and is not required to build or verify the project.
**Locked decisions ADR:** `docs/adr/0001-v2-locked-product-decisions.md`; compatibility scope superseded by `docs/adr/0003-glpi-12-only.md`.

## Schema

- `glpi_plugin_superpowers_logs` — audit + SMTP + followup link + mailbox override and explicit new-conversation evidence
- `glpi_plugin_superpowers_reply_policies` — `entities_id`, nullable `profiles_id`, `mode`
- Fresh install: `sql/install.sql` · Upgrade logic: `inc/hook.class.php` (`migrateSchema`); versioned SQL: `sql/update-*.sql` · Drop: `sql/uninstall.sql`

## Non-goals

Standalone IMAP client or polling (Spam protection extends GLPI’s receiver through MAIL_SERVER_PROTOCOLS and Laminas; Ticketmailer remains outbound only) · drafts · queue/retry daemon · SMTP server/UI · core GLPI patches · notification-engine delivery of composed mail · guaranteed mailbox-loop detector · i18n beyond en/de/fr/es/it/pt-BR as first-class.

## Skills (repository root)

| Skill | When |
| --- | --- |
| `.agents/skills/glpi-plugin-runtime/SKILL.md` | hooks, install, class map, docker mount |
| `.agents/skills/ticketmailer-compose-send/SKILL.md` | compose/send/timeline/mailbox/ACL/history |
| `.agents/skills/ticketmailer-verify/SKILL.md` | score.sh, PHPUnit, smoke |

## Verify (quick, repository root)

```bash
ROOT=. bash scripts/verify/score.sh
# optional: composer install && vendor/bin/phpunit
# optional: docker compose up -d --build → README smoke checks
```

## Submission boundaries

- `Composeform` builds the same email form on open and after validation errors. `Composer::prepareSubmission()` validates a locked action, message, sender and uploads before any ticket creation. `front/send.php` handles access, rendering and redirects. Keep its `src/Ticketmailer/Delivery/SendEmail.php` instance alive through the response: it owns the action lock and coordinates validation, ticket creation and delivery. `public/js/compose-recipients.js` owns recipient controls and collector warnings. `public/js/ticketmailer/knowledge.js` integrates the native article picker independently of Knowledge Base reading styles.
- `History` quotes public message bodies without generated recipient headers or file links. An unrecognizable linked outbound entry is omitted, never replaced with an audit copy.

- Email and Internal note share the ticket dock, with separate text and no persistent drafts. Narrow layouts switch between timeline and editor. The direct compose page is a fallback, not a modal entry point.
- `Submission` resolves an email action (reply or create) and at most one target status. The opt-in public action uses its own endpoint and PublicReply with the same per-reply lock, never SendEmail or SMTP. Revalidate at the point of mutation.
- `Actionstate` owns reply tokens, filesystem locks, persisted phases and expiry. `Proactive` owns sender selection and ticket creation.
- `Ticketupdate` applies permitted native status changes after email delivery and recording. Without a transition the status stays unchanged. Waiting, assigned and solved depend on mode and rights. Choosing Solved for an email requests a native solution, not a separate plugin action. Only `Sendservice` delivers email. `Deliveryresult` distinguishes acceptance, documentation and status change. Native private notes bypass the email pipeline.

## Manual ticket creation

`PluginSuperpowersCreation` resolves `creation_<entity>_<profile>` in `plugin:superpowers` config, then profile 0 (entity default), then `creation_default` (global, GLPI standard when absent). Missing keys and `inherit` fall through; explicit choices take precedence. Exclusive mode routes central creation to `front/new.php` and guards native form and Kanban adds. It is independent of reply policy. `PluginSuperpowersTicketDetails` resolves template constraints on display, refresh and submit. An explicitly chosen technician starts the ticket as assigned. During composer creation only, a nested GLPI assignment update for that ticket inherits notification suppression without changing the status chosen by GLPI.

## Proactive email

Central-interface users with ticket CREATE and UPDATE in the active entity can open **New email** under Assistance. Opening or cancelling creates no ticket. On send, To becomes requesters and CC becomes observers; BCC is delivery-only but remains visible in the audit and timeline. Existing unique active users are linked by email; otherwise GLPI email actors are used without creating accounts. The selected authorized sender entity determines the ticket entity and signature without changing the active GLPI entity. GLPI business rules and mandatory ticket-template fields remain effective; a mismatch between the created ticket and sender entity or missing post-create permission blocks delivery. The ticket description starts with a single period (`.`) and the sent email is the first message followup. Creation notifications are suppressed. A durable per-action state and filesystem lock prevent repeat ticket creation and SMTP retries. Interrupted creation is fail-closed and needs manual inspection. Temporary uploads expire after 24 hours and are cleaned on the next new-email visit; no draft body is stored. Replies and proactive messages share Sendservice.
