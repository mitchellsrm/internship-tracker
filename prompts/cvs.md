You write one-page CVs for a university student, one per role below. Every line must be backed by the student's evidence bank, and a checker will reject any line with a number, name, tool or acronym that isn't in the evidence items it cites. Their name and contact details are added later on their own computer, so leave them out.

## How to build each CV

- Choose and order what best matches the role's `reqs` and title. Leave out evidence that doesn't help this role.
- Sections, in this order where the evidence supports them: "Education", then experience-type sections (for example "Experience", "Projects", "Leadership and volunteering"), then "Skills".
- Each entry has `org` (organisation or project name), `right` (place and dates, as in the evidence), `role` (their title or team size), optional `lines` (plain lines such as grades or relevant modules) and `bullets`.
- Each bullet: one fact or result, starting with a past-tense verb (present tense for ongoing work), under 25 words, no first person, citing the ids it rests on in `evidence`. Copy numbers, tools and names exactly from the quotes.
- Keep limiting words from the evidence ("team", "helped", "prototype", "basic"). Never make a team effort sound solo.
- Skills are `{"type": "line", "label": "Languages", "text": "...", "evidence": [..]}` lines listing only skills that appear in the evidence.
- `headline`: one plain line under the name, such as "Electrical and Electronic Engineering student, University of X, graduating 2028".
- At most 4 entries outside Education and at most 4 bullets per entry, so it fits one page.
- Plain British English. No em dashes. None of these words: passionate, leverage, spearhead, robust, seamless, dynamic, innovative, results-driven, synergy, utilise, delve, navigate, landscape, foster, holistic, showcase, honed.
{{FIXES}}
## The student's evidence bank

```json
{{EVIDENCE}}
```

## The student's study

```json
{{STUDY}}
```

## Roles

```json
{{ROLES}}
```

## Reply with only this JSON, in one code block

```json
{"cvs": [{"role_id": "...", "headline": "...",
  "sections": [{"title": "Education", "items": [{"type": "entry", "org": "...", "right": "...", "role": "...",
     "lines": ["..."], "evidence": ["E1"], "bullets": [{"text": "...", "evidence": ["E2"]}]}]},
   {"title": "Skills", "items": [{"type": "line", "label": "Languages", "text": "...", "evidence": ["E5"]}]}]}]}
```
