# Design

The app is an atlas, not a feed: every role is placed by where it is relative to home and when it closes. Mode: operate. Rules this follows: the maintainer's human-centred design principles (summarised in `PRODUCT.md`). Product truth: `PRODUCT.md`.

## Colour

Every hue has one meaning and is used for nothing else.

| Token | Value | Meaning |
|---|---|---|
| `--rail` | #0c2f47 | The shell (lake blue) |
| `--act` / `--act-hover` | #174f74 / #0f3c5a | You can act here: buttons, links, selection, clickable map places |
| `--done` | #24613a | Done or verified |
| `--soon` | #8a5300 | Closes within 14 days |
| `--bad` | #b3261e | Error, broken link, closed |
| `--contour` | #b07a4f | Map rings only |
| `--ground` / `--paper` | #f4f7f6 / #ffffff | Land / panels |
| `--ink` / `--ink-2` | #16212b / #485662 | Text / secondary text |
| `--edge` / `--line` | #7b8a86 / #dde4e1 | Control borders (3:1 or more) / dividers |
| `--focus` | #1d74b3 | 3px focus ring |

Status is never colour alone: each tone has an icon and words, and on the map "closes soon" is a diamond, not a recoloured circle.

## Type

Atkinson Hyperlegible Next (variable, self-hosted, SIL OFL) for everything. Body 16px; small 14px is the floor for UI text; map place labels 15px, ring names 12px. Dates and counts use tabular figures. Headings balance; paragraphs use `text-wrap: pretty` with a 68ch measure.

## Space and shape

An 8px scale with a 4px half step (`--s1` 4 to `--s8` 64). Gaps between groups are always larger than gaps inside them. Controls are 6px radius and at least 40px tall (44px on phones); panels are 10px radius with one soft shadow.

## Layout

- Lake-blue rail on the left (232px) with the five areas; on phones it becomes a top bar that wraps.
- Setup: a numbered stepper beside one card holding one question group; the primary button sits bottom right of the card; Back bottom left.
- Roles: filters and a sortable table, with the Reach map in a sticky panel to the right from 1180px up. From 1360px down the place folds into the role cell. On phones the table becomes cards, the extra filters fold into "More filters", and the map folds into a summary at the end.

## The Reach map (signature)

Concentric rings drawn out from home: Home and commutable, Would move, Rest of the country, Abroad (Remote is a chip below). Places are labelled like map place names; under each label sit its roles as marks in rows: open circle (not applied), filled circle (applied), diamond (closes within 14 days, not applied). Places with roles are underlined in the action blue and are buttons with `aria-pressed`; selecting one filters the table, dims the other places, and selecting it again clears the filter. The ring names are the same words everywhere: map, ring summary, table, setup hints. The map is drawn live during setup as places are typed.

## Voice

Plain British English, second person, no em dashes, no hype. Buttons say what happens ("Make 2 CVs", "Find more roles"). Errors say what went wrong and what to do. Internal ids (fact numbers, task kinds) never reach the screen.

## Motion

Only state changes move: progress bars ease over 400ms. Everything respects `prefers-reduced-motion`.
