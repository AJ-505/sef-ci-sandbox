# Student Experience Framework

A working platform for Student Affairs at Pan-Atlantic University.

Every concern a student raises becomes an issue. Issues wait at one of three
levels, the Vice-Chancellor's office, the Director's office or a named officer,
and move between them until they are solved. The helper writes plain summaries
and report drafts from the real numbers.

## What staff see

- **Home** shows today's brief and the numbers that matter for the level you are at.
- **Issues** lists everything open, with who holds it and when it is due.
- **Assign work** hands waiting issues to the right person.
- **Reports** writes a draft for management over a period you pick, then prints it.
- **Forms and sources** connects Microsoft Forms and shows what each answer means.

The picker at the foot of the sidebar sets who you are acting as, so queues and
buttons follow your level. The planned structure is in
[docs/product-structure.md](docs/product-structure.md).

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

## Settings

`.env.local` holds `CONVEX_DEPLOYMENT`, `VITE_CONVEX_URL` and
`VITE_CONVEX_SITE_URL`. `npx convex dev` writes it for you.

Two deployment values control the writing helper.

```bash
npx convex env set OPENROUTER_API_KEY sk-or-...
npx convex env set OPENROUTER_MODEL openai/gpt-4o-mini
```

Without a key, the summary and report screens show a plain message and the rest
of the app works as normal. The model is read through the OpenRouter SDK, and
the default is `anthropic/claude-haiku-5.5`.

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
pnpm build
```
