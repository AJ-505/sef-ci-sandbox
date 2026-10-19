# Connecting fragmented Microsoft Forms data

## The problem

Student Affairs and the ISS office collect many pieces of student data. The data
sits in many Microsoft Forms. Each form is owned by a different member of staff.
No single view joins the data. Nobody can answer "how are our students doing"
without opening each form by hand.

We need three things:

1. A way to integrate the data from many forms into one place.
2. A way to categorise the information automatically, so we get insight.
3. A way for staff to keep adding and updating data sources over time.

## What Microsoft gives us

There is no official Microsoft Graph API for Forms responses. This is a long
standing gap that Microsoft has left on the backlog. Our options in practice:

- **Undocumented Forms REST API.** The Forms web app talks to
  `https://forms.cloud.microsoft/formapi/api/...`. An Azure app registration with
  the `Forms.Read.All` application permission can call the same API headlessly.
  This reads forms and responses for any user or group in the tenant. No extra
  license is needed. The API is not documented and not supported, so it can
  change without notice.
- **Power Automate.** The `When a new response is submitted` trigger pushes each
  submission to a destination. This is fully supported. It needs one flow per
  form, which does not scale to hundreds of forms, and premium connectors cost
  money.
- **Excel response workbook.** Forms stores responses in an Excel file in the
  owner's OneDrive or SharePoint. Graph can read that workbook. The file only
  exists after someone clicks `Open in Excel`, and the file location is fragile.
- **Manual export.** Any owner can export responses to Excel or CSV. This always
  works and needs no permissions. It cannot be automatic.
- **Third party tools.** Zapier, Make and Power BI have Forms connectors. They add
  license cost and another vendor.

## Approaches considered

### A. One Power Automate flow per form

The supported path. Rejected as the only option. It does not scale to the number
of forms we have, and it puts the integration logic inside a flow that only one
person can maintain.

### B. Scheduled pull from the undocumented Forms API

One Azure app registration, one scheduled job, every form in the tenant. This is
the best primary path. It is headless, it needs no license, and it can enumerate
forms per owner. The risk is that the API is undocumented.

### C. Read the Excel response workbook through Graph

Supported and stable in principle. Rejected as the primary path. It depends on a
manual `Open in Excel` step, and the workbook schema is owned by Forms, not us.

### D. Manual CSV or Excel upload

Always available. Rejected as the primary path. It is manual, so it cannot keep
data fresh. Kept as a first class fallback and backfill.

### E. Ask every owner to POST a webhook

A supported pattern with Power Automate and a small amount of setup. Good for
real time push for the few forms that matter most.

## Chosen approach

**A provider agnostic ingestion pipeline with pluggable connectors.**

The key idea is to separate *transport* from *interpretation*. We do not bet the
whole system on one Microsoft channel. Every channel lands raw submissions in the
same staging table. One pipeline then normalises, resolves the student and
categorises the data. The channels are:

1. **Microsoft Forms pull** (primary). Scheduled sync through the Forms REST API.
   One app registration covers every form. This is how the bulk of the data stays
   fresh without human effort.
2. **Webhook push** (real time). A secret URL that a Power Automate flow posts to.
   Use it for the two or three forms where a delay is unacceptable. It costs no
   Azure permission and works today.
3. **File upload** (fallback and backfill). CSV in, for any source that has no API
   access, and to load historical responses during onboarding.

Why this is the best approach:

- **It removes the single point of failure.** The undocumented API is the best
  automated path, but it is unsupported. If it changes, the webhook and file
  channels keep working with no data loss.
- **It is honest about the real world.** Data is already fragmented across teams,
  owners and formats. A pipeline that accepts many shapes fits the institution
  better than a rigid one.
- **It scales to new sources.** Adding a form is a row in the registry, not a
  deploy. Adding a new provider is one connector module.
- **It keeps interpretation in one place.** Categorisation does not care where a
  submission came from, so the rules improve every source at once.
- **It supports human review.** Staff can correct a category. A correction
  becomes a rule, so the system learns.

