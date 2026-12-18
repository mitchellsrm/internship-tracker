# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: a Python 3 standard-library local server (`start.py`) serving one vanilla HTML/CSS/JS app with no build step and no external requests. Chosen so anyone with Python can run it with no installs, and so nothing leaves the computer except the AI calls the user starts.

## Users

University students (the first tester studies electrical and software engineering) looking for summer internships or placements. They arrive from a GitHub link a friend sent, often with low patience for setup, on their own laptop (Mac, Windows or Linux), usually in the evening between other work. Some are confident with Terminal; many are not. They return to the tracker several times a week through the application season to update stages and check deadlines.

## Product Purpose

Turns a CV and a few answers into a verified list of internships the student is eligible for, a tailored, fact-checked one-page CV for each role they pick, and a tracker for every application. Success: a first-time user reaches a tracker full of real, open, correctly linked roles in one sitting, and keeps using it until they have an offer.

## Positioning

Free forever, runs on the student's own computer, collects no data, and checks the AI's work instead of trusting it: every link is opened, every CV line is traced to the student's own evidence. (From the maintainer's brief, 18 Dec 2026: "for good, for free, forever, without data extraction".)

## Operating Context

The student uses it alongside a free AI account (Gemini API key from Google AI Studio for the automatic path, or any AI chat for copy-paste), job boards and employer application systems, their CV PDF, and email for application updates. Sessions are interrupted: AI rate limits can pause a run for hours, so every step must resume where it stopped.

## Capabilities and Constraints

- Setup questions (degree, year, graduation, right to work, places, role kinds, dates), CV upload with local redaction of name and contact details, Connect Gemini guide with a key test, evidence check, multi-round web search, local link checking, role picking, tailored CV PDFs with a local fact check, optional cover letter drafts and interview prep gaps, tracker with stages and notes, "find more roles" merge.
- No ethics flags in the shipped version (maintainer's decision, 18 Dec 2026).
- Identical UI on every operating system; only the boot lines in the README differ.
- No accounts except the user's own Google sign-in for the free key. No analytics, no fonts or scripts from CDNs.
- Terminology: "role" (one internship advert), "stage" (where an application is), "tracker", "evidence" (facts the student confirmed), "tailored CV".

## Brand Commitments

Name: Internship Tracker (repository `internship-tracker`). Open source, forks welcome. Voice: plain, direct British English; never hype; no em dashes.

## Evidence on Hand

No real users, testimonials or benchmarks yet. Demo data must be labelled as made up. The existing kit (`internship-bank-kit`) provides schemas, prompts and the CV checker rules.

## Product Principles

1. Check, don't trust: anything the AI produces is verified on the student's machine before it is shown as fact.
2. Nothing leaves the computer without the student starting it, and personal details never leave at all.
3. Every step survives an interruption and says what happens next.
4. Plain words for people who have never done this before.

## Accessibility & Inclusion

WCAG 2.2 AA minimum, keyboard-complete, reduced motion respected, and the maintainer's human-centred design principles (kept outside this repository) followed to the letter: consistency, visibility of status, recognition over recall, error prevention and recovery, plain language, minimum 16px text and 24px targets, and never colour alone.
