# Ticket Workspace

[Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-DE) · [GLPI Superpowers](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Installation](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-EN)

## Daily ticket work

Select a filter in the overview and open a ticket. Use **Worklist** to move to the next result. Save drafts before switching tickets. You need the central interface and ticket read access. Your profile must be enabled separately for each view.

### Worklist

Open a ticket from the overview and select **Worklist** in the header. The list shows up to 100 readable tickets from the current GLPI results page in their original order. Search by number or title, filter by status, assignment or high priority, group and sort the list. The browser remembers selections but not search text. Clear filters, grouping and sorting individually with **×**. **Recently opened** independently lists up to ten distinct tickets from the current session that you can still read. Both sections collapse independently. While **Recently opened** is expanded, its tickets are omitted from **Search results**. The overview is unaffected. Save drafts before switching tickets.

**Unassigned** in the worklist and quick filters means no individual assignee. A group or supplier may still be assigned. The standard preset also limits results to open tickets. The worklist and quick filters narrow the current selection instead. After a profile, entity or order change, the heading may revert to **Search results**.

### Preview

Hover anywhere on a ticket row for its description and key details. Names, the entity and the update time show their own details instead. You can also use Tab or tap an entry. Escape closes the card. GLPI checks read permissions. If reauthentication is required, follow the profile link to sign in again. Hovering alone never opens the prompt.

### Ticket list

Click a row to open the ticket. Checkboxes and links retain their usual behavior. When the ticket number is visible separately, a matching prefix such as `[DEMO-080]` is omitted from the list without changing the saved title. When included and not sorted separately, the requester and entity appear below the subject. Hover for the full entity path, detailed status or timestamp. When the status column is enabled, an icon appears before the subject by default. Blue means “New” and a solid green circle means “In progress”. Hover over the icon for the full status. When grouping by status, only the group heading shows the status. Choose **⋯ → Status display** for a separate column with icon and text, icon only or text only. Existing preferences are preserved.

### Pagination

Choose how many tickets to show per page below the list. The footer stays visible while you scroll. On larger screens, jump directly to any page for results spanning up to five pages. On phones, use the arrows.

## Find and organize tickets

### Search box

The magnifying glass searches all non-deleted tickets in active entities. The funnel filters the current view only. Narrow screens show just the icons.

### Filters

Select **Assigned to me**, **New tickets** or **Unassigned** directly. Use **Advanced filters** to restrict a single search by entity. Quick filters narrow the current search by status, assignee, requester, priority or a date range for creation or last update. Under **Active filters**, use **×** to remove individual quick filters. The **×** on the toolbar removes all quick filters at once and restores the underlying search. In the sort control, **×** restores the most recently updated tickets first. In the group control, **×** clears grouping. **Advanced filters** opens GLPI’s search form.

### Rules

My tickets uses the signed-in assignee. All tickets covers visible tickets in active entities. Open excludes solved and closed tickets. No followups or tasks means my open tickets with zero followups and zero tasks. Unassigned means no individual assignee, even if a group is assigned. Overdue uses GLPI’s exceeded resolution time. High priority or higher starts at level 4. These filters only include open tickets. Both today filters include all statuses. Deleted tickets are excluded.

### Entity

Type a name in **Find entity**. Parent entities remain visible and siblings are sorted alphabetically. **×** restores all accessible entities. **Advanced entity selection** opens GLPI’s tree to include child entities. The choice applies to the GLPI session.

### Sort

Choose a field. Select it again to reverse the order. **Advanced sorting** opens GLPI’s multi-field sorting rules.

### Group

Choose status, entity, assignee, requester, last update, creation date, priority or category. Grouping takes precedence over other sort fields. The list remains paginated. “5 of 15” means that five of the group’s 15 tickets are on this page. The same menu opens a searchable list of groups with counts. Select a group to jump to it without filtering the tickets. Entity groups retain their hierarchy. **Change grouping** returns to the field list. **Show all groups** returns to the start of the grouped results. Click a heading to collapse or expand its rows on this page. Grouping by status hides the status column. Multiple assignees form a single group. Use **×** to turn grouping off. The browser remembers grouping and status display per user.

### My searches

