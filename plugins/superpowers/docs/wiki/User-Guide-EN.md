<!-- markdownlint-disable MD013 -->

# User Guide: Email & Internal Notes (Ticketmailer)

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Ticket Workspace](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-EN) · [Troubleshooting](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-EN)

[Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Benutzerhandbuch-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-PT-BR)

With **Ticketmailer**, you can reply to customers by email, start a new email conversation, or write an internal note for your team — all without leaving GLPI.

> **Good to know:** Which buttons and options you see depends on your permissions and how your administrator configured GLPI Superpowers.

## Quick start: Reply to a ticket

1. Open a ticket and click **Reply** (or **Email reply** / **Answer**).
2. Check the recipients (**To**, **CC**, **BCC**) and the **Subject**.
3. Write your message and attach any files your recipient needs.
4. Check **Status afterwards** (for example, keep the current status, set to **Waiting**, or mark as **Solved**).
5. Click **Send** once. Your sent email appears right in the ticket conversation.

> **Important about BCC:** People in **BCC** are hidden from the recipient’s email, **but everyone in your organization who can open this ticket can still see the full BCC list** in the ticket timeline and delivery log. Do not use BCC for addresses that must stay hidden from colleagues with ticket access.

---

## Mark as spam

In Ticketmailer or the optional Workspace quick action, check each ticket and sender. Both available choices start selected. Uncheck either to move only this ticket to trash or block only the exact sender across all filtered receivers. Confirm explicitly. Other tickets do not change. Check the incoming From address before confirming. For forwarded mail this is the forwarding address, not one quoted in the body.

Select up to 50 tickets at a time.

Filter by name. Links open users and entities when permitted. Quarantine shows the subject and deletion date. Text preview does not load images or attachments or release the message. Large or damaged messages may have no preview.

Click a column title to sort. Use the funnel icons to combine filters. Reset clears all filters on the tab.

![Mark as spam](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/spam-mark-en.png)

Under **Assistance → Spam protection**, agents can add or remove any address block. Search by address or domain, filter by agent, entity or date and check hits, history and removed blocks. Unblocking affects future mail only. Blocked mail creates no ticket or automatic reply. With access to the entity and all its tickets, release an email once. GLPI applies receiver rules and creates a ticket or appends an authorized reply to an open ticket. Unsafe matches remain in quarantine. The block stays in place. GLPI attachment limits still apply.

## Post publicly without email

If **Public reply without email** is enabled, open **Answer** and choose **Email** (default) or **Ticket only**. Both share the text and new uploads. Recipients, subject, sending options, history and selected ticket files apply only to email and are retained when you switch back. Remove embedded images before posting. Check the status, then choose **Post publicly without email**. With **Solved**, choose **Save public solution without email** instead. This records a solution, not a second reply.

The text is **visible to ticket readers**. No email or delivery log is created. For private information, use **Internal note**. **Send** still requires a recipient. If interrupted, check the ticket before trying again.

## 1. Writing an email reply

Clicking **Reply** opens the email editor directly inside the ticket so you can read the conversation while writing.

![Ticketmailer email composer docked inside a GLPI ticket showing To, CC, BCC, subject tag, rich-text editor, attachments, templates, and Status afterwards](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-reply-en.png)

- Need more room? Drag the divider or use **−** to minimize the editor while you check something else on the same ticket page.
- Click **×** (or **Discard changes**) to clear your unfinished message after confirmation.
- **Note:** Unsent messages are not saved as drafts. If you reload or leave the page before sending, your typed text will be lost.

### Choosing recipients

- **To** is automatically filled with the ticket’s requesters.
- **CC** is automatically filled with the ticket’s observers.
- Assigned technicians are **not** added automatically.
- Click **+ CC** or **+ BCC** if you need to add more recipients.

You can enter up to **50 recipients** in total (To, CC, and BCC combined):

- **Colleagues and GLPI users:** Type at least two letters of a name, login, or email address and pick from the suggestions.
- **External people:** Type or paste any email address directly. You can separate multiple addresses with commas, semicolons, or new lines.
- Click the **×** on any address chip to remove it.

If an address has a typo, GLPI will highlight it and ask you to fix it before sending — nothing is silently dropped.

### Subject and keeping replies in the right ticket

Next to the subject field you will see a small tag like **`[GLPI #123]`**. The tag helps GLPI’s mail collector match incoming replies to this ticket. Ticketmailer itself does not fetch incoming mail.

Only turn on **Sending options → Send without the ticket ID** if you intentionally want to start a separate email thread. **Replies to that message may open a new ticket.**

### Using templates and knowledge base articles

Place the cursor in your reply or private note and open **Templates & knowledge**. **All** searches answer templates, solution templates and knowledge base articles together. Without a search term, GLPI suggests articles based on the ticket title. With only one available source, no filter is needed. A plus sign after a result count means you can load more results.

Filtering keeps your search term. Click a result or use the arrow keys to preview it. **Esc** closes the picker without changes. Only **Insert** adds text at the cursor. It does not change the ticket status. Check that the content is suitable for the recipient before sending.

Results are grouped by source. The preview shows the entity when GLPI supplies it. Templates with identical names also show it in the list.

**Creating content:** **+ New** lists only permitted actions. A single action opens its form directly. For templates, select the entity and enter a title and text. The ticket entity is preselected when possible. **Save** just creates the template. **Save and insert** also inserts it at the cursor. Neither action changes status or sends a message.

