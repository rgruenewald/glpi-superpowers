# Knowledge Base

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-DE) · [Administrator guide](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-EN)

The **Knowledge Base** module makes articles and FAQs easier to read without changing any stored text, editing workflow, or permissions.

## For readers

The start page adds search and shortcuts above the existing Home article. **My favorites** uses GLPI favorites. **Recently opened** lists up to six articles visited in this tab if loaded in the current article tree. Empty lists are omitted. Use **Article tree** to show or hide GLPI navigation.

Type in the search box above the article. Search uses GLPI results and previews a text excerpt. Use the arrow keys to select a result and press Enter or choose **Open article**. **Back to results** repeats the previous query. Esc closes search. To return to results, the browser remembers the query and article ID in the tab, not article text. Recent items and return navigation may be unavailable if browser storage is blocked.

Click an unlinked image or choose **Enlarge image** below the text. Esc closes the image. Expand empty document and linked item sections as needed.

- When an article already starts with a main heading (`H1`), the duplicate native GLPI title above it is hidden automatically. If the article has no leading heading, the standard title stays visible.
- Last-updated details and author links move neatly below the article text so the content stays front and center.
- Editing, article content, and access permissions remain completely unchanged.

## For administrators

1. Open **Setup → Plugins → GLPI Superpowers** with configuration update permission.
2. Open the **Knowledge base** tile, choose the **Superpowers** article view, and select the profiles that should use it.
3. Turn on the **Knowledge base** module switch and reload open article or FAQ pages.

Switching back to **GLPI standard** or turning off the module restores the original layout immediately while preserving profile selections and all articles.