Apply your search term first. Click the star next to the ticket search, enter a name and choose **Save**. GLPI saves the applied rules, search term, sort order, grouping and entity selection as a private search. A regular click on the row in **My searches** switches the active entity for the entire GLPI session, including other tabs, if necessary. Visibility depends on active entities and permissions. The star inside a filter row sets the default search instead. Use the trash icon next to a private search and confirm to permanently delete the search, not its tickets. If saving is not confirmed, reload and check **My searches** before retrying.

## Edit and transfer tickets

### Ticket details

Use **Ticket options** for GLPI tabs. Drag the sidebar edge or toggle the sidebar with **Details** in the ticket header. Click the title to edit it directly. Enter or leaving the field saves, Escape cancels. Technical changes are hidden by default. Show them under **Timeline filter → History**. The editor stays visible while you scroll through the timeline. In **Knowledge base**, hover over a result or focus its actions for a text preview. Header icons and colors identify entry types. Hover over the icon for its label. In the Ticketmailer editor, **Templates** searches enabled answer and solution templates together. Click a template to copy its text. Under **Action bar**, choose whether each available action appears directly, in the **…** menu or not at all. Under **Ticket Workspace → Ticket details**, configure the order, visibility and initial state of groups. Show fields directly, under **More details**, or hide them. Required fields and errors remain accessible.

### Task

New tasks default to private. **Open tasks** shows assignments, start times and durations (e.g. +00:30 for 30 minutes). Click a row to edit the task or jump to its entry if you lack edit permission. For new task and document drafts, **−** minimizes and **×** discards after confirmation. Describe the task and optionally choose **Schedule a date** to set the start and duration directly in the form. Otherwise a new task stays unscheduled. **Task date** under **More options** is the date of the entry, independent of the scheduled start. **Add to knowledge base** prepares an article using the task text after saving. The crossed-out calendar removes only the schedule and duration. The trash icon permanently deletes the task. Switching editors keeps the draft on the current ticket page. Scheduling does not automatically send a reminder.

### Document

Drop the file into the upload area, check category and visibility, then choose **Add document**. **Solution** defaults to **…** and records a separate GLPI solution rather than a private note.

### Transfer ticket

Under **Ticket Workspace → Ticket details → Ticket transfer**, explicitly select central agent profiles (none by default). Only selected agents with read and update rights on the open ticket can choose destinations outside their own access by clicking **Entity**. Filter the list, select a destination and confirm the transfer. The info icon opens entity details where permitted. This grants no additional read access. The transfer removes assigned users and groups and sets the status to **New**. The destination entity handles assignment. An optional internal note is a private GLPI followup, not a task or Ticketmailer email. Native notifications still apply. Save drafts before transferring. Ask an administrator to review linked assets, contracts, assigned suppliers, OLAs or incompatible service levels first.

## Communicate with customers

### New email

In the compact header, this action opens Ticketmailer when available and permitted. Use the adjacent arrow for **New ticket (GLPI)** if your profile allows native ticket creation.

### Editing

Ticket fields and people save automatically. Check the message in the header. If there is a conflict, copy your drafts before reloading. Use the GLPI save action for links and service levels when needed. Explicitly confirm replies, internal notes, tasks and solutions. When Ticketmailer is enabled, compose email below the timeline. Use **−** to minimize the editor and **Reply** to resume a draft on the same ticket page. **×** discards modified drafts after confirmation. **Append history below** adds public history below the message at send time, not as a file.

[Replies, internal notes and delivery checks](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-EN)

## Customize my workspace

### Ticket overview

Click a filter row in the sidebar to open it. When visible, **Find a filter** replaces the heading. In the three-dot menu, **Manage saved searches** opens GLPI’s search management. **Searches in other areas** switches to other item types. With configuration permission, use **Set up filters for everyone** to configure shared filters and groups. The filter field appears at eight entries by default. Collapse the panel with the top-right button and reopen it to the left of the ticket list. Drag its right edge or focus the edge and use the arrow keys. Double-click or press Home to reset the width. On narrow screens, open the panel on demand. **Ticket Workspace → Ticket overview → Sidebar** controls layout, tabs, counts, the filter field and whether to remember width and visibility per user and browser. “All entities” means that every entity accessible to the active profile is selected. Expand or collapse groups of saved searches. Groups start expanded and the browser remembers collapsed groups. Search all tickets or filter the current view, select entities and refresh idle results. The × in the search field clears the text and restores the original view after a search. The three-dot menu on the right of the toolbar offers table and map views, trash, column selection, refresh and export according to permissions. If Ticket Workspace cannot read the search form, use GLPI’s filters.