Choose **From current reply** or **From current private note** to start with your draft. This option is hidden for empty drafts. If you highlighted a passage before opening the picker, choose a template or article type under **Selection**, **Entire reply** or **Entire private note**. Private notes require confirmation. Review the plain text and remove confidential and personal details. **Save** creates the template without inserting the text again. **Back to search** returns to the previous results.

**Knowledge articles** are saved without an audience and not as FAQs. Use **Open article** to manage visibility in GLPI. Depending on permissions, the preview lets you edit the article in a new tab or **Report an error** by saving an article comment. Readers with comment access can see it. This does not open a ticket or guarantee a notification.

---

## 2. Attaching files and ticket history

New uploads belong to this reply only. Once 24 hours have passed since you opened the reply, the next cleanup removes unused uploads. Sent attachments remain available.

The preview and outgoing email omit automatically marked copies of history from earlier replies. Manual quotes, older unmarked text and the full messages on the ticket are preserved.

### Adding new files or screenshots

- Click **Attach files** or drag and drop files into the upload area.
- To insert an image directly into the text, paste a screenshot or use the editor’s image button.
- After sending, uploaded files are automatically saved on the ticket so you or a colleague can reuse them in later replies.

### Reusing files already on the ticket

Hover over a plain text file or supported image in **Ticket files** or focus it with the keyboard to preview it. Select the files and press **Esc** to close the picker.

Use **Ticket files** to attach files that were already uploaded to this ticket or its public replies. Files from private internal notes are **never** shown here and cannot be sent to customers by mistake.

### Including the previous conversation

Turn on **Include history** if you want the earlier public conversation quoted below your message.

- Private internal notes and their attachments are **never** included.
- Still review the conversation quickly before turning this on, in case an earlier public reply contains details you do not want to share with new recipients.

---

## 3. Writing an internal note

Want to leave a note that only your team can see? Click **Internal note** at the bottom of the ticket (or switch to **Internal note** in the editor).

![Internal note editor docked inside a GLPI ticket showing the privacy notice and Add internal note button](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-note-en.png)

- Internal notes have **no email recipient fields** and are **never sent to customers**.
- A yellow banner reminds you that only authorized users can see the note.
- You can switch back and forth between **Email** and **Internal note** while the ticket stays open — both texts stay separate.
- Click **Add internal note** to save it to the timeline.

> **Note:** Internal notes use GLPI’s normal private-note rules. Depending on your company’s GLPI settings, colleagues who watch the ticket may still receive a standard GLPI notification about your note.

---

## 4. Choosing the ticket status

Before clicking **Send** (or **Add internal note**), check **Status afterwards**:

- **Current status / Unchanged:** Keeps the ticket in its current status.
- **Waiting:** Useful when you are waiting for the customer to reply (your administrator may preselect this for emails).
- **In progress:** Moves the ticket to active work (when available for your permissions).
- **Solved:** For email, Ticketmailer saves the solution only after sending the message and recording it in the timeline. If GLPI reports a failed status change, check and correct the ticket status separately. **Do not resend the email.**

If someone else updated the ticket status while you were typing, GLPI will ask you to reload first so you do not overwrite their change.

---

## 5. Warning about GLPI’s own mailbox

Ticketmailer warns you when a recipient matches the email address used to sign in to an active GLPI mail collector. A message to that mailbox can loop back into GLPI. This check cannot detect aliases, forwarding or mailboxes with non-email logins.

1. Double-check the address and remove it if it was added by mistake.
2. Only confirm the override and send if you genuinely intend to email that address.

---

## 6. Checking whether your email was sent

Click **Send** once and wait for the confirmation. Your email is sent immediately — there is no automatic retry in the background.

If you are ever unsure whether a message went out, open the ticket’s **Email delivery log** tab:

| Result | What it means | What to do |
| --- | --- | --- |
| **Unconfirmed** | Delivery is not confirmed. | Check with your administrator before trying again. |
| **Sent / Recorded** | Your email was handed to the mail server and added to the ticket timeline. | If a status warning appeared, check the ticket status separately. |
| **Failed** | The email could not be sent. | Check the error message or ask your administrator for help. |
| **Sent / Pending** or **Sent / Failed** | The mail server accepted your message, but the timeline entry is still pending or incomplete. | **Do not click Send again**, or the customer will receive the email twice. Ask your administrator to check the ticket. |

---

## 7. Starting a brand-new email (without a ticket)

Need to email someone first and create a ticket at the same time?

![New email page in GLPI showing sender entity selection, To/CC/BCC fields, subject, rich-text editor, and attachment upload](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-new-email-en.png)

1. Click **New email** in the top navigation bar (or **Assistance → New email**). *(If your administrator enabled **Ticketmailer only**, simply click **Create ticket**.)*
2. Pick the **Sender** (the department or entity you are writing from).
3. Enter at least one recipient in **To**, write a subject and message, and attach any files.
4. Check the signature and click **Create ticket and send** once.

GLPI creates the ticket automatically, links your **To** recipients as requesters and **CC** recipients as observers, and sends your email as the first message. Click **Cancel** at any time to leave without creating a ticket.

---

## Need help?

- [Ticket Workspace guide](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-EN) — working with queues, filters, worklist, tasks, and documents
- [Agent Notifications](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-EN) — turning on personal email alerts for ticket activity
- [Troubleshooting](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-EN) — what to do if a button is missing or a send fails
- [Administrator guide](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-EN) — configuration reference for IT administrators
