# CLAUDE.md

Guidance for Claude Code in this repo. The full product plan is in [plan.md](plan.md). Read it for features, data model, roles and phases.
The step-by-step task list (IDs, dependencies, validation, parallel lanes) is in [TASKS.md](TASKS.md). When asked to "do task Px-yy", follow that task's scope and Validate steps, then mark it in the TASKS.md tracker and update Progress below.
Folder-specific notes live in `client/CLAUDE.md` and `server/CLAUDE.md` (loaded when working in those folders).

## Project

Multi-gym fitness SaaS (working name **GymOS**). Gym owners pay a monthly subscription (Stripe, tiered, 14-day trial). Each gym has its own **owner, staff, trainer, member** users and data. One login can belong to many gyms, with a different role in each.

## Stack (decided by the user, do not change without asking)

- **client/**: Next.js 16 (App Router), **JavaScript, not TypeScript**, Tailwind CSS v4
- **server/**: Node.js + Express 5 (ESM), **native `mongodb` driver, no Mongoose**, zod validation
- **Auth**: Better Auth 1.7 (organization plugin = gyms, admin plugin = super admin)
- **Database**: MongoDB Atlas only. The user provides the URI. Never commit it.
- **Hosting**: website on Vercel, API on Render (always-on Node process), DB on Atlas
- npm workspaces monorepo

## Commands and local setup

Scripts are in the root `package.json` (`dev`, `test`, `lint`, `format`, `build`, `e2e`, `superadmin`); run them from the repo root.

**Testing without Atlas / in parallel sessions:**

- `CLIENT_URL=http://localhost:<webport> node server/scripts/dev-memory.js <apiport>` runs the API on a throwaway in-memory DB and prints emails to the console.
- From `client/`, run `NEXT_DIST_DIR=.next-<name> API_URL=http://localhost:<apiport> npx next dev -p <webport>`. The separate build folder stops parallel sessions overwriting each other's build. Delete it when done.
- Use the in-memory DB for agent and manual testing, not the Atlas dev DB. Seed every role with `node server/scripts/seed-demo.js <webOrigin>`; accounts are listed at the top of that file.
- Browser cookies are shared across ports on the same host. For parallel browser testing use `127.0.0.1:<port>` instead of `localhost`, so sessions don't sign each other out.

Setup: copy `server/.env.example` → `server/.env` (needs `MONGODB_URI`, `BETTER_AUTH_SECRET` ≥ 32 chars) and `client/.env.example` → `client/.env.local`.
On this dev machine Node resolves DNS via `127.0.0.1`, so Atlas `mongodb+srv` lookups fail with `querySrv ECONNREFUSED`. `server/.env` sets `DNS_SERVERS=192.168.0.1,8.8.8.8`, which `server.js` applies with `dns.setServers`. Leave it unset on Render.
Never print or echo `MONGODB_URI` (it contains the password).

## Architecture

- Browser → Next.js → `/api/*` **rewrite** → Express. This keeps auth cookies on one domain.
  `API_URL` is read at **build time** (rewrites are baked into the build), so set it before `next build`.
- Express mounts Better Auth at `/api/auth/*splat` **before** `express.json()` (it needs the raw body; the Stripe webhook will too).
- Domain REST routes live under `/api/v1`. Every route needs a session.
- Tenant-scoped routes: `/api/v1/gyms/:gymSlug/...`. Pipeline: `requireSession` → `resolveGym` → `requirePermission(capability)`.

### Multi-tenancy rules (critical)

- A gym is a Better Auth `organization`. A user's role in it is stored on the `member` doc.
- Every domain document has `gymId` (ObjectId). **Every repo query must filter by `req.gym.id`.**
- If the user is not in the gym, `resolveGym` answers **404, not 403**, so outsiders can't tell which gym slugs exist.
- Routes check **capabilities** (`server/src/lib/permissions.js`), never role names.
- Every new tenant-scoped route must add cases to `server/tests/tenancy.test.js`.

## Conventions

- Plain JS, ESM, Prettier (double quotes, semicolons, width 100).
- Keep dependencies on current versions and run `npm audit`. Old pins brought in critical advisories once.
- Next.js 16 changed some APIs: read `node_modules/next/dist/docs/` before writing client code (see `client/AGENTS.md`). `cacheComponents` is enabled.
- Never commit `.env`, `.env.local` or `.claude/settings.local.json`.
- Commit messages end with the Claude co-author line. Commit only when the user asks.

## Progress

- [x] **Phase 0 – Setup** and **Phase 1 – Auth & multi-tenancy** complete (per-task status in TASKS.md). Atlas dev DB: `fitness_saas_dev`.
- CI workflow (`.github/workflows/ci.yml`) is green locally but has not run on GitHub yet.
- [ ] **Phase 2 – Members, memberships, payments**: _in progress_
  - [x] P2-01: member profiles API (`modules/members`): list (`?q&status&trainerId&page&limit`), get, create, PATCH, `POST /:id/archive` + `/:id/restore` (soft delete). Assigned trainer must hold `plans:manage` in the gym.
  - [x] P2-02: membership plans API (`modules/membership-plans`): list (`?active=true|false`, returns gym `currency`), get, create, PATCH. Price is integer minor units. Names unique per gym (case-insensitive, 409). No delete: PATCH `{ active: false }`. Read `members:read`, write `gym:manage`.
  - [x] P2-03: memberships API (`modules/memberships`): one document per paid period, with plan name, length and amount copied from the plan. `GET/POST /members/:memberId/memberships`, `GET /memberships/:id`, `POST /memberships/:id/{renew,freeze,unfreeze,cancel}`. Overlapping periods answer 409. Hourly idempotent expiry job in `src/jobs/` (`JOBS_ENABLED`).
  - [x] P2-04: payments API (`modules/payments`): `POST /members/:memberId/payments`, `GET /members/:memberId/dues`, `GET /payments` (`?memberId&method&from&to&page&limit`, returns `totalAmount`), `GET /payments/:id` (receipt data). New capability `payments:read` (owner, staff). Append-only, no edit or delete. Receipt numbers per gym like `IT-000123`. A payment linked to a membership can't exceed what's due on it.
  - [x] P2-10: trainer scope. New capability `members:read_all` (owner, staff). Without it, member reads are limited in the repo (`viewerScope`) to `assignedTrainerId = own userId`; any other id answers 404. `permissions.test.js` now checks the client mirror matches the server map.
- [ ] Phases 3–8: see plan.md