### Display

Dates follow your GLPI preferences. Changes made today are highlighted. A dash in **Assignee** means no person is assigned. Show the **Category** column to see the actual GLPI category. The filter counter includes only active quick filters. Outside input fields, press **Ctrl+K** (Mac: **⌘K**) for global search in the compact header.

## Administrator settings

Open **Setup → Plugins → GLPI Superpowers** with configuration update permission. Open the **Ticket Workspace** tile and select the features you need. Enable the module using the tile switch, reload open pages and restart long-lived workers.

The central interface and ticket view rights are required. Choose profiles separately for the ticket overview and ticket details. Configure the logo and landing page under [Navigation](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-EN).

Choose **GLPI standard** or **Ticket Workspace** separately for **Ticket overview** and **Ticket details**. The choice applies to all listed extensions on that tab. Changes are saved immediately. Switching to the standard view preserves search groups and agent profiles. The mini dashboard is independent of this choice.

**Ticket Workspace → Ticket details** provides switches for the worklist, timeline, tasks and editing. Existing defaults apply, including private new tasks, a blue outline on the active editor and hidden change logs. Turning off a parent option retains its child settings. Without the private preset, GLPI determines initial task visibility. Permissions do not change. The worklist shows the search group for the current results page, for example **All tickets · 19**, or **Search results** if no group is available.

### Standard filters

In the **Search filters** tree, switch entire preset groups or individual filters on or off. All four groups and 18 presets stay in the tree. Eleven presets are initially enabled, including All under All tickets and Solved under Archive. Closed is initially disabled. Turning off a group preserves individual filter settings. Names, criteria and group assignments are fixed. Drag the handle or press Alt + ↑/↓ to reorder entries within a group. For different criteria, disable the preset and add your own search. You can hide individual shared searches or click their name to edit them in GLPI.

### Organize or delete shared searches

Use **+** or drag a shared GLPI ticket search into a preset group. **×** removes only the assignment.

**Warning:** Under **Ticket overview → Manage shared GLPI searches**, **Delete permanently** removes the shared search and its alerts for everyone after confirmation. It requires purge permission and is unavailable for presets. Tickets remain intact.

Other searches disappears when empty. Each search can belong to one group. Moving the last search out of a custom group prompts for confirmation before removing the empty group. Private searches stay private. Matching shared searches are not repeated under Other searches.

### Group saved ticket searches

Open **Ticket Workspace → Ticket overview** and select **Ticket Workspace**. With configuration update permission, **Set up filters for everyone** in the ticket sidebar also leads here. **Manage saved searches** opens GLPI’s own management page. Configure the start view under **Navigation & Appearance → Start page & links**.

Click the image of the view you want. The magnifier opens a larger preview without changing your selection. The sidebar preview reflects the settings and uses sample counts. Edit group names directly in the **Search filters** list.

**Other searches** lists unassigned shared searches. **My searches** remain private. Select **+** next to **Search filters** to create a group. Name it and assign at least one saved ticket search. Drag filters into a group or use **+** next to the group name. To reorder groups or filters, drag their handles or focus a handle and press Alt with the up or down arrow. Selecting a filter immediately moves it from its previous group. **Other searches** disappears once all filters are assigned. Group names save on leaving the field and moves save on drop. Every group needs a name and at least one filter. Confirm manual changes to **Search filters (JSON)** with **Save**.

Only accessible shared searches are offered. Unavailable configured searches remain as IDs. Alternatively, edit the JSON directly, using each search ID in only one group. Use group names suitable for all central ticket viewers. GLPI still controls access to searches and entities.

    {"groups":[{"label":"Support","ids":[101,102]}]}

**Show mini dashboard** toggles the colored status bar above the ticket overview. Turning it back on uses the GLPI default dashboard. If you previously used another dashboard, select it again in GLPI settings. Like the menu position, this is a GLPI system default. Personal settings and permissions still apply. Disabling the module or plugin does not reset either default.

Turning off the module does not delete GLPI saved searches.
