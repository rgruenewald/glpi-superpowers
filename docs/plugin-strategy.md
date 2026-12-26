# GLPI Superpowers: one package, independent features

Install, version and release only `plugins/superpowers/`. GLPI remains unmodified. All seven modules default to off. Enabling the mini dashboard, a new ticket view, a Navigation and Appearance feature or the Knowledge base article view activates its module if setup is complete. Switching off Workspace leaves GLPI’s global dashboard setting unchanged. Profile repairs and secondary settings do not activate modules. Spam protection, Ticket rules, Ticketmailer and Agent notifications require their own switches. Module changes do not uninstall code, delete history or modify native rules. Administration requires configuration UPDATE. Deactivating the plugin keeps its data. Uninstalling it removes its own operational data; never uninstall to migrate.

| Module | Responsibility |
| --- | --- |
| Navigation & Appearance | Branding, logo target, optional shortcuts and once-per-session landing. No Ticket Workspace dependency. |
| Ticket Workspace | Saved search groups, overview and detail actions. Keep native tabs and filtering available. Forwarded sender hints require explicit confirmation. Transfer shortcuts only reorder currently authorized destinations. |
| Ticket rules | Server-side opening date protection and status choices for observer replies, solutions and explicit refusals. No dependency on workspace views. |
| Knowledge Base | Reading view styles on article and FAQ routes only. |
| Ticketmailer | Direct email, private-note integration, audit and ticket timeline. Never enqueue composed email. |
| Agent Notifications | Queue events, recipient profiles, personal entity overrides and conflict detection. Never deliver composed email. |

## Runtime contract

- Register hooks inside plugin initialization. GLPI permits only one handler per plugin, hook and item type. Compose shared callbacks explicitly. In particular, apply Ticketmailer suppression before evaluating assignments, preserve private-note semantics and skip suppressed public followups.
- The module registry reads a strict boolean map from `plugin:superpowers/modules`. Module settings are retained separately. Central navigation and the workspace share the central profile list and saved searches; notification recipients have a separate list. GLPI enforces ticket and saved-search permissions. Invalid or unavailable destinations must not grant access.
- Fail closed on overlapping active predecessor plugins. Disable and remove predecessor code from the web root before production use. A second sender cannot be made safe by UI settings alone.
- Keep alternative interfaces, direct and AJAX controllers, uploads, downloads and preferences subject to the same module and native permission checks. Scope scripts and styles by route. Do not copy native timeline actions.
- New features belong to the responsible module. Add another module only for an independently useful workflow. Test the default state, isolated module, combined hooks, module shutdown and recovery. No new plugin key or release process for an optional feature.

## Transition

Follow the [offline migration procedure](../plugins/superpowers/docs/migration.md). The import is explicit and verifies source and target; it never enables a sender. Do not replace historical releases or publish a catalog change as part of the migration.

## Spam protection

Only a Super-Admin can exclude Superpowers IMAP receivers or change the global switch. GLPI rules determine the entity and whether a release is a new ticket or a permitted followup. GLPI owns collection and scheduling. Superpowers IMAP extends the native Laminas storage via the mail protocol hook; it does not poll independently. Ticketmailer stays outbound only. Resolve pending imports before switching off. Restore IMAP on every receiver before deactivating the plugin. See the [receiver requirements](../plugins/superpowers/docs/wiki/Administrator-Guide-EN.md#spam-protection).
