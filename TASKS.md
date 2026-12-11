# TASKS.md — Execution plan

The product plan, the "what", is in [plan.md](plan.md). This file is the "how": small tasks you run one at a time, each with a way to check it. Project conventions are in [CLAUDE.md](CLAUDE.md).

## How to use this file

1. Pick the next task whose **Depends** are all `[x]`. The [Parallel execution](#parallel-execution) section shows which ones can run at the same time.
2. Tell Claude: **"Do task P2-01 from TASKS.md"**. Each task is sized for one session.
3. When it finishes, run the task's **Validate** steps yourself.
4. Mark the status in the tracker below: `[ ]` todo, `[~]` in progress, `[x]` done and validated, `[!]` blocked.
5. Commit with the task ID in the message, e.g. `P2-01: member profiles API`.

**Every task is done only when:** `npm test` passes, `npm run lint` passes, `npm run build` passes, CLAUDE.md "Progress" is updated, and any new tenant-scoped route has a case in `server/tests/tenancy.test.js`.

---

## Progress tracker

| ID                                               | Task                                                | Depends                    | Status |
| ------------------------------------------------ | --------------------------------------------------- | -------------------------- | ------ |
| **Phase 1 – Auth & multi-tenancy**               |                                                     |                            |        |
| P1-01                                            | Run & fix server auth/tenancy tests                 | –                          | [x]    |
| P1-02                                            | Module registry (routes + indexes)                  | P1-01                      | [x]    |
| P1-03                                            | Connect to Atlas dev DB (**you**)                   | –                          | [x]    |
| P1-04                                            | Super-admin promote script                          | P1-01                      | [x]    |
| P1-05                                            | CI on GitHub Actions                                | P1-01                      | [x]    |
| P1-06                                            | Client foundation (auth client, API client, UI kit) | P1-01                      | [x]    |
| P1-07                                            | Sign up / sign in / reset password pages            | P1-06                      | [x]    |
| P1-08                                            | Onboarding: create gym + home redirect              | P1-06                      | [x]    |
| P1-09                                            | Gym workspace shell (sidebar, switcher)             | P1-06                      | [x]    |
| P1-10                                            | Staff & invitations page                            | P1-09                      | [x]    |
| P1-11                                            | Accept-invitation page                              | P1-07                      | [x]    |
| P1-12                                            | Playwright e2e for Phase 1 flow                     | P1-07, P1-08, P1-10, P1-11 | [x]    |
| **Phase 2 – Members, memberships, payments**     |                                                     |                            |        |
| P2-01                                            | Member profiles API                                 | P1-02                      | [x]    |
| P2-02                                            | Membership plans API                                | P1-02                      | [x]    |
| P2-03                                            | Memberships API (assign/renew/freeze) + expiry job  | P2-01, P2-02               | [x]    |
| P2-04                                            | Payments API + receipt numbers                      | P2-03                      | [x]    |
| P2-05                                            | Members UI (list, create, edit, detail)             | P2-01, P1-09               | [ ]    |
| P2-06                                            | Membership plans UI                                 | P2-02, P1-09               | [ ]    |
| P2-07                                            | Membership & payments UI + receipt print            | P2-04, P2-05               | [ ]    |
| P2-08                                            | Link member profile ↔ app account (invite member)   | P2-01, P1-10               | [ ]    |
| P2-09                                            | Member self-service `/me`                           | P2-07, P2-08               | [ ]    |
| P2-10                                            | Trainer scope: assigned members only                | P2-01                      | [x]    |
| **Phase 3 – Attendance**                         |                                                     |                            |        |
| P3-01                                            | Member QR token API                                 | P2-01                      | [ ]    |
| P3-02                                            | Check-in / check-out API                            | P3-01, P2-03               | [ ]    |
| P3-03                                            | Attendance history API                              | P3-02                      | [ ]    |
| P3-04                                            | Member QR page                                      | P3-01, P2-09               | [ ]    |
| P3-05                                            | Staff scanner + manual check-in UI                  | P3-02, P1-09               | [ ]    |
| P3-06                                            | Attendance history UI                               | P3-03                      | [ ]    |
| **Phase 4 – Classes & booking**                  |                                                     |                            |        |
| P4-01                                            | Classes API (templates, weekly recurrence)          | P1-02                      | [ ]    |
| P4-02                                            | Session generation + edit/cancel session            | P4-01                      | [ ]    |
| P4-03                                            | Booking API (capacity-safe) + attendance marking    | P4-02, P2-01               | [ ]    |
| P4-04                                            | Timetable UI (staff/trainer manage)                 | P4-02, P1-09               | [ ]    |
| P4-05                                            | Member booking UI                                   | P4-03, P2-09               | [ ]    |
| P4-06                                            | Trainer "my classes" + mark attendance UI           | P4-03, P4-04               | [ ]    |
| **Phase 5 – Workout & diet**                     |                                                     |                            |        |
| P5-01                                            | Exercise library API + seed                         | P1-02                      | [ ]    |
| P5-02                                            | Workout plans API + assignment                      | P5-01, P2-01               | [ ]    |
| P5-03                                            | Diet plans API + assignment                         | P2-01                      | [ ]    |
| P5-04                                            | Workout logs + progress logs API                    | P5-02                      | [ ]    |
| P5-05                                            | Workout plan builder UI                             | P5-02, P1-09               | [ ]    |
| P5-06                                            | Diet plan builder UI                                | P5-03, P1-09               | [ ]    |
| P5-07                                            | Member: today's workout, logging, progress charts   | P5-04, P2-09               | [ ]    |
| **Phase 6 – SaaS billing (Stripe)**              |                                                     |                            |        |
| P6-01                                            | Stripe products/prices setup script                 | P1-02                      | [ ]    |
| P6-02                                            | Checkout + Customer Portal endpoints                | P6-01                      | [ ]    |
| P6-03                                            | Stripe webhook handler (idempotent)                 | P6-02                      | [ ]    |
| P6-04                                            | Subscription & plan-limit enforcement               | P6-03, P2-01               | [ ]    |
| P6-05                                            | Billing page, trial banner, pricing page            | P6-02, P1-09               | [ ]    |
| **Phase 7 – Notifications, reports, admin, PWA** |                                                     |                            |        |
| P7-01                                            | Email templates (React Email)                       | P1-02                      | [ ]    |
| P7-02                                            | Scheduled reminders (cron, idempotent)              | P7-01, P2-03, P4-02        | [ ]    |
| P7-03                                            | Reports API (aggregations)                          | P2-04, P3-03, P4-03        | [ ]    |
| P7-04                                            | Dashboard & reports UI                              | P7-03                      | [ ]    |
| P7-05                                            | Super-admin API                                     | P1-04, P6-03               | [ ]    |
| P7-06                                            | Super-admin UI (+ impersonation)                    | P7-05                      | [ ]    |
| P7-07                                            | PWA + mobile polish                                 | P2-09                      | [ ]    |
| **Phase 8 – Hardening & deploy**                 |                                                     |                            |        |
| P8-01                                            | Security hardening                                  | all API tasks              | [ ]    |
| P8-02                                            | Audit logs on sensitive actions                     | P2-04, P1-10               | [ ]    |
| P8-03                                            | Deploy API to Render                                | P1-05                      | [ ]    |
| P8-04                                            | Deploy web to Vercel                                | P8-03                      | [ ]    |
| P8-05                                            | Production Atlas + backups                          | P8-03                      | [ ]    |
| P8-06                                            | Stripe live mode + production smoke test            | P8-04, P6-05               | [ ]    |

---

## Task details

### Phase 1 – Auth & multi-tenancy

#### P1-01 Run & fix server auth/tenancy tests

- Run `npm test`. Fix failures in `server/src/**` (not by weakening tests) for `gyms`, `tenancy`, `invitations` and `permissions` tests.
- Confirm Better Auth endpoint paths and body shapes against `node_modules/better-auth` types.
- **Validate:** `npm test` shows all files passing. `npm run lint` is clean.

#### P1-02 Module registry (prevents merge conflicts when working in parallel)

- Each feature module exports `{ name, indexes, mount(gymRouter, deps) }` from `server/src/modules/<name>/index.js`.
- `server/src/modules/index.js` lists the modules. `routes.js` and `config/indexes.js` loop over that list.
- Client: nav items come from `client/lib/nav.js` as an array of `{ href, label, icon, capability }`. One line per feature.
- **Validate:** tests pass. Adding a dummy module needs one line in `modules/index.js` and nothing else.

#### P1-03 Connect to Atlas dev DB (**you do this**)

- In Atlas: create a database user (readWrite on `fitness_saas_dev`), allow your IP, copy the URI.
- Create `server/.env` from `.env.example`: `MONGODB_URI`, `MONGODB_DB=fitness_saas_dev`, and `BETTER_AUTH_SECRET` from `npx @better-auth/cli secret`.
- Copy `client/.env.example` to `client/.env.local`.
- **Validate:** after `npm run dev`, http://localhost:3000/api/health returns `"db":"up"`.

#### P1-04 Super-admin promote script

- `server/scripts/make-superadmin.js <email>` sets `user.role = "admin"`. Root script: `npm run superadmin -- you@x.com`.
- **Validate:** sign up, run the script, then `GET /api/auth/admin/list-users` returns 200 for you and 403 for a normal user (add a test).

#### P1-05 CI on GitHub Actions

- `.github/workflows/ci.yml`: on push/PR, Node 24, `npm ci`, `format:check`, lint, test, build (with `BETTER_AUTH_SECRET` set to a dummy value).
- **Validate:** push a branch. The Actions tab shows green.

#### P1-06 Client foundation

- `client/lib/auth-client.js`: `createAuthClient` with `organizationClient()` and `adminClient()`.
- `client/lib/api.js`: fetch wrapper that throws a typed error carrying `{ code, message }`.
- TanStack Query provider. `client/lib/permissions.js` mirrors the server capabilities.
- UI kit in `client/components/ui/`: Button, Input, Label, Card, Alert, Badge, Dialog, Select, Spinner (Tailwind, lucide icons).
- Read the Next 16 docs in `node_modules/next/dist/docs/` first (`cacheComponents` is on).
- **Validate:** lint and build pass. A temporary page using the kit renders.

#### P1-07 Sign up / sign in / reset password

- Routes: `(auth)/sign-up`, `(auth)/sign-in`, `(auth)/forgot-password`, `(auth)/reset-password`. Add sign-out in the user menu.
- Validate forms with zod and show server errors inline. Redirect back to `?next=` after sign-in.
- **Validate:** manual check: sign up, sign out, sign in. A wrong password shows an error. The reset link is logged in the API console and works.

#### P1-08 Onboarding & home redirect

- `/onboarding`: gym name, auto slug (editable, checked against the slug rules), calls `organization.create`, then goes to `/g/{slug}/dashboard`.
- Signed-in `/`: 0 gyms goes to `/onboarding`, 1 gym goes to it, more than 1 shows a gym picker.
- **Validate:** a new user lands on onboarding, creates a gym, and sees its dashboard. A duplicate slug shows an error.

#### P1-09 Gym workspace shell

- `/g/[gymSlug]/layout`: loads `GET /api/v1/gyms/:slug`. Sidebar is filtered by capabilities, plus gym switcher (`/me/gyms`), user menu, trial badge, and a mobile drawer.
- `/g/[gymSlug]/dashboard` placeholder. A 404 from the API shows a "Gym not found" page.
- **Validate:** owner sees all nav items and a member sees only the "Me" items. Switching gyms changes the URL and data. A gym that isn't yours shows not found.

#### P1-10 Staff & invitations page (owner)

- `/g/[gymSlug]/staff`: member list with roles, change role, remove, pending invitations (cancel/resend), and an invite form (email + role).
- **Validate:** invite a trainer, and the link appears in the API console. Changing a role is reflected immediately. Non-owners can't see the page (nav hidden, and direct URL shows "no access").

#### P1-11 Accept-invitation page

- `/accept-invitation/[id]`: if signed out, go to sign-up/sign-in and come back. Show gym name and role, Accept/Decline, then open the gym.
- **Validate:** invite → open link in a private window → sign up → accept → lands in the gym with the right role. A wrong account shows a clear error.

#### P1-12 Playwright e2e

- `e2e/` workspace or `client/e2e`. Starts API and web against a test DB, and reads invite links from a test-mode mail capture.
- Flow: owner signs up → creates gym → invites trainer → trainer accepts → trainer sees limited nav.
- **Validate:** `npm run e2e` is green locally and in CI.

### Phase 2 – Members, memberships, payments

Every API task here: module in `server/src/modules/<name>/` (routes, repo, schema), zod validation, `gymId` on every query, indexes registered, tests for CRUD, permissions and tenancy.

#### P2-01 Member profiles API

- `memberProfiles`: name, phone, email, dob, gender, emergencyContact, photoUrl, assignedTrainerId, status, joinedAt, notes, `userId?`.
- Routes: list (`?q`, `?status`, `?trainerId`, pagination), get, create, update, archive (soft delete).
- Capabilities: read = `members:read`, write = `members:write`.
- **Validate:** tests for CRUD, search, pagination, 403 for member/trainer writes, gym A can't read B's member by id (404).

#### P2-02 Membership plans API

- `membershipPlans`: name, durationDays, price (integer minor units), classCredits?, active. CRUD, with deactivate instead of delete.
- **Validate:** tests for CRUD, permissions and tenancy. Price is stored in minor units.

#### P2-03 Memberships API + expiry job

- Assign (start date → computed end), renew (extends from the later of today or the current end), freeze/unfreeze (end date moves by the frozen days), cancel.
- Status is computed (active/expired/frozen/canceled). A daily `node-cron` job marks expired ones. Jobs live in `server/src/jobs/`, and running them can be turned off with `JOBS_ENABLED`.
- **Validate:** unit tests for date math (renew early/late, freeze/unfreeze) and an API test that the job flips status.

#### P2-04 Payments API + receipts

- Record a payment (cash/card/bank/mobile), optionally linked to a membership. Receipt number per gym from `counters` (atomic `findOneAndUpdate`), e.g. `IT-000123`.
- List by member and date range. Dues per member = membership amount − payments.
- **Validate:** test that 20 concurrent payments get unique sequential receipt numbers. Dues math tests.

#### P2-05 Members UI

- List with search, filters and pagination. Create/edit form. Detail page with tabs (Profile, Memberships, Payments, Attendance placeholder).
- **Validate:** manual CRUD. Staff can edit and trainer view is read-only.

#### P2-06 Membership plans UI

- Settings → Plans: table and create/edit dialog, with currency taken from the gym.
- **Validate:** manual check. A deactivated plan is hidden when assigning.

#### P2-07 Membership & payments UI

- On member detail: assign/renew/freeze/cancel, record payment, dues badge. Printable receipt page `/g/[slug]/payments/[id]/receipt`.
- **Validate:** manual check. Assign → pay part → dues shown → pay rest → dues 0. Receipt prints cleanly.

#### P2-08 Link profile ↔ account

- "Invite to app" on a member profile sends a Better Auth invite with role `member`. On accept, link `memberProfiles.userId`, matched by invitation email.
- **Validate:** test that accepting sets `userId`. Manual check that the member signs in and sees their own data.

#### P2-09 Member self-service `/g/[slug]/me`

- API `GET /me/profile`, `/me/memberships`, `/me/payments` (scoped to own profile). Pages show plan, expiry countdown and payment history.
- **Validate:** tests that a member only ever gets their own records, even with someone else's ids.

#### P2-10 Trainer scope

- Trainers see only members where `assignedTrainerId = their userId`. Applied in the repo layer.
- **Validate:** tests that a trainer listing and getting a non-assigned member gets 404.

### Phase 3 – Attendance

#### P3-01 Member QR token API

- QR payload = signed token (HMAC with a server secret): `gymId:memberId:version`. Rotate by bumping the version. `GET members/:id/qr` (staff) and `GET me/qr` (member) return a PNG/SVG data URL.
- **Validate:** tests that a tampered token is rejected, a rotated token is rejected, and gym A's token is rejected in gym B.

#### P3-02 Check-in / check-out API

- `POST attendance/check-in` with `{ token }` or `{ memberId }`. Needs an active membership. Ignores a duplicate within 30 min (configurable). Checkout is optional.
- Clear error codes: `NO_ACTIVE_MEMBERSHIP`, `ALREADY_CHECKED_IN`, `INVALID_QR`.
- **Validate:** tests for each error code, a successful check-in, and permissions.

#### P3-03 Attendance history API

- By day (`?date`) and by member, paginated. Today's count. Indexes `{gymId, checkInAt}` and `{gymId, memberId, checkInAt}`.
- **Validate:** tests for history and tenancy.

#### P3-04 Member QR page

- `/me/qr`: big QR, member name, membership status, screen kept awake where supported.
- **Validate:** manual check on a phone. A scan with the staff scanner works.

#### P3-05 Staff scanner + manual check-in

- `/attendance/scan` uses `html5-qrcode` with the camera, shows a green/red result card with the member's photo, and a beep. Manual tab searches members and checks them in.
- **Validate:** manual check with two devices. Expired member shows red with the reason.

#### P3-06 Attendance history UI

- Today's list (live refresh), date picker, attendance tab on member detail.
- **Validate:** manual check.

### Phase 4 – Classes & booking

#### P4-01 Classes API

- `classes`: title, description, trainerId, capacity, location, durationMin, weekly recurrence `{ daysOfWeek, startTime }`, gym timezone, active.
- Trainers can edit only their own classes.
- **Validate:** tests for CRUD, trainer scope and tenancy.

#### P4-02 Session generation

- Generate `classSessions` 4 weeks ahead when a class is created or edited, plus a daily job that keeps the 4-week window. Upsert by `{gymId, classId, startsAt}`, so it's safe to run twice.
- Edit or cancel a single session. Cancelling notifies bookers (hook for P7-02).
- **Validate:** tests that running the job twice creates no duplicates, timezone/DST is handled, and editing the template updates future sessions only.

#### P4-03 Booking API

- Book uses an atomic `findOneAndUpdate` with `bookedCount < capacity`. Unique `{sessionId, memberId}`. Members can cancel up to N hours before the session (gym setting).
- Needs an active membership. If the plan uses class credits, decrement them.
- Mark attended/no_show (staff or trainer).
- **Validate:** test that 30 concurrent bookings for 10 spots give exactly 10 booked. Tests for the cancel window and credits.

#### P4-04 Timetable UI

- Week view with a class template form and a session popover (edit/cancel, roster).
- **Validate:** manual check.

#### P4-05 Member booking UI

- `/me/classes`: upcoming sessions, spots left, book/cancel, "my bookings".
- **Validate:** manual check. A full class shows as full.

#### P4-06 Trainer view

- "My classes today": roster with attended/no-show toggles.
- **Validate:** manual check.

### Phase 5 – Workout & diet

#### P5-01 Exercise library

- Global seed list (`gymId: null`) plus gym-custom exercises. Search by name and muscle group. Seed script.
- **Validate:** tests that a gym sees global + its own exercises, never another gym's.

#### P5-02 Workout plans API

- Plan → days → exercises (sets, reps, weight, rest, notes). Assign to one or more members. Trainers can assign only to their own members.
- **Validate:** tests for CRUD, assignment scope and tenancy.

#### P5-03 Diet plans API

- Meals (time, items, calories, macros). Assign like workouts.
- **Validate:** same as P5-02.

#### P5-04 Logs API

- `workoutLogs` (completed sets) and `progressLogs` (weight, body fat, measurements). Members write their own. Trainers read their assigned members.
- **Validate:** tests that a member can't write a log for another member.

#### P5-05 / P5-06 Plan builder UIs

- Drag-to-reorder days and exercises, exercise picker, duplicate plan, assign dialog.
- **Validate:** manual check: build, assign, and the member sees it.

#### P5-07 Member fitness pages

- Today's workout with tick-off sets, diet for today, progress entry, and Recharts weight/measurement charts.
- **Validate:** manual check on mobile width.

### Phase 6 – SaaS billing (Stripe test mode)

#### P6-01 Stripe setup script

- `server/scripts/stripe-setup.js` creates products and prices for Basic/Pro/Enterprise and prints the price IDs for `.env`.
- **Validate:** the products appear in the Stripe test dashboard.

#### P6-02 Checkout + portal

- `POST billing/checkout {plan}` (owner only) creates the Stripe customer once and a Checkout session in subscription mode. `POST billing/portal`.
- **Validate:** with test card 4242…, checkout completes and returns to the billing page.

#### P6-03 Webhook

- `/api/webhooks/stripe` with raw body and signature check. Events are stored in `stripeEvents` (unique id), so the same event is processed only once. Updates `gyms_meta` for `checkout.session.completed`, `customer.subscription.updated/deleted` and `invoice.payment_failed`.
- **Validate:** `stripe listen --forward-to localhost:4000/api/webhooks/stripe` takes the gym trialing → active → past_due → canceled. Test that a replayed event is a no-op.

#### P6-04 Enforcement

- `requireActiveSubscription`: blocks writes (402 `SUBSCRIPTION_INACTIVE`) when the trial is over, or the gym is past_due or canceled. Reads still work.
- Limits: members and staff counts against `lib/plans.js`, giving 402 `PLAN_LIMIT_REACHED`.
- **Validate:** tests for an expired trial, limit reached, and that upgrading lifts the limit.

#### P6-05 Billing UI

- Billing page (current plan, trial days left, upgrade, manage), trial/past-due banner in the shell, and a public `/pricing` page.
- **Validate:** manual check of the full upgrade and downgrade loop in test mode.

### Phase 7 – Notifications, reports, super admin, PWA

#### P7-01 Email templates

- React Email templates: verify, reset, invite, receipt, membership expiring, class reminder, trial ending. Wired into `lib/email.js`.
- **Validate:** `npm run email:preview` renders every template. A test email arrives through Resend.

#### P7-02 Scheduled reminders

- Jobs: membership expiring (7/3/1 days), class reminder (2h before), trial ending (3/1 days). Each send is recorded in `notifications` with a unique key, so it is never sent twice.
- **Validate:** tests with a fake clock check that the right recipients are picked and a second run sends nothing.

#### P7-03 Reports API

- `reports/overview` (active members, today's check-ins, revenue this month, expiring soon), `revenue` (by month), `attendance` (heatmap by weekday and hour), `memberships` (new, churned), and trainer stats. All are aggregation pipelines filtered by `gymId`.
- **Validate:** tests with seeded data check exact numbers. Tenancy test included.

#### P7-04 Dashboard & reports UI

- KPI cards on the dashboard, plus a reports page with Recharts and date-range filters. Staff see a limited set.
- **Validate:** manual check against the seeded data.

#### P7-05 Super-admin API

- `/api/v1/admin/*`: list gyms (plan, status, member count), suspend/unsuspend a gym (suspended gyms get 403 everywhere), platform MRR and signups.
- **Validate:** tests that a non-admin gets 403 and a suspended gym is blocked.

#### P7-06 Super-admin UI

- `/admin`: gyms table, gym detail, suspend, user search, impersonate (Better Auth admin) with a visible "impersonating" banner.
- **Validate:** manual check: impersonate, see their gym, stop impersonating.

#### P7-07 PWA

- `@serwist/next`, manifest, icons, offline fallback page, "install app" prompt on `/me`.
- **Validate:** Lighthouse PWA check passes. The app installs on Android and iOS.

### Phase 8 – Hardening & deploy

#### P8-01 Security hardening

- `express-rate-limit` (stricter on check-in and auth), helmet CSP for the API, request size limits, zod on every input, `$`-key stripping, security headers on Next.
- **Validate:** `npm audit` is clean. A rate-limit test. Manual review of every route's permission.
- Known races left from Phase 2 (fix with a MongoDB transaction, or a conditional update):
  - Unfreezing a membership (`memberships/routes.js`) shifts later periods, then updates the frozen one, as two writes. If the second fails, later periods have moved but the end date hasn't.
  - The "no overpaying" check on a membership payment (`payments/routes.js`) reads what's due and then inserts. Two simultaneous payments can together exceed the amount due.
  - Assigning or renewing a membership checks for overlap and then inserts. Two simultaneous requests could both pass.

#### P8-02 Audit logs

- `auditLogs` for role changes, member deletes, payments, subscription changes and impersonation. Owners can view them.
- **Validate:** tests that the actions write logs and that logs are tenant-scoped.

#### P8-03 Deploy API to Render

- Web service with root `server`, `npm ci` and `npm start`, health check `/api/health`, env vars set, `JOBS_ENABLED=true` on a single instance.
- **Validate:** `https://<service>.onrender.com/api/health` returns `db: up`.

#### P8-04 Deploy web to Vercel

- Root `client`, `API_URL` set to the Render URL **before the build**, production domain.
- **Validate:** sign up on production. The cookie is set on the Vercel domain.

#### P8-05 Production Atlas

- Separate prod user, `fitness_saas` DB, network access (Render static IPs or 0.0.0.0/0), backups on, alerts.
- **Validate:** a restore test from a snapshot to a scratch cluster.

#### P8-06 Stripe live + smoke test

- Live keys and prices, a live webhook endpoint, then a full smoke run (the plan.md verification flow) on production.
- **Validate:** a real €/$ subscription is created and refunded, and the gym status flips to active.

---

## Parallel execution

### Dependency waves

Tasks in the same wave don't depend on each other and can run at the same time. Start a wave only when everything it depends on is `[x]`.

```
Wave 0 (now)      P1-01 ─────────────┐                 P1-03 (you, anytime)
Wave 1            P1-02   P1-04   P1-05   P1-06
Wave 2            P1-07   P1-08   P1-09            ← API lanes can start here ↓
                  ┌────────────── backend lanes (after P1-02) ──────────────┐
                  │ A: P2-01 → P2-03 → P2-04                                │
                  │ B: P2-02                                                │
                  │ C: P4-01 → P4-02                                        │
                  │ D: P5-01, P5-03 (P5-03 after P2-01)                     │
                  │ E: P6-01 → P6-02 → P6-03                                │
                  │ F: P7-01                                                │
                  └─────────────────────────────────────────────────────────┘
Wave 3            P1-10  P1-11  P2-05  P2-06  P2-10  P3-01  P4-03  P5-02
Wave 4            P1-12  P2-07  P2-08  P3-02  P4-04  P5-04  P5-05  P5-06  P6-04  P6-05
Wave 5            P2-09  P3-03  P3-05  P4-06  P7-02
Wave 6            P3-04  P3-06  P4-05  P5-07  P7-03  P7-05  P7-07
Wave 7            P7-04  P7-06  P8-01  P8-02
Wave 8            P8-03 → P8-04 → P8-05 → P8-06
```

### Suggested parallel lanes (one Claude session each)

| Lane               | Tasks (in order)                                                      | Owns these folders                                                       |
| ------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| **Core / members** | P2-01 → P2-03 → P2-04 → P2-07 → P2-08 → P2-09 → P2-10                 | `modules/members*`, `modules/payments`, `app/g/[gymSlug]/members`, `/me` |
| **Attendance**     | P3-01 → P3-02 → P3-03 → P3-05 → P3-06 → P3-04                         | `modules/attendance`, `app/g/[gymSlug]/attendance`                       |
| **Classes**        | P4-01 → P4-02 → P4-03 → P4-04 → P4-06 → P4-05                         | `modules/classes`, `app/g/[gymSlug]/classes`                             |
| **Fitness**        | P5-01 → P5-03 → P5-02 → P5-04 → P5-05 → P5-06 → P5-07                 | `modules/exercises`, `modules/workouts`, `modules/diets`                 |
| **Billing**        | P6-01 → P6-02 → P6-03 → P6-04 → P6-05                                 | `modules/billing`, `app/g/[gymSlug]/billing`, `/pricing`                 |
| **Platform**       | P1-04 → P1-05 → P7-01 → P7-05 → P7-06 → P7-07                         | `scripts/`, `.github/`, `emails/`, `app/admin`                           |
| **Frontend shell** | P1-06 → P1-07 → P1-08 → P1-09 → P1-10 → P1-11 → P1-12 → P2-05 → P2-06 | `client/components`, `client/lib`, `(auth)`, `onboarding`                |

The Attendance, Classes and Fitness lanes need **P2-01 (member profiles)** merged before their member-related tasks. Run the Core lane first or give it priority.

### How to run lanes in parallel

1. **Finish P1-01 and P1-02 first, on `master`.** The module registry (P1-02) means each lane adds one line to `modules/index.js` and `client/lib/nav.js` instead of editing shared files.
2. **One git worktree and branch per lane:**
   ```bash
   git worktree add ../gym-attendance -b lane/attendance
   git worktree add ../gym-classes    -b lane/classes
   ```
   Open a separate Claude Code session in each folder (or use `claude --worktree`). Prompt: _"Do tasks P3-01..P3-03 from TASKS.md, one commit per task"_.
3. **Each lane uses its own test database.** Tests already create a random DB name, so lanes never collide. For `npm run dev` in two worktrees at once, set different `PORT` and `MONGODB_DB` values.
4. **Merge often, one task at a time:** after a task validates, rebase the lane on `master`, run `npm test`, and merge (or open a PR so CI runs). Small merges keep conflicts small.
5. **Shared files that can still conflict (resolve by keeping both sides):** `server/src/modules/index.js`, `server/tests/tenancy.test.js`, `server/src/lib/permissions.js` + `client/lib/permissions.js`, `client/lib/nav.js`, `package.json` / `package-lock.json`. After a lockfile conflict, run `npm install` and don't hand-merge it.
6. **Don't run in parallel:** Phase 8 deploy tasks, P1-01 and P1-02, or any two tasks that touch the same module.
