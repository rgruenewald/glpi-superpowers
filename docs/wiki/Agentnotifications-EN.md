# Agent Notifications

[Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-DE) · [GLPI Superpowers](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Installation](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-EN)

Agent Notifications uses GLPI’s queue to send a subject and a ticket link without ticket text or attachments. It never delivers Ticketmailer messages.

**Notifications start off.** Check GLPI email settings and queue processing. Open **Setup → Plugins → GLPI Superpowers** with configuration update permission.

Superpowers runs independently of native GLPI email rules and never changes them. If both systems are active, recipients may receive multiple emails for the same event.

Open the **Agent notifications** tile. Select only central profiles authorized for incoming tickets. Wait for **Saved**, then turn on the module using the tile switch. Reload open pages and restart long-lived workers.

Selecting a profile gives users access to personal settings without subscribing them. Saved preferences apply again when you re-enable a profile.

## Email templates

Superpowers creates four GLPI ticket templates, one per event. Select a template under each event and choose **Edit template** to open its translations in GLPI. Edit the subject, plain text and HTML there. A shared template changes for every use, including native rules. Copy it first if you only want to change one event.

The default translation is English. German recipients use the German translation if available. Only ticket templates with a default translation and the placeholders `##ticket.id##` and `##ticket.url##` (or no placeholders) are supported. Superpowers does not pass ticket contents, notes or attachments to the template. If a translation is missing or incompatible, check the selection. When no usable translation is available, the plugin sends a short notice with a ticket link. Updates preserve edits. Uninstalling removes assignments but keeps GLPI templates.

## Who receives notifications?

Recipients must have a selected profile in the relevant entity and opt in to the event type.

- **New tickets** covers ticket creation only.
- **Replies to unassigned tickets** covers public external replies while no user is assigned.
- External replies to assigned tickets go to the assigned users with notifications enabled.
- Only newly assigned users receive assignment notices.

You do not receive notices for your own actions. Staff replies, private notes and suppressed events do not trigger notifications.

In **Preferences → Ticket notifications**, adjust all four options per entity. All four are off by default. Child entities inherit the nearest override. Changes take effect immediately.

Test with a synthetic ticket and an isolated queue. Check recipients and language for a new ticket. Deactivation retains settings and preferences. Uninstalling GLPI Superpowers deletes both. Messages already queued stay queued.
