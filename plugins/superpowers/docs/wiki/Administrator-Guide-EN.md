# Administrator Guide

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Installation](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-EN) · [User guide](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-EN) · [Troubleshooting](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-EN)

[Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-PT-BR)

Technical configuration reference for GLPI administrators running **GLPI Superpowers 4.x** on GLPI 12.0.x (PHP ≥ 8.3).

---

The plugin follows the language in your GLPI user preferences. It supports English, French, German, Italian, Brazilian Portuguese and Spanish and uses English for other languages. No separate plugin language setting is needed.

## Configure modules

Open **Setup → Plugins → GLPI Superpowers** (`front/config.php`) with configuration `UPDATE` permission. All **eight modules** start **off** on a fresh install.

![Seven modules, only Ticket Workspace enabled](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/module-hub-en.png)

- Click any tile to configure its options; use the tile switch to toggle the module on or off immediately.
- Turning off a module suspends its hooks and UI while preserving all settings. Reload open browser pages after module changes.
- **Setup required** means the module is off. Turning on a view, a navigation feature or custom branding activates the corresponding module if all requirements are met.
- Turning on the mini dashboard alone activates Ticket Workspace. Switching off the module on the overview leaves the global GLPI dashboard setting unchanged.
- Edits to existing features and profile changes alone do not enable a module. Use the switch in the module overview. On detail pages, you can also select **Active** or **Inactive** next to the heading to toggle the module.
- When you select a feature without assigned profiles, the list opens. Selecting the first profile saves both choices together. Removing the last profile requires confirmation: the feature returns to GLPI standard, or the module turns off if no usable feature remains.
- Profile selections control **UI availability only** — they never grant GLPI ticket, entity, or search permissions.

### Performance

On the home page and ticket list, GLPI loads overdue dashboard updates once when the dashboard becomes visible again. Turn on automatic refresh in GLPI as usual. Initial loading, manual actions and ticket search stay unchanged.

If you switch profiles or entities in another tab, reload this page. The new profile may not have access to the previous dashboard.

**Workspace ticket list: refresh interval after one minute of inactivity (seconds)**: The default is 15 seconds. With 30, 60 or 120 seconds, the list (including saved searches) checks for overdue updates when you return to the tab or move the pointer. Editing and selections still pause refresh. With these longer intervals, refresh also pauses while the results have keyboard focus. An expanded active section in the vertical menu alone does not pause it.

When widening the window automatically opens the Workspace sidebar, it requests saved ticket searches only once. GLPI calculates the counts as usual.

System check reads PHP OPcache and session debug status. Optional local measurement also covers ticket details, global search and the knowledge base. Measure page loads locally for all users. With the module active, reload the home page and expand “Page load” at the bottom (administrators only). No storage or transmission.

Both times start at navigation. Do not add them. The resource count includes cached files and may be incomplete. These values do not show when the page became usable. Compare several reloads of the same page with the same profile and cache conditions. Switching measurement off takes effect on the next full load. `window.superpowersTiming`: `responseMs`, `loadMs`, `resources`.

At 30, 60 or 120 seconds, automatic polling also pauses while the list is outside the viewport. Performance preloads the search or detail fields script for the current view. With local measurement enabled, run `performance.getEntriesByName("superpowers:workspace-ready")[0]?.startTime` in the browser console for milliseconds from navigation to the first successful check: the search box or ticket details toggle is initialized, visible and reachable at its center. No value means no successful check. This does not measure the whole page or click latency.

Only the Performance settings page checks whether PHP OPcache is full, whether PHP can write to the local GLPI cache directory, whether the database general query log is enabled and whether any automatic actions are waiting in GLPI mode. Waiting does not mean overdue. Check the system scheduler before switching actions to CLI. The check does not test remote cache availability or CLI execution. Missing permissions or unavailable information leave the status unknown.

### Navigation & Appearance

- **Menu & layout:** Set the GLPI central menu position (`Left` or `Top`, updates the GLPI system default; personal preferences take precedence).
- **Header & navigation:** Choose **Superpowers** or **GLPI standard** per profile.
  - **Compact** puts pinned shortcuts, global search (`Ctrl+K` / `⌘K`), and **New email** into a single top row; **Expanded** keeps a second row.
  - Pin or reorder GLPI main-menu shortcuts via **+** / drag-and-drop (`Alt + ←/→`). Only entries permitted by the user’s profile appear; **GLPI menu** always provides fallback access to the native menu.
