<!-- markdownlint-disable MD013 -->

# User Guide: Email & Internal Notes (Ticketmailer)

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Benutzerhandbuch-DE) · [Ticket Workspace](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-EN) · [Troubleshooting](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-EN)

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

## Post publicly without email

If enabled, open **Answer** on an existing ticket. Clear **To**, **CC** and **BCC**. Turn off **Include history** and **Send without the ticket ID**. Deselect all files under **Ticket files**. You can upload new files if permitted, but cannot include embedded images or files from history. Check the status, then choose **Post publicly without email**. With **Solved**, choose **Save public solution without email** instead. This records a solution, not a second reply.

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

Next to the subject field you will see a small tag like **`[GLPI #123]`**. Keep this tag in place so that when the customer replies, their email is automatically matched back to this ticket.

Only turn on **Sending options → Send without the ticket ID** if you intentionally want to start a separate email thread. **Replies to that message may open a new ticket.**

### Using templates and knowledge base articles

Click **Templates** or **Knowledge base** to look up standard answers, solution templates, or help articles. Selecting an entry copies its text to your clipboard so you can paste it exactly where your cursor is — it will not overwrite what you already wrote or change the ticket status.

---

## 2. Attaching files and ticket history

### Adding new files or screenshots

- Click **Attach files** or drag and drop files into the upload area.
- To insert an image directly into the text, paste a screenshot or use the editor’s image button.
- After sending, uploaded files are automatically saved on the ticket so you or a colleague can reuse them in later replies.

### Reusing files already on the ticket

Click **Ticket files** to attach files that were already uploaded to this ticket or its public replies. Files from private internal notes are **never** shown here and cannot be sent to customers by mistake.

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
- **Solved:** Sends your email and marks the ticket as solved in one step.

If someone else updated the ticket status while you were typing, GLPI will ask you to reload first so you do not overwrite their change.

---

## 5. Warning about GLPI’s own mailbox

If one of your recipients matches an email address that GLPI uses to receive incoming tickets, you will see a warning. Sending to that address can cause your own reply to loop back into GLPI.

1. Double-check the address and remove it if it was added by mistake.
2. Only confirm the override and send if you genuinely intend to email that address.

---

## 6. Checking whether your email was sent

Click **Send** once and wait for the confirmation. Your email is sent immediately — there is no automatic retry in the background.

If you are ever unsure whether a message went out, open the ticket’s **Email delivery log** tab:

| Result | What it means | What to do |
| --- | --- | --- |
| **Sent and recorded** | Your email was handed to the mail server and added to the ticket timeline. | Nothing else to do. |
| **Failed** | The email could not be sent. | Check the error message or ask your administrator for help. |
| **Incomplete** (Sent, but missing from ticket) | **Your email was already sent**, but saving it to the ticket timeline failed. | **Do not click Send again**, or the customer will receive the email twice. Ask your administrator to check the ticket. |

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