## Architecture

```
          Microsoft Forms pull       Power Automate webhook        CSV / Excel upload
                    |                          |                           |
                    v                          v                           v
             +---------------------------------------------------------------+
             |                     Ingest (raw landing)                      |
             |   dataSources (registry) + sourceResponses (immutable stage)  |
             +---------------------------------------------------------------+
                                         |
                                         v
             +---------------------------------------------------------------+
             |  Resolve identity  ->  Classify  ->  Publish as signals       |
             |  (student number / email)     (rules + scales)   (riskIndicators)
             +---------------------------------------------------------------+
                                         |
                                         v
                            Insights, alerting and review UI
```

### Stage 1. Connect

A `dataSources` row describes one form or feed. It stores the provider, the target
touchpoint, a default domain, the connection details, the field mapping and the
sync cursor. Staff manage these rows in the app.

### Stage 2. Ingest

Each channel writes to `sourceResponses`. A row is keyed by
`(sourceId, externalId)`, so re-running a sync is idempotent. Raw answers are kept
exactly as received.

### Stage 3. Resolve identity

The pipeline infers the student number or email field from the question text and
the source mapping. It links the response to a student row. Unmatched responses
are never dropped. They wait in a review queue for a human to link them.

### Stage 4. Classify

A deterministic rule engine decides the domain (academic, wellbeing, financial,
residence, engagement, support, co-curricular) and the severity. Rules match on
keywords in the answers, on a chosen question, or on a Likert scale value. Every
classification records which rule fired and which terms matched, so a human can
see why. The engine is explainable and auditable, which matters for student
welfare decisions.

### Stage 5. Publish

A matched, classified response becomes a `signals` row. Signals feed the existing
overview, analytics and alerting. High severity signals also open
`riskIndicators`, which the early alert system already consumes.

## In the app

The Azure registration is set up once for the whole office. It is not repeated for
each form.

1. A director opens `Forms and sources`, then `Connect a source`.
2. They choose `Microsoft Forms`, then `Set it up`.
3. They enter the directory id, the application id and the object id of the
   account that owns the forms. They save the connection.
4. The connection is stored in the `formsConnections` table under the key
   `microsoft_forms`. The client secret is not stored. It stays in the Convex
   environment variable `MS_FORMS_CLIENT_SECRET`.
5. The same panel then lists every form the registration can read, with the
   answer count. Staff pick a form from the list, give it a name, and connect it.

A source reads through the office connection. If the connection is missing or the
secret is not set, the panel says so in plain words and offers the form id by
hand as a fallback.

The demo templates (`Try it with sample answers`) need no Azure setup at all. They
are the fastest way to see the pipeline work.

### Test the pull path without Azure

`scripts/mock-forms-api.mjs` is a small stand in for the Forms REST API. It serves
two forms, questions and responses that match the seeded student numbers.

```bash
pnpm exec node scripts/mock-forms-api.mjs            # http://127.0.0.1:8790
ngrok http 8790                                      # Convex runs in the cloud
pnpm exec convex env set MS_FORMS_CLIENT_SECRET mock-secret
```

Then point the office connection at the tunnel with `apiBaseUrl` and `tokenUrl`,
for example with `pnpm exec convex import --table formsConnections --replace -y
office.jsonl`. The `apiBaseUrl` and `tokenUrl` fields exist only for this test
path. The app never shows them.

## Security and privacy

- The sync runs server side in Convex. The app registration secret is a Convex
  environment variable, never a client value.
- Webhooks are protected by a per-source random secret and are idempotent.
- Student data stays in our database. Nothing is sent to a third party.
- The classifier is local and deterministic. No student text leaves the system.

## Rollout

1. Register one Azure app with `Forms.Read.All`, grant admin consent, store the
   secret in Convex.
2. Onboard the highest value forms first. The app shows every form the app
   registration can see.
3. Run the scheduled pull. Review the unmatched queue and the categorisations.
4. Add webhooks only for real time needs.
5. Backfill history with file upload.
