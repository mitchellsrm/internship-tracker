## 2026-12-18 · Visual direction is the atlas world with the Reach map as signature move
- Decided by: default (the maintainer asked for no further plans and to proceed on assumptions, 18 Dec)
- Why: Impeccable concept-seed (degraded, no challengers: impeccable.style is blocked by the session network) assigned grounded candidate 5 of 7; place relative to home is a core truth of the product (home-first search)
- Rejected: timetable, post office, orienteering route card, lab logbook, league table, flight strips (other grounded candidates; the roll assigned 5)
- Rests on: concept-seed output, seed:57e546684570fdcb

## 2026-12-18 · Decision page not served
- Decided by: default
- Why: the page would run inside the cloud container, which the maintainer cannot open from their computer; they asked not to be stopped for permissions or choices
- Rejected: structured question card (he asked to proceed on assumptions)
- Rests on: the maintainer's message, 18 Dec

## 2026-12-18 · Typeface is Atkinson Hyperlegible Next
- Decided by: default
- Why: designed by the Braille Institute for legibility at low vision; fits the inclusion principle and a map's need for clear labels; self-hosted under the SIL Open Font License
- Rejected: system stack (no control over figures across Mac and Windows; the UI must look identical everywhere)
- Rests on: PRODUCT.md, Accessibility & Inclusion; the maintainer: "his or anyone in the worlds ui to end up the exact same as mine"

## 2026-12-18 · Finish review applied
- Decided by: default
- Why: an independent finish review against the direction contract found 15 material fixes (map put commutable places in the wrong ring, map too small to read, closing-soon by colour alone, map stacked above the table at 1280, inconsistent ring names, internal fact ids shown, phone layout). All 15 were applied and the full browser test (50 checks, axe WCAG 2.2 AA) passes after them
- Rejected: shipping without the review (the FINISH clause makes an unreviewed build unfinished)
- Rests on: finish reviewer report, 18 Dec; tests/e2e.js

## 2026-12-18 · CV preview drawn with the bundled pdf.js
- Decided by: default
- Why: the browser's own PDF viewer differs between Safari, Chrome, Firefox and Edge, and headless browsers show nothing; drawing page one to a canvas looks the same everywhere
- Rejected: an iframe of the PDF
- Rests on: the maintainer: "i want his or anyone in the worlds ui to end up the exact same as mine"
