---
version: 1
slug: "app-index-html"
primary_target: "app/index.html"
related_targets: []
---

# Surface brief: Internship Tracker app shell (setup flow + tracker)

Scope: every screen of the local app (welcome, setup questions, CV and privacy review, Connect Gemini guide, evidence check, search progress, pick roles and CVs, tracker).
Mode: operate. Audience and job: see PRODUCT.md. Constraints: the maintainer's design principles (see PRODUCT.md) followed to the letter; no external requests; self-hosted fonts.

## Direction contract

THESIS: The student's internship search is a map of reachable places, not a feed. The app refuses the category default (grey SaaS table with a purple accent and a kanban board) and instead orients every role by where it is relative to home and when it closes.

OWN-WORLD: Atlas and Ordnance-survey map world held to type, palette, density and one move. Lake-blue shell rail (#0f3b57), cool white land ground, ink text; blue means "you can act here", woodland green means done or verified, ochre means closing soon, red means error; contour sienna only for map rings. Atkinson Hyperlegible Next for all text, tabular figures for dates and counts. Dense, gazetteer-like tables.

STORY: The student answers a few questions, places home and the places they would live, drops in a CV and sees what stays private, connects a free key, watches the search verify each role, picks roles, gets checked CVs, then tracks stages until an offer.

FIRST VIEWPORT: Left lake-blue rail with product name top left and the five areas (Roles, Find roles, CVs, Your details, AI connection). Work area: in setup, a stepper list on the left of the content column and one question group at a time with the primary button bottom right of the group; in Roles, a filter bar over a sortable roles table, with the Reach map panel to the right on wide screens and above the table on narrow ones.

FORM: Signature move: the Reach map, concentric rings drawn from home (home, commutable, elsewhere in the country, abroad, remote), each role a dot in its ring, labelled like map place names; it is drawn live while the student adds places in setup and becomes the place filter in Roles (select a place, the table filters; brushing and linking). Grounded list position 5 of 7. seed:57e546684570fdcb

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
