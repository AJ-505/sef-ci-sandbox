# Student Experience Framework — Product Structure

A data platform for Student Affairs at Pan-Atlantic University. Users are not technical. Every screen must read in plain language and answer one question at a time.

## Who uses it

- **Administration (Vice-Chancellor's office):** wants the big picture only. What is worse than usual, which issues need a decision at the top, and a monthly report.
- **Director's office:** keeps the pipeline moving. Sees every open issue, assigns it to the right officer, chases overdue work.
- **Officers:** handle specific issues. Open the platform and see "my work today", nothing else.
- **Connected forms and data sources** feed the system automatically. Connecting a source must take a few plain steps, no technical team.

## The core object: an Issue

Everything a student raises through any touchpoint (email, request, visit, form) becomes an **issue**. An issue has a subject, a student, a source, a severity, and a **layer** showing who currently owns it:

| Layer | Who | Sees |
| --- | --- | --- |
| 1 — Top administration | Vice-Chancellor's office | Issues escalated to the top, school-wide trends, monthly reports |
| 2 — Director's office | Directors | All open issues, assignment work, escalations coming up to them |
| 3 — Officer | Individual officers | Only issues assigned to them, with due dates and next steps |

An issue moves one way when stuck: officer → director → top administration. Solve it at the lowest layer possible. Resolved work flows back down with an outcome note.

## Screens

1. **Dashboard** (home). Three plain sections: "Needs attention today", "New this week", "My focus" (changes by layer). One AI-written plain-language digest of everything new.
2. **Issues**. Filterable table by layer, office, officer, severity, source, status. Each row opens a single issue page: the student context, the full touchpoint trail, the assignment history, and actions (assign, escalate, resolve).
3. **Assignment**. Director's office triage board: unassigned issues grouped by domain, with the officer who should take each. VC layer sees only the small set escalated to them.
4. **Data sources**. Cards for each live source (Outlook inbox, Microsoft Forms, visits, requests) with its health, last sync, answer counts, and a plain "Connect a new source" path.
5. **Students**. Existing student pages: profile, signals, history. Reached from an issue, not from the nav first.
6. **Reports**. Pick a period, AI drafts the summary in plain language, edit, download as PDF for the administration.

## Language rules

- Words like "signals" become "what we noticed". "Ingestion" never appears in UI copy.
- One sentence per card, verbs first.
- No acronym or ID shown in UI text except student numbers.

## Non-goals right now

- Multi-tenant auth and real login roles (the layer system is modelled, enforcement comes later).
- Outlook Graph ingestion (email source is a passing-through data source card).