- **Logo & colors:** Upload a PNG/JPG/WebP logo (up to 2 MB) or import once via direct HTTPS URL (only a scaled local PNG copy is stored). Choose rectangular, rounded, or circular framing and configure **Light mode** / **Dark mode** color palettes with built-in contrast warnings.
- **Start page & links:** Independently set the logo target and once-per-session agent start page (`Ticket overview` or `GLPI standard`) per profile. For **Ticket overview**, GLPI Superpowers uses the first available option: the agent’s personal default search, the configured shared search, the configured filter preset, or the standard ticket list. Direct ticket links still open the ticket.

### Ticket rules

Changes to the rules are saved immediately. Turn on the module separately. Rules run on the server across all entities, independently of Ticket Workspace. Defaults leave GLPI unchanged.
![Ticket rules: date protection, observer replies, closure and rejection](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticket-rules-en.png)


- Protect opening dates on update. Exemptions use the active profile and grant no additional rights.
- Public replies from observers with no other ticket role can keep a ticket pending or resume processing (New if unassigned). Private notes are excluded.
- Select solution types for immediate closure. The normal entity closure delay is unchanged.
- For explicit refusals in the GLPI approval form, select solution types and a target: New, Processing or Closed. Assignments do not change. Empty selections and ordinary replies keep native behavior. Already closed tickets do not offer refusal.

### Other module guides

