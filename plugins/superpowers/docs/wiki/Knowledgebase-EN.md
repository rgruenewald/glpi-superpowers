# Knowledge Base

[Home](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Administrator guide](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-EN)

[Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-DE) · [Français](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-FR) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-PT-BR)

The **Knowledge Base** module makes articles and FAQs easier to read without changing any stored text, editing workflow, or permissions.

## For readers

The start page adds search and shortcuts above the existing Home article. **My favorites** uses GLPI favorites. **Recently opened** lists up to six articles visited in this tab if loaded in the current article tree. Empty lists are omitted. Use **Article tree** to show or hide GLPI navigation.

**Article tree** is on the far left of the toolbar. Next to it, **All articles** returns to the overview without active article filters. The three-dot **Article options** menu includes **Article management**, which opens the GLPI list with advanced search criteria. **Actions** lists available commands alphabetically. **Visibility** shows the entity and the sub-entity setting. Use **Show home article** to expand a blank landing article without attachments or sub-articles. Existing content remains visible.

The star beside the **article title** adds or removes the article from your favorites. **Share** and **Edit** appear next to it when allowed. The three-dot menu beside the title groups other commands under **Activity**, **Access and publishing** and **Management**, sorted alphabetically within each group.

Filters in the toolbar narrow the tree, shortcuts and search with previews together. The open article remains readable.

- **All**, **Internal** or **FAQ**: Internal means not marked as FAQ. The flag alone does not determine access. Only readers with access to internal articles can select the type.
- **Entity**: Open **All entities** to find an entity by name or select it in the tree. The same menu lets you include sub-entities. It appears only when several entities are active. This changes neither the active GLPI entity nor sharing permissions.
- The **Favorites only** star limits results to your GLPI favorites. A filled star indicates an active filter.

Select **All** to clear the article type. Remove entity and favorites filters with the cross below the search box. **Reset filters** clears all filters. Filters apply in this tab for the same profile and active entities.

Type in the search box above the article. The preview starts after a short pause or immediately when you select **Search**. Search uses GLPI results and previews a text excerpt. Use the arrow keys to select a result and press Enter or choose **Open article**. **Back to results** repeats the previous query. Esc closes search. To return to results, the browser remembers the query and article ID in the tab, not article text. Recent items and return navigation may be unavailable if browser storage is blocked.

Click an unlinked image or choose **Enlarge image** below the text. Esc closes the image. Expand empty document and linked item sections as needed.

- When an article already starts with a main heading (`H1`), the duplicate native GLPI title above it is hidden automatically. If the article has no leading heading, the standard title stays visible.
- Last-updated details and author links move neatly below the article text so the content stays front and center.
- Editing, article content, and access permissions remain completely unchanged.

## For administrators

In the **Superpowers** article view, these settings apply to all selected profiles in both the knowledge base and FAQs. All eight options are initially on. Switching to **GLPI standard** preserves the selection for later.

- **Start page:** Choose whether to show favorites, recently opened articles and articles to browse independently. Turning off recently opened stops Superpowers from saving article IDs for reading history in this view.
- **Search and navigation:** Enable search with previews and the article tree button independently. Search with previews replaces the sidebar search box. The toolbar article filters require search with previews. Turning previews off removes these filters and restores GLPI search in the sidebar. Turning off search term storage in the tab removes **Back to results** but keeps previews available.
- **Reading articles:** Choose whether to collapse empty documents and linked items and whether to enlarge unlinked images on click.

Reload open articles after making changes.

1. Open **Setup → Plugins → GLPI Superpowers** with configuration update permission.
2. Open the **Knowledge base** tile, choose the **Superpowers** article view, and select the profiles that should use it.
3. Turn on the **Knowledge base** module switch and reload open article or FAQ pages.

Switching back to **GLPI standard** or turning off the module restores the original layout immediately while preserving profile selections and all articles.
