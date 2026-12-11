# CLAUDE.md

Guidance for Claude Code in this repo. The full product plan is in [plan.md](plan.md). Read it for features, data model, roles and phases.
The step-by-step task list (IDs, dependencies, validation, parallel lanes) is in [TASKS.md](TASKS.md). When asked to "do task Px-yy", follow that task's scope and Validate steps, then mark it in the TASKS.md tracker and update Progress below.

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

| Command                           | Purpose                                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| `npm run dev`                     | API on :4000 + web on :3000                                                          |
| `npm test`                        | Server tests (Vitest + Supertest, in-memory MongoDB replica set) + client unit tests |
| `npm run lint`                    | ESLint, both apps                                                                    |
| `npm run format` / `format:check` | Prettier                                                                             |
| `npm run build`                   | Build the web app                                                                    |
| `npm run e2e`                     | Playwright e2e: starts its own API (in-memory DB, :4300) and web build (:3300)       |
| `npm run superadmin -- <email>`   | Make a user platform super admin (`--demote` to undo)                                |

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
  modules/index.js  MODULES registry: the one list of feature modules
  modules/<feature>/ index.js (module definition), routes.js, repo.js (+ service.js, schema.js)
  lib/superadmin.js promote/demote platform admin (used by scripts/make-superadmin.js)
  lib/ids.js        parseObjectId (null if invalid → answer 404), escapeRegex (search)
  lib/mongo.js      isDuplicateKey (map E11000 to a 409)
server/scripts/     make-superadmin.js
server/tests/       *.test.js, helpers/app.js (setupTestApp, signUp, createGym, joinGym, invitationIdFor), setup/
```

### Adding a feature module (server)

`server/src/modules/<name>/index.js` exports `{ name, indexes?, mountRoot?(router, deps), mount?(gymRouter, deps) }` with `deps = { db, auth, gyms }`.

- `mount` adds routes under `/api/v1/gyms/:gymSlug`. `resolveGym` has already run, so use `req.gym.id` and `req.membership.role`.
- `mountRoot` adds routes under `/api/v1` that need a signed-in user but not a gym.
- `indexes` maps `{ collection: [indexSpec] }`. Lead with `gymId`.
- Register the module with one line in `modules/index.js`. Add its nav entries in `client/lib/nav.js`.

## Client notes (Next.js 16 + Better Auth)

- `client/lib/`:
  - `auth-client.js`: `authClient`, `signIn`, `signUp`, `signOut`, `useSession`, `organization`.
  - `api.js`: `api.get/post/put/patch/delete`. It throws `ApiError {status, code, message, details}`, and `isClientError()` tells you if it's a 4xx.
  - `permissions.js`: mirrors the server map, so keep the two in sync.
  - `nav.js`, `utils.js` (`cn`).
- UI kit is in `client/components/ui/`, re-exported from `index.js`. `Button`/`buttonVariants` are server-safe for styling `<Link>`. `Dialog` (native `<dialog>`) and `Providers` are client components.
- Auth calls go to the website's own origin (`/api/auth`, proxied to Express). Only call auth from client effects or event handlers, never during server rendering.
- **cacheComponents is on:**
  - `useParams` and `useSearchParams` suspend while the page is prerendered, so wrap their components in `<Suspense>` or the build fails.
  - Up to 3 visited routes stay mounted but hidden. Menus and popovers must close when their route is hidden (`Dialog` already does).
- TanStack Query: no retry on 4xx. Shared hooks and keys are in `client/lib/queries.js` (`useMyGyms`, `useGym`, `queryKeys`).
- `RequireAuth` (`client/components/require-auth.js`) sends signed-out users to `/sign-in?next=...`. Post-auth redirects go through `safeNext` (`components/auth/auth-helpers.js`), so only same-site paths are allowed.
- **Gym workspace pages (`/g/[gymSlug]/*`):**
  - The layout always renders `{children}`, as Next 16 instant navigation requires.
  - **Every page must wrap its content in `<GymPage>`** (`components/shell/`), which handles auth, loading, not-found and errors.
  - Use `useCurrentGym()` for the gym, role and `hasCapability()`, and `RequireCapability`/`NoAccess` for restricted pages.
- Client unit tests: `client/lib/__tests__/*.test.mjs` and `client/components/**/__tests__/*.test.mjs` (`node --test`, so use relative imports, not `@/`). Root `npm test` runs server and client tests.
- Sign out with `useSignOut()` (`components/shell/use-sign-out.js`). It does a full reload to `/sign-in`, because Better Auth's session store stays stale briefly after `signOut()`.
- Invitation ids are 32-character random strings, not ObjectIds. `cancelPendingInvitationsOnReInvite` is on, so re-inviting an email replaces its pending invitation.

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
- [x] P1-03: Atlas dev DB connected (`fitness_saas_dev`), `/api/health` returns db up
- [x] P1-01: server auth/tenancy tests pass; live smoke test on Atlas passed
- [x] P1-02: module registry (`server/src/modules/index.js`, `client/lib/nav.js`)
- [x] P1-04: super-admin script (`npm run superadmin -- email [--demote]`)
- [x] P1-05: GitHub Actions CI (`.github/workflows/ci.yml`), green locally, not yet run on GitHub
- [x] P1-06: client foundation (auth client, API client, UI kit, providers)
- [x] P1-07: sign-up / sign-in / forgot / reset password pages (`app/(auth)`, `components/auth`)
- [x] P1-08: home redirect + gym picker, `/onboarding` create gym (`components/home`, `components/onboarding`, `lib/slug.js`)
- [x] P1-09: gym workspace shell: sidebar, switcher, user menu, trial badge, dashboard/me/settings placeholders (`app/g`, `components/shell`)
- [x] Visual-review fixes: sign out lands on `/sign-in` (`useSignOut`, full reload), role-aware dashboard, trial badge only with `gym:manage`
- [x] P1-10: staff & invitations page (`app/g/[gymSlug]/staff`, `components/staff`) using Better Auth org endpoints
- [x] P1-11: accept-invitation page (`app/accept-invitation/[id]`, `components/invitations`)
- [x] P1-12: Playwright e2e of the Phase 1 journey (`e2e/`, `playwright.config.js`), also a CI job
- [x] **Phase 1 complete**
- [ ] **Phase 2 – Members, memberships, payments**: _in progress_
  - [x] P2-01: member profiles API (`modules/members`): list (`?q&status&trainerId&page&limit`), get, create, PATCH, `POST /:id/archive` + `/:id/restore` (soft delete). Assigned trainer must hold `plans:manage` in the gym.
  - [x] P2-02: membership plans API (`modules/membership-plans`): list (`?active=true|false`, returns gym `currency`), get, create, PATCH. Price is integer minor units. Names unique per gym (case-insensitive, 409). No delete: PATCH `{ active: false }`. Read `members:read`, write `gym:manage`.
  - [x] P2-10: trainer scope. New capability `members:read_all` (owner, staff). Without it, member reads are limited in the repo (`viewerScope`) to `assignedTrainerId = own userId`; any other id answers 404. `permissions.test.js` now checks the client mirror matches the server map.
- [ ] Phases 3–8: see plan.md
