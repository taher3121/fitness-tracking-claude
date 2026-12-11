# server/ — Express + Better Auth + MongoDB notes

Loaded when working under `server/`. The multi-tenancy rules in the root `CLAUDE.md` always apply.

## Better Auth + MongoDB notes

- The adapter stores ids as **ObjectId** in `_id` and in references (`userId`, `organizationId`), and returns hex strings in API responses.
- Collections it owns: `user`, `session`, `account`, `verification`, `organization`, `member`, `invitation`.
- Transactions are on. Tests use `MongoMemoryReplSet` so they behave like Atlas.
- On this dev machine Node resolves DNS via `127.0.0.1`, so Atlas `mongodb+srv` lookups fail with `querySrv ECONNREFUSED`. `server/.env` sets `DNS_SERVERS=192.168.0.1,8.8.8.8`, which `server.js` applies with `dns.setServers`. Leave it unset on Render.
- Super admin = `user.role === "admin"` (admin plugin's default admin role).
- Gyms are created with `POST /api/auth/organization/create`. The `afterCreateOrganization` hook inserts `gyms_meta` (Pro plan, `trialing`, 14 days).
- Invites go through Better Auth (`invite-member` / `accept-invitation`). Only `owner` has org-management rights (`server/src/auth/roles.js`).

## Adding a feature module

`server/src/modules/<name>/index.js` exports `{ name, indexes?, mountRoot?(router, deps), mount?(gymRouter, deps) }` with `deps = { db, auth, gyms }`.

- `mount` adds routes under `/api/v1/gyms/:gymSlug`. `resolveGym` has already run, so use `req.gym.id` and `req.membership.role`.
- `mountRoot` adds routes under `/api/v1` that need a signed-in user but not a gym.
- `indexes` maps `{ collection: [indexSpec] }`. Lead with `gymId`.
- Register the module with one line in `modules/index.js`. Add its nav entries in `client/lib/nav.js`.

## Errors and email

- Errors: throw `badRequest/unauthorized/forbidden/notFound/conflict` from `lib/errors.js`. Express 5 catches async throws.
  Response shape: `{ error: { code, message, details } }`.
- Email: `lib/email.js` uses Resend's HTTP API. Without `RESEND_API_KEY` it logs instead (dev) or stays silent (test). Tests capture mail in `ctx.outbox`.

## Dates and jobs

- Calendar dates (membership start/end) are stored as **days**: a `Date` at 00:00 UTC that stands for a date, not a moment. Use `lib/dates.js` (`parseDay`, `formatDay`, `addDays`, `todayIn`). The API sends them as `"YYYY-MM-DD"`.
- "Today" is the gym's local date: `todayIn(gyms_meta.timezone)`, never the server's clock.
- Membership `startDate` and `endDate` are both inclusive. Stored status is `active | frozen | canceled | expired`; `scheduled` is computed (`statusOn`), so always read status through it.
- Scheduled jobs live in `src/jobs/` (registered in `JOBS`). Every job must be idempotent: it runs at boot and on its schedule, and Render may run more than one instance. `JOBS_ENABLED=false` turns them off.
- Member data hanging off a member (memberships, later payments) must be read through `memberScopeFor(req)` (`modules/members/scope.js`), so trainers only see their assigned members.

## Money

- Amounts are integers in minor units (`4999` = 49.99), everywhere. Currency is per gym (`gyms_meta.currency`).
- Payments are append-only: never update or delete one (a future refund/void will be a new record).
- Per-gym sequences such as receipt numbers come from `nextSequence` (`lib/counters.js`), never from counting documents.
