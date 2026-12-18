You are helping a university student build an evidence bank: the facts a CV tailoring tool is allowed to use. The tool rejects any CV line with a number, name, tool or acronym that isn't in this bank, so accuracy matters more than anything.

Their CV text is below. Their name and contact details have been replaced with [name], [email], [phone] and [link] for privacy. Leave those placeholders out of everything you write.

## Your job

1. Split the CV into evidence items: one fact per item, each a quote copied word for word from the CV text. Never reword, merge or tidy a quote. Keep every number, tool and name exactly as written.
2. Write up to 6 short questions that would let the student back up stronger CV lines: missing numbers (how many users, people, hours, marks), what they personally did in a team effort, tools they used but didn't name, and results. Ask only what the CV leaves out. Each question fits on one line and has a short example answer.

## Rules

- `quote` must appear in the CV text exactly. If you can't quote it, leave it out.
- `where` is the CV section the quote comes from, in a few words, like "Education" or "Project: line-following robot".
- Ids run E1, E2, E3 and so on.
- Plain British English. No em dashes.

## Reply with only this JSON, in one code block

```json
{"items": [{"id": "E1", "where": "Education", "quote": "..."}],
 "questions": [{"id": "Q1", "about": "E4", "question": "...", "example": "..."}]}
```

## CV text

{{CV_TEXT}}
