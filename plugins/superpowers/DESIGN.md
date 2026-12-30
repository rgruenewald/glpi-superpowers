# GLPI Superpowers UI contract

Superpowers is a compact workspace, not a second application shell. Keep the
existing blue-grey tile edges, warm accents, Tabler icons and GLPI typography.
Use light catching an edge to separate a panel from the page. A person reading
a ticket, checking recipients or comparing rows must never read through glass.
These rules apply equally to Twig, PHP output, JS-created nodes and CSS.

## Use the existing surface layer

Use the scoped roles in [tiles.css](public/css/tiles.css) on settings, workspace,
preferences, spam management and log surfaces. Use the existing asset hooks,
not global imports or a new framework. Tokens belong on a plugin root, including
top-layer elements appended to body. Never use global body, card, button or
root overrides for a plugin feature. Do not copy tokens into user content.

| Role | Value and use |
| --- | --- |
| Text | Inherit GLPI family and body size. Use Tabler body text on surface, secondary for nonessential context only. |
| Hierarchy | Page 1.25rem, section/dialog `--sp-heading` 1.125rem, subgroup 1rem, weight 600, line height 1.3–1.5. Use real heading levels. |
| Dense text | `--sp-caption` .8125rem for metadata, .75rem minimum for short badges. Wrap long translated names. Never shrink instructions to fit. |
| Rhythm | 4px base at default zoom. `--sp-gap` .5rem for related controls, `--sp-inset` .75rem for inner padding, `--sp-section` 1rem between groups, 1.5rem between tasks. Keep tested dense geometry such as search-tree gutters. |
| Shape | `--sp-control` 8px, `--sp-menu` 12px, `--sp-surface` 16px. Pills for states/switches; circles for avatars and indicators. Do not round every row. |
| Depth | Solid `--sp-paper` by default. One inset rim on outer tiles; `--sp-float` only on transient surfaces. Do not nest decorative tiles. |

## Choose the component by task

- **Settings and policies:** keep the header and tabs outside the tiles. Group
  related controls under one legend with help near the input. Preserve the
  separate switch and stretched link on the module grid. The keyboard must
  reach both. Show unsaved, saving, saved and failed states in text; keep the
  retry action reachable. Reuse the same surface for no-JS confirmations.
  Use native radios for saved choices and a named group of pressed buttons
  for preview modes. Wrap labels within the control, including palette names.
- **Ticket lists, quick actions and detail:** preserve row density, resize rails,
  selected rows, sticky action columns and sidebar boundaries. Tables may scroll
  locally. Do not transform, filter or clip ancestors of sticky/fixed elements.
  Keep native controls and user-authored text intact. Show status and private
  notes with icons or text as well as color.
- **Mail and notifications:** keep the mail panel, editor, attachments, warnings,
  log outcomes and preference matrix opaque. Use warm ink/paper for private
  notes and blue for mail, with distinct dark pairs. Keep BCC visibility,
  error details and send locking. Do not couple queue preferences to delivery.
- **Dialogs:** use a named native dialog with a visible title, a safe initial
  focus target, a cancel path and focus return. Register its class in the
  shared dialog group, not a generic dialog selector. Limit width and height,
  scroll inside, wrap actions, and dim the background without blurring the page.
- **Floating controls:** small entity, action and workspace popovers may use
  94% surface color and 12px blur only when supported and contrast/transparency
  preferences allow. Start with opaque paper. No blur on tables, forms, files,
  dialogs or moving lists. No persistent compositing hints or animated blur.
- **Independent entry points:** knowledge, navigation, branding and standalone
  compose must work without tiles.css. Match roles with local equivalents or
  fallbacks; do not activate another module. Preserve chosen logos, palettes,
  native search and editor semantics. Marketplace links, timeline actions and
  timing summaries embedded in GLPI use native controls and utilities.

## Interaction and acceptance

Use the configured GLPI primary color for the main action. Keep secondary
and destructive actions distinct. Provide visible hover, keyboard focus (2px
outline), selected, disabled, busy and invalid states where applicable. Never
make hover or color the only cue. Name icon buttons; hide purely decorative
icons from assistive technology. Target 32px controls, at least 24px or
sufficient separation for dense actions. Aim for WCAG AA: 4.5:1 normal text,
3:1 large text and meaningful control boundaries. Respect forced colors and
reduced motion. Keep optional state transitions short (120ms), without layout
movement. Retain native visibility, authorization and focus management.

For track switches, keep the thumb on the left when off and the right when
on. Use a light neutral track with a dark thumb off, a darkened GLPI primary
with a white thumb on, and a body-text edge in both states. Never assume the
primary contrasts with white: Auror is amber. Measure enabled controls at
3:1 or better for thumb against track, edge against adjacent surface and off
versus on tracks. Preserve native checkbox behavior and system colors.

Check GLPI’s actual dark palette (`data-glpi-theme-dark="1"`), not just the
Bootstrap `data-bs-theme` attribute. Verify the computed background of open
menus: a tile gradient must not mask the translucent fill.

Check the real interaction with synthetic content in light and dark themes,
at narrow (320–390px) and desktop widths and increased zoom. Include long
translations, keyboard traversal, menu dismissal, no-data and failure states.
Compare scroll widths and focus visibility, not screenshots alone. Confirm a
native control outside the feature stays unchanged. Run the repository UI and
performance checks; extend [design.test.js](tests/design.test.js) for new
shared roles. A fixture is not a substitute for checking integration in GLPI.
