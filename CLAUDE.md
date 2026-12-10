# CLAUDE.md

Guidance for Claude Code in this repo. The full product plan is in [plan.md](plan.md). Read it for features, data model, roles and phases.

## Project
Multi-gym fitness SaaS (working name **GymOS**). Gym owners pay a monthly subscription (Stripe, tiered, 14-day trial). Each gym has its own **owner, staff, trainer, member** users and data. One login can belong to many gyms, with a different role in each.

## Stack (decided by the user, do not change without asking)
- **client/**: Next.js 16 (App Router), **JavaScript, not TypeScript**, Tailwind CSS v4
- **server/**: Node.js + Express 5 (ESM), **native `mongodb` driver, no Mongoose**, zod validation
- **Auth**: Better Auth 1.7 (organization plugin = gyms, admin plugin = super admin)
- **Database**: MongoDB Atlas only. The user provides the URI. Never commit it.
- **Hosting**: website on Vercel, API on Render (always-on Node process), DB on Atlas
- npm workspaces monorepo

## Commands (run from repo root)
| Command | Purpose |
|---|---|
| `npm run dev` | API on :4000 + web on :3000 |
| `npm test` | Server tests (Vitest + Supertest, in-memory MongoDB replica set) |
| `npm run lint` | ESLint, both apps |
| `npm run format` / `format:check` | Prettier |
| `npm run build` | Build the web app |

Setup: copy `server/.env.example` → `server/.env` (needs `MONGODB_URI`, `BETTER_AUTH_SECRET` ≥ 32 chars) and `client/.env.example` → `client/.env.local`.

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

### Better Auth + MongoDB notes
- The adapter stores ids as **ObjectId** in `_id` and in references (`userId`, `organizationId`), and returns hex strings in API responses.
- Collections it owns: `user`, `session`, `account`, `verification`, `organization`, `member`, `invitation`.
- Transactions are on. Tests use `MongoMemoryReplSet` so they behave like Atlas.
- Super admin = `user.role === "admin"` (admin plugin's default admin role).
- Gyms are created with `POST /api/auth/organization/create`. The `afterCreateOrganization` hook inserts `gyms_meta` (Pro plan, `trialing`, 14 days).
- Invites go through Better Auth (`invite-member` / `accept-invitation`). Only `owner` has org-management rights (`server/src/auth/roles.js`).

## Code layout (server)
```
server/src/
  app.js            createApp({ env, db, auth })
  server.js         boot: env → db → indexes → auth → app
  routes.js         /api/v1 router
  config/           env.js (zod), db.js, indexes.js (gymId-first indexes)
  auth/             auth.js (betterAuth), roles.js (org access control)
  middleware/       session.js, gym.js (resolveGym, requirePermission), validate.js, error.js
  lib/              errors.js (AppError helpers), permissions.js, plans.js, email.js
  modules/<feature>/ routes.js, repo.js (+ service.js, schema.js as needed)
server/tests/       *.test.js, helpers/app.js (setupTestApp, signUp, createGym), setup/
```
- Errors: throw `badRequest/unauthorized/forbidden/notFound/conflict` from `lib/errors.js`. Express 5 catches async throws.
  Response shape: `{ error: { code, message, details } }`.
- Email: `lib/email.js` uses Resend's HTTP API. Without `RESEND_API_KEY` it logs instead (dev) or stays silent (test). Tests capture mail in `ctx.outbox`.

## Conventions
- Plain JS, ESM, Prettier (double quotes, semicolons, width 100).
- Keep dependencies on current versions and run `npm audit`. Old pins brought in critical advisories once.
- Next.js 16 changed some APIs: read `node_modules/next/dist/docs/` before writing client code (see `client/AGENTS.md`). `cacheComponents` is enabled.
- Never commit `.env`, `.env.local` or `.claude/settings.local.json`.
- Commit messages end with the Claude co-author line. Commit only when the user asks.

## Progress
- [x] **Phase 0 – Setup**: monorepo, client and server scaffold, proxy, tests, lint, Prettier (committed)
- [x] Plan updated with hosting (Render / Vercel / Atlas) (committed)
- [ ] **Phase 1 – Auth & multi-tenancy**: *in progress, not committed, tests not run yet*
  - Done (server): Better Auth setup (`auth/auth.js`, `auth/roles.js`), session/gym/permission middleware, `GET /api/v1/me/gyms`, `GET /api/v1/gyms/:gymSlug`, `gyms_meta` on gym creation, mailer, `BETTER_AUTH_SECRET` now required.
  - Tests written: `gyms.test.js`, `tenancy.test.js`, `invitations.test.js`, `permissions.test.js`. **Not yet run.**
  - TODO: run and fix the tests; script to promote a super admin (set `user.role = "admin"` by email); client side (auth client, sign-in/up, onboarding to create a gym, `/g/[gymSlug]` layout with gym switcher and role-based nav, staff/invite page, `/accept-invitation/[id]`); update `plan.md` (gyms are created through Better Auth, super admin role is `"admin"`).
- [ ] Phases 2–8: see plan.md
