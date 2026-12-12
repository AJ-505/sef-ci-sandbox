# Student Experience Framework

A working platform for Student Affairs at Pan-Atlantic University.

Every concern a student raises becomes an issue. Issues wait at one of three
levels, the Vice-Chancellor's office, the Director's office or a named officer,
and move between them until they are solved. The Reports screen turns the real
numbers for a period into a printable summary for management.

## What staff see

- **Home** shows today's brief and the numbers that matter for the level you are at.
- **Issues** lists everything open, with who holds it and when it is due.
- **Assign work** hands waiting issues to the right person.
- **Reports** shows a printable summary for management over a period you pick.
- **Forms and sources** connects Microsoft Forms and shows what each answer means.

Use **Switch profile** at the foot of the sidebar to sign out and choose the
person whose desk you are sitting at, so queues and buttons follow your level.
The planned structure is in
[docs/product-structure.md](docs/product-structure.md).

Every flow in the system is drawn as one state chart in
[docs/statechart.html](docs/statechart.html). Open the file in a browser to
pan, zoom, search and walk from state to state. A test fails when the chart
and the state tables in `convex/states.ts` disagree.

The whole system, from the people who use it down to the tables, is drawn in
[docs/architecture.html](docs/architecture.html). Read it from the top down,
and select any box to see what it calls, reads and writes. The page is drawn
from the code. When you add a module, a screen or a table, run
`pnpm architecture` to redraw it. A test fails when the page and the code
disagree.

## Run it locally

```bash
pnpm install
npx convex dev                                    # keeps the backend and types in sync
npx convex run seed:seed '{"count":300}'          # loads the demo data and the team list
pnpm dev                                          # http://localhost:3000
```

The seed loads demo students, forms and the Student Affairs team list. Running
it again replaces everything. A deployment with no team list shows a short
setup message instead of an empty screen.

`responses` sets how many answers each demo form gets. On a free Convex plan,
keep the seed small so the screens stay within the data transfer limit:

```bash
npx convex run --prod seed:seed '{"count":20,"responses":4}'
```

## Deploy

Vercel builds every push to `main`. The production build runs
`scripts/vercel-build.sh`, which pushes the Convex functions with
`CONVEX_DEPLOY_KEY` and then builds the app against that deployment. Preview
builds only build the app. Vercel holds `CONVEX_DEPLOY_KEY`, `VITE_CONVEX_URL`
and `VITE_CONVEX_SITE_URL`.

## Settings

`.env.local` holds `CONVEX_DEPLOYMENT`, `VITE_CONVEX_URL` and
`VITE_CONVEX_SITE_URL`. `npx convex dev` writes it for you.

## Connect Microsoft Forms

The Microsoft Forms pull needs one Azure app registration for the whole office.
Set the secret on the deployment, never in a file:

```bash
npx convex env set MS_FORMS_CLIENT_SECRET '<the app secret>'
```

Then open `Forms and sources`, click `Connect a source`, pick `Microsoft Forms`
and click `Set it up`. See `docs/integrations/microsoft-forms.md` for the full
walkthrough and for a way to test the pull path with no Azure account.

## If pages fail to load on your network

Some networks advertise IPv6 addresses they cannot carry. The server then waits
on a first request that never lands, and pages return a server error. Keep the
server on IPv4:

```bash
NODE_OPTIONS="--dns-result-order=ipv4first --no-network-family-autoselection" pnpm dev
```

## Checks

```bash
pnpm exec tsc -p tsconfig.json && pnpm exec tsc -p convex/tsconfig.json
pnpm check
pnpm test
pnpm build
```