- [Ticket Workspace](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-EN#for-administrators) — overview sidebar, standard filter presets, JSON search groups, ticket details, and controlled cross-entity transfer
- [Knowledge Base](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-EN#for-administrators) — simplified article/FAQ reading view
- [Agent Notifications](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-EN#for-administrators) — opt-in queued ticket event alerts and GLPI templates

---

## Spam protection

As Super-Admin, enable **Spam protection**. Pause collection. Give a dedicated GLPI receiver an explicit port, **Superpowers IMAP**, TLS with certificate validation, UIDPLUS and From as requester. Before conflicting or dynamic mail rules, use a rule with the receiver as its only equality criterion and assign the entity in GLPI only. New Superpowers IMAP receivers are filtered by default. Use **Exceptions** to exclude individual receivers. Recheck exclusions after mailbox or entity changes. Ambiguous routing stops collection. Standard IMAP receivers bypass the filter. Use separate folders for incoming, accepted and refused messages. Each batch checks the full audit history. Monitor collection times as it grows.

Use only rejection rules without a reply. Pause collection before changing rules. Quarantined mail counts towards the shared fetch limit. If the mailgate log reports an interrupted import, pause the receiver. Match UIDVALIDITY and UID against the mailbox and check tickets and followups before any manual recovery. The message stays in the mailbox and is not imported again automatically.

Each collection round covers the messages present when it starts. New arrivals join the next round. This lets the collector revisit unreadable messages even when mail keeps arriving.

Exceptions save automatically. Superpowers uses From without authenticating it. Have your mail infrastructure filter spoofed addresses. Direct replies from participants with GLPI reply permission on an open ticket in the same entity bypass a block. A ticket number alone is not sufficient.

Only Super-Admins manage domains, protection, restoration, permanent deletion and the separate audit. Protection takes precedence. A broken audit chain stops journal writes; a complete database rollback cannot be detected locally. Monitor **SpamRetention**: it clears encrypted originals, including released mail, after 30 days by default (1–365). Pause collection and resolve pending imports before switching off. With the module off, GLPI collects unfiltered mail. Restore IMAP on all receivers before deactivating the entire plugin. Uninstall deletes plugin data.

Only super-admins can manage wildcard patterns on either list. Protection takes priority. Examples for an entire domain, a prefix, subdomains and different endings: `*@example.org`, `news-*@example.org`, `*@*.example.org`, `*@example.*`.

Super-admins set the retention period in Quarantine.

![Blocked senders](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/spam-list-en.png)

## Ticketmailer: Scope & permissions

Ticketmailer is a **ticket-context outbound email client**, not an inbox or notification queue. It has no IMAP reader, persistent draft storage, delivery queue, or separate SMTP settings. Incoming replies rely on your existing GLPI mail collectors.

- **Sending replies:** Requires the central interface, entity access, ticket `READ` + `UPDATE`, followup creation permission, and an eligible profile/reply policy.
- **Proactive New email:** Requires central interface + ticket `CREATE`, `READ`, and `UPDATE` in the selected sender entity.
- **Audit & attachments:** Viewing the send log, message details, or downloading stored attachments requires `Ticket::canViewItem()`.
- **Administration:** Requires GLPI configuration `UPDATE`.

---

## Outbound transport & sender resolution

- Configure and test SMTP in GLPI’s core email settings. Ticketmailer sends directly via `GLPIMailer` and **never** routes composed emails through GLPI’s notification queue.
- Each validated send makes **exactly one SMTP attempt** with no automatic retry.
- **Replies:** `From` address and name are resolved from the ticket’s entity.
- **New email:** The user selects an authorized sender entity; this determines the `From` address, ticket entity, template, and signature without switching the user’s active GLPI entity.

---

## Entity templates, signatures & reply policy

Under **Ticketmailer → Replies and timeline**, assign central profiles that may use Ticketmailer (other profiles keep native GLPI ticket actions).

Enable **Public reply without email** there if needed. It is off on fresh installations.

Under **Actions & fields**, you can pin **Solution** and **Request approval**. Both are off by default. Only actions allowed by GLPI for the ticket and not hidden in Ticket details can appear. **Parent entities in sender list** shows the entity path without changing the available senders.

In **Template by entity** and **Ticket creation**, results update as you type. Search covers all accessible entities and shows up to 20 results per page. Changing a template automatically updates the effective template for the entity and any visible child entities that inherit it.

| Setting | Purpose |
| --- | --- |
| **Notification template** | Supplies initial subject and editable signature (does not enable notification-engine delivery). |
| **Signature** | Sanitized rich-text signature with supported variables (resolved up the entity tree if empty). |
| **Preselect “Waiting” for replies** | Defaults **Status afterwards** to **Waiting** where permitted. |
| **Newest timeline entry first** | Controls displayed timeline sort order. |
| **Reply policy by profile** | Sets the reply policy for a profile. |

### Reply policy precedence

Evaluated in order: **exact entity + profile** → **entity-wide default** → **global default (`Available`)**.

The three saved values `Available`, `Promoted` and `Hide native` are retained for compatibility. They do not change how the reply button appears.

**Show Answer button** is on by default. Users who can reply with Ticketmailer see its **Answer** button instead of GLPI’s native menu entry. Turn the setting off to leave the native entry unchanged. The reply policy does not override this setting.

---

## Manual ticket creation mode

Under **Ticketmailer → Ticket creation**, set the **Global default** for existing and new entities. It starts at **GLPI standard**. Existing overrides are preserved: a profile overrides its entity, and an entity overrides the global default. To remove an override, select **Global default** for the entity or **Entity default** for the profile.

- **`GLPI standard` (default):** Keeps native **Create ticket** and **New email** separate.
- **`Ticketmailer only`:** Routes central **Create ticket** and ticket-list **Add** to the Ticketmailer composer (`front/new.php`) and blocks native central form/Kanban quick-creation. Self-Service, mail collectors, APIs, and automated creation remain unaffected.
  - *Before enabling:* Test sender addresses, SMTP, ticket creation/read/update rights, and mandatory ticket-template fields with one profile first.

---

## Recipients, mailbox guard & timeline invariants

- **Defaults:** Requesters → `To`; observers → `CC`; assignees are **not** auto-added. Limit: **50 combined entries** across `To`, `CC`, and `BCC`. Replies allow BCC-only; **New email** requires at least one `To` recipient. Malformed tokens are rejected server-side.
- **Mailbox guard (best effort):** Matches normalized recipients against active `glpi_mailcollectors.login` valid-email values and requires an explicit CSRF-protected override. Aliases, forwarding, and non-email collector logins are **not** detected.
- **Timeline & `_disablenotif=1`:** Successful SMTP delivery creates one public `ITILFollowup` with `_disablenotif=1` so GLPI does not fan out a duplicate notification email.
- **Internal notes:** Mount GLPI’s native private `ITILFollowup` form in the same dock, completely bypassing Ticketmailer’s SMTP/audit pipeline. **Native private-followup notifications still apply.**
- **Attachments:** Sent uploads are stored under `GLPI_PLUGIN_DOC_DIR/superpowers/` and linked as GLPI ticket documents (suppressing document-link notifications). Download URLs enforce `Ticket::canViewItem()`.
- **Incomplete outcomes:** Delivery (`status=sent`) and timeline recording (`timeline_status=recorded`) are tracked separately. If SMTP succeeds but followup creation or document linking fails, the outcome is **incomplete** and no SMTP retry occurs.

---

## Privacy, retention and uninstall

> **Deliberate BCC visibility:** Full BCC addresses are stored and visible to **every user with ticket read access** in both the timeline followup and the secure audit detail. BCC is omitted only from the outbound email’s visible `To`/`CC` headers. Review this with data owners before rollout.

- **Stored data:** Recipient lists, subject, sanitized HTML/plain body, attachment metadata, audit outcomes (`glpi_plugin_superpowers_logs`), module configuration, and user preferences are stored in GLPI’s database; outbound files live under `GLPI_PLUGIN_DOC_DIR/superpowers/` and GLPI documents. Include both in backups. No automatic retention purge is built in.
- **Disable vs. uninstall:** Disabling retains all tables. Uninstalling **drops all plugin tables including the audit log**. Export any required audit history before uninstalling. See [Installation and upgrades](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-EN).
