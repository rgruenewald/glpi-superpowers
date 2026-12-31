# Ticket Workspace

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Email & Internal Notes](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-EN) · [Administrator guide](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-EN)

[Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-PT-BR)

**Ticket Workspace** makes finding, sorting, and working through tickets faster and clearer — both in the ticket overview and inside individual tickets.

*Prefer a quick video tour? [Watch the 1-minute interactive walkthrough (English voiceover)](https://github.com/user-attachments/assets/6ac4fc8b-823d-446f-b460-5f7150508c83).*

---

## For agents: Everyday ticket work

### 1. Finding tickets in the overview

![Ticket Workspace overview showing compact top navigation, grouped saved searches in the left sidebar, quick filters, and a clean ticket list](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/workspace-overview-en.png)

#### Saved-search sidebar
On the left side of the ticket list, filters are grouped into collapsible sections (such as **My tickets**, **All tickets**, **Needs attention**, and **Archive**) with live counts.

- Click any filter to switch views immediately.
- Use **Find a filter** to search long filter lists quickly.
- Collapse the sidebar with the top-right toggle, or drag its right edge to resize it (double-click the edge to reset the width). Your browser remembers your width and collapsed groups.

#### Quick search, filters, sorting, and grouping
- **Global search (`Ctrl+K` / `⌘K`):** Jump to any ticket or menu item from the compact header.
- **Search box:** The magnifying glass starts a new search across all non-deleted tickets you can see. The funnel narrows the current search across all pages. Enter `123` or `#123` to find exactly ticket 123. Other terms search the title and description. Click **×** to clear.
- **Quick filters:** Narrow the current list by status, assignee, requester, priority, or date range. Click **×** on an active filter chip to remove it, or **×** on the toolbar to clear all quick filters. When possible, quick filters and sorting refresh only the results list.
- **Entity picker:** Filter by department or entity using **Find entity**. Click **×** to show all entities you have access to.
- **Sort & Group:** Sort by any field (click again to reverse) or group tickets by status, entity, assignee, requester, priority, category, or date. Click a group heading to collapse or expand it. If your browser cannot save settings, sorting still keeps your grouping and status display. After a search reset, GLPI can apply the grouping from your current session on the first load.
- **Save your own search:** Apply your filters, click the **star** next to the search box, enter a name, and click **Save**. Your personal search appears under **My searches**. Click the star inside a row to make it your default view; click the trash icon to delete a personal search (tickets are never deleted).

#### Ticket list & quick preview
- Hover over a ticket row (or press Tab / tap on touchscreens) to preview the ticket description and key details without opening it. Press **Esc** to close the preview.
- Click a row to open the ticket. The status column defaults to **Icon and text**. Use **Status display** to show just the text, just the icon or, when available, the icon before the subject. Your saved preference takes precedence.
- Use the footer at the bottom to change how many tickets appear per page or jump between pages.

---

#### Quick actions in the ticket list

The bar applies to all selected tickets. The **…** menu in a row and the field pencil affect that ticket only. Menus sort actions alphabetically within each group. By default, transfer and trash are on the bar and internal notes are under **…**. Saved layouts are preserved. To use **Mark as spam**, enable spam protection and move the action to the bar in the ticket overview settings. It also appears in the row menu for authorized users. Check ticket IDs before confirming.

- **Assign to me** assigns the ticket to you if GLPI allows it. Existing assignments are kept. Reload if another person changed the ticket first.

Click a thumbnail to enlarge it. Drag actions between groups or use the placement menu and arrows. Alphabetical sorting applies within each group. The preview shows the new action bar.

![Two selected tickets and the separate menu for ticket 7](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/quick-actions-en.png)

Superpowers checks each ticket for self-assignment, private notes and entity transfers. Transfers preview the resulting status and retained assignments. Check unconfirmed changes before retrying. GLPI reports the results of other actions. The preview also warns if the ticket will lose its category.

Under **Ticket Workspace → Ticket overview**, administrators can enable the bar, row menu and field editing separately, restrict profiles and reorder, move or hide actions. All three options default to off. GLPI permissions and transfer restrictions still apply.

### 2. Working inside a ticket

Each heading shows the entry type, date and time, then the author. Icons and text distinguish incoming and outgoing email. Hover over an address to see its source. With Workspace ticket details enabled, Superpowers stores the From address of each newly imported email until the entry or ticket is purged. This address is not proof of identity. Requester refers to the current ticket requester; Email indicates a profile address. Older replies without attribution keep an unknown sender.

The **Unread** and **Reply required** sidebar views cover all tickets you can see in the selected entities. Quick filters narrow the current search across all pages. A missing count does not mean zero results.

- When you open a ticket and the latest relevant message becomes visible in the active tab, it is marked read for you. Use the envelope to mark it unread again. Previewing a ticket, claiming it or reloading the page does not mark it read. Opening it again can mark it read. Personal read filters require access to the customized ticket details. A new public message from another recognized participant marks it unread again. Only user, ticket and event IDs are stored, not message content.
- **Reply required** shows open initial requests and customer replies that need a response. **No public reply yet** narrows these to tickets that have never had a public team reply. Anonymous automated entries and internal notes do not count. The initial request counts when its creator is a requester. The filter recognizes requesters as customers, and assigned individuals or confirmed Ticketmailer deliveries as team replies. Ambiguous roles, unknown authors and private notes do not count as customer replies. Roles reflect current assignments. Automation using a personal account cannot always be distinguished.
- **Unread customer replies** includes open tickets with a customer reply you have not read, even if the team has replied since then.
- **Waiting for a reply** requires Pending status and a team reply as the last public followup. **Due today** checks the resolution deadline. Task filters use the scheduled start of your own open tasks instead. A notice flags customer replies since the task was last changed.
- Under **Ticket options → Ticket display**, **Compact** reduces spacing, **Large** enlarges message text and field labels and **Standard** restores the original view. When remembering preferences is enabled, your browser keeps this choice per user. Under **Ticket details**, administrators can enter one HTTPS handbook link each for English, French, German, Italian, Brazilian Portuguese and Spanish. The quick guide uses the link for your GLPI language, or the English link if configured and no matching link is available.

Use **Ticket options** at the top right for ticket views, related items and help. The three-dot menu at the bottom contains ticket actions.

Under **Ticket options → View and help → Getting started**, choose a topic or use **Next** to read six short tips. **Close** or **Esc** ends the guide. You can reopen it at any time.

**Follow up later:** Open a task and choose **Schedule a date**. Shortcuts set the start to 3 pm today (before 3 pm only) or 9 am tomorrow, in three days, one or two weeks, or one month. If the day does not exist next month, the last day of that month is used. Check the date, time, duration and assignee before saving. You can also enter a custom date. **Remove schedule** keeps the task. Completed tasks disappear from the open task list.

**Unsent text:** Ticketmailer keeps email and internal note text separate when switching modes or hiding the editor while the ticket view stays open. **Discard changes** affects both texts. There is no recovery after changing tickets, reloading, closing the tab or a crash. Nothing is sent automatically.

![Ticket Workspace detail view with the slide-out Worklist open on the left, clean conversation timeline in the center, and Details sidebar on the right](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/workspace-worklist-en.png)

#### Step through tickets with the Worklist
Open a ticket from the overview and click **Worklist** in the top-left header.

- When the Worklist is available, it replaces the paging arrows. Choose **Tickets** to return to the full overview. The **Open tasks** card replaces the extra list icon while visible.
- Use the pin to detach a reply, private note, task or document form from the bottom. It then scrolls with the timeline. Click again to pin it.
- Timeline filters show **Active** items first, followed by **Inactive** items, sorted alphabetically within each group. **…** groups additional ticket actions.
- For a task, use **Status afterwards** to choose whether to set the ticket to **Waiting**. In supported browsers, choose **Screenshot** and select a source to attach a capture to a reply, private note or task. Check the contents before sharing.
- The Worklist shows up to 100 tickets from your current results page so you can move to the next ticket without going back to the list.
- Search by ticket number or title, filter by status, assignment, or high priority, and sort or group right inside the drawer. The search respects active filters and only searches the current results page. Typing opens the results section. Clearing the search restores its previous expanded or collapsed state. If nothing matches, **Search in ticket overview** opens a new search for the same term in a new tab, leaving your draft in the original tab.
- **Recently opened** lists up to ten tickets you opened during this session. Searches and filters do not change this list. While it is expanded, its tickets are not repeated in the results. If you see **All matches are listed above**, look for the matching tickets in that list.
- **Before switching tickets:** Ticketmailer does not save persistent drafts. Open the next ticket in a new tab if you need to finish writing later.

#### Editing ticket details
- Click the **ticket title** to edit it inline (**Enter** saves, **Esc** cancels).
- Toggle the right-hand **Details** sidebar from the top-right header, or drag its edge to resize.
- **Auto-save:** Changes to ticket fields (like status, priority, category, or people) save automatically — watch the confirmation in the header. Replies, internal notes, tasks, documents, and solutions are only saved when you click their save/send button.
- Technical change logs are hidden by default to keep the conversation clean. Show them anytime under **Timeline filter → History**.

#### Replies, tasks, documents, and transfers
- **Reply & Internal note:** Compose emails or private notes directly below the timeline. Use **−** to minimize and **×** to discard. See the [Email & Internal Notes guide](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-EN).
- **Task:** New tasks are private by default. Add a description and optionally choose **Schedule a date** for a start time and duration. Click any row in **Open tasks** to edit it.
- **Document:** Drag and drop a file into the upload area, choose visibility/category, and click **Add document**.
- **Transfer ticket (if enabled for you):** Click **Entity** in the Details sidebar, pick a destination entity, optionally add a private handover note, and confirm. The preview shows how many assignments will remain and the resulting status. Assignees must be allowed to take tickets in both entities. Groups must be assignable in the destination. The status stays the same unless no assignments remain, in which case it becomes **New**.

---

**Forwarded emails:** Enable suggestions in Ticket details (off by default). With a clear forwarded header, authorized agents can ignore the address or confirm it as an additional requester. Text is not proof of identity. Check the address and history first: notifications are enabled and a linked account may gain access. Without a unique, readable and eligible account, only the email address is added. Existing requesters stay in place.

**Transfers:** Star destinations to pin them. With preference storage enabled, this browser remembers favorites and the last five successful destinations per user. Only currently available destinations appear, once each. Preview is still required.

## For administrators

Open **Setup → Plugins → GLPI Superpowers**, click the **Ticket Workspace** tile, configure the tabs below, and enable the module switch. Reload open pages after changes.

### Access & views
- **Ticket overview** and **Ticket details** are configured independently. Choose **Ticket Workspace** or **GLPI standard** per tab and assign eligible central profiles (ticket read access is still enforced by GLPI).
- Switching back to **GLPI standard** or turning off the module preserves all search groups, presets, and profile assignments.
- Configure the compact top navigation bar, shortcuts, logo, and agent start page under [Navigation & Appearance](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-EN#configure-modules).

### Overview sidebar & standard filters
- Under **Ticket overview → Sidebar**, configure compact layout, tabs, live counts, filter-search threshold (default: 8 entries), and per-browser memory for width/visibility.
- **Show mini dashboard** toggles GLPI’s colored status bar above the ticket list (this updates GLPI’s system default; personal user preferences still take precedence). Turning it on activates Ticket Workspace even when both ticket views use GLPI defaults. Turning off the last feature requires confirmation. The module switch on the overview leaves the dashboard unchanged.
- **Search filters:** Toggle any of the four preset groups or 26 built-in presets on or off (13 are enabled initially; *Closed* starts off). Drag handles (or use `Alt + ↑/↓`) to reorder entries within a group.
- **Shared GLPI searches:** Drag or use **+** to assign shared GLPI saved ticket searches into preset or custom groups. **×** removes only the group assignment.
  - **Warning:** Under **Manage shared GLPI searches**, **Delete permanently** removes the shared search and its alerts for all users (requires purge permission; tickets remain untouched).
  - Alternatively, edit **Search filters (JSON)** directly. Valid changes are saved automatically. Each search ID may belong to one group:

    ```json
    {"groups":[{"label":"Support","ids":[101,102]}]}
    ```

### Ticket details & controlled transfer
- Under **Ticket Workspace → Ticket details**, toggle the worklist, timeline layout, private-by-default tasks, action bar layout (direct button, **…** menu, or hidden), and field group order/visibility. Required fields and validation errors always remain accessible.
- **Ticket transfer:** No profiles are authorized by default. Explicitly select central profiles allowed to transfer open tickets to entities outside their own read scope. This grants no extra read access to destination entities. Review linked assets, contracts, suppliers, OLAs, or SLAs before authorizing cross-entity transfers.
