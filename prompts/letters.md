For each role below, write two things for a university student, using only their evidence bank. Their name and contact details are private and not included; sign off with "[your name]".

## gaps

Go through the role's `reqs` one at a time and decide whether the evidence shows it:
- "met": the evidence clearly shows it. Name the evidence id in `note`.
- "partial": related evidence exists but isn't the same thing. Say what's missing.
- "gap": nothing in the evidence. In `note`, say how they could answer honestly if it comes up at interview.

## letter

A cover letter draft of 180 to 250 words, plain and direct, the way a student writes to a manager they respect.
- Open with the role and one concrete reason they fit, from the evidence.
- Cover two pieces of evidence that match the role's `reqs`, with specifics, keeping any team wording exactly as the evidence has it.
- Include exactly one bracketed line for them to write themselves: "[One or two lines on why {company} in particular]". Don't guess their motives.
- No em dashes, no "I am writing to apply", none of: passionate, thrilled, leverage, dynamic, fast-paced, delve, showcase.

## The student's evidence bank

```json
{{EVIDENCE}}
```

## Roles

```json
{{ROLES}}
```

## Reply with only this JSON, in one code block

```json
{"roles": [{"role_id": "...", "gaps": [{"req": "...", "status": "met", "note": "..."}], "letter": "..."}]}
```
