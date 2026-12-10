# Plan: Multi-Gym Fitness SaaS ("GymOS" working name)

## Context
The plan is for a new SaaS platform where many gym owners sign up and pay a monthly subscription. Each gym runs its own space with its own members, staff and data, kept separate from every other gym. The repo `C:\projects\fitness-tracking-claude` has just been set up with git and is empty, so this is a new build. Once you approve, this plan is saved as `plan.md` in the repo root and committed. That is the first step.

### Decisions you made
- **Stack:** Next.js (App Router, **JavaScript**), Tailwind CSS, Better Auth, Node + Express API, MongoDB Atlas with the **native `mongodb` driver (no Mongoose)**
- **Roles per gym:** Owner/Admin, Trainer, Front-desk Staff, Member
- **MVP:** Members & memberships, Attendance/check-in, Workout & diet plans, Class scheduling & booking
- **Platform billing:** Stripe Billing, tiered plans, free trial
- **Gym URLs:** path-based → `/g/{gymSlug}/...`
- **Member fees:** recorded manually by staff (no online payment to gyms yet)
- **Accounts:** one login can belong to many gyms, with a role in each, and a gym switcher
- **Extras:** Email notifications, Reports dashboard, Super-admin panel, PWA

### Choices I made for you (change any of them)
| Area | Choice | Why |
|---|---|---|
| Repo layout | npm workspaces monorepo: `client/`, `server/` | One repo, shared scripts |
| Tenancy | Better Auth **organization plugin** (organization = gym, member row = role) + `gymId` on every domain document | Built-in invites, roles and active-gym switching |
| Super admin | Better Auth **admin plugin** (`user.role = "admin"`, set with `npm run superadmin -- <email>`) | Ban or impersonate users, platform-level role |
| Same-origin auth | Next.js `rewrites` proxy `/api/*` → Express | Avoids cross-site cookie problems |
| Validation | `zod` on server (and client forms) | Works in plain JS |
| Data fetching (client) | TanStack Query + fetch wrapper | Caching, retries |
| Forms / UI | react-hook-form, shadcn-style Tailwind components, lucide icons | |
| Charts | Recharts | Reports dashboard |
| QR check-in | `qrcode` (server generates), `html5-qrcode` (scanner) | |
| Email | Resend + React Email templates | |
| Scheduled jobs | `node-cron` in API process (expiry reminders, class reminders) | Simple. Can move to a queue later |
| PWA | `@serwist/next` + web manifest | |
| Tests | Vitest + Supertest (API), Playwright (e2e) | |
| Lint/format | ESLint + Prettier | |
| Deploy | Vercel (client), **Render web service** (API), MongoDB Atlas (database) | See "Hosting & environments" |

---

## Architecture

```
client (Next.js :3000) ──/api/* rewrite──▶ server (Express :4000) ──▶ MongoDB Atlas
                                              ├─ /api/auth/*   Better Auth (toNodeHandler)
                                              ├─ /api/v1/*     REST domain routes
                                              └─ /api/webhooks/stripe (raw body)
```

### Hosting & environments
The API code is in `server/` in this repo. It runs as its own Node.js process and is never part of the Next.js app.

| | Website (`client/`) | API (`server/`) | Database |
|---|---|---|---|
| **Local dev** | `localhost:3000` | `localhost:4000` (`npm run dev`) | **MongoDB Atlas**, dev database `fitness_saas_dev` |
| **Production** | Vercel | **Render web service** (always-on Node process) | **MongoDB Atlas**, database `fitness_saas` |
| **Automated tests** | – | in-process | In-memory MongoDB (never touches Atlas) |

- **Database:** MongoDB Atlas only. You provide the connection URI. It goes in `server/.env` as `MONGODB_URI` for local dev and in Render's environment variables for production, and is never committed. `MONGODB_DB` picks the database, so dev and prod data stay separate on the same cluster or on separate clusters.
- **Why Render for the API:** it runs Express as a normal long-lived server, which the `node-cron` reminder jobs and the Stripe webhook need. Serverless functions (e.g. Vercel) would stop between requests. Use a paid instance in production, because the free tier sleeps when idle and cron jobs would not run. Railway or Fly.io would work the same way if you prefer them.
- **How the website reaches the API:** the browser only talks to the website's domain. Next.js forwards `/api/*` to the API's address (`API_URL`, e.g. `https://<service>.onrender.com`), so login cookies stay on one domain. `API_URL` must be set in Vercel before the build.
- **Atlas network access:** Render's outbound IPs are not fixed on lower plans. Either allow `0.0.0.0/0` in Atlas (protected by a strong database user password) or use Render's static outbound IPs and allow only those. For local dev, add your own IP in Atlas.
- **Atlas database user:** create a dedicated user with read/write access to the app databases only, not an Atlas admin.

### Request pipeline (server)
1. `requireSession`: `auth.api.getSession({ headers: fromNodeHeaders(req.headers) })`
2. `resolveGym`: reads `:gymSlug`, loads the gym, checks that the user is a member of the gym → `req.gym`, `req.membership`
3. `requireRole(...roles)`: checks the user's role against the permission map
4. `requireActiveSubscription`: blocks writes if the gym is past_due, canceled or over its plan limits
5. Every repository function **must** take `gymId` and add it to the query. This is the main rule that keeps each gym's data separate.

### Folder structure
```
client/
  app/
    (marketing)/          landing, pricing
    (auth)/               sign-in, sign-up, accept-invite
    onboarding/           create first gym
    g/[gymSlug]/          gym workspace (layout = sidebar by role)
      dashboard/ members/ memberships/ attendance/ classes/ workouts/ diets/
      payments/ staff/ reports/ settings/ billing/
      me/                 member-facing pages (my plan, my bookings, my QR)
    admin/                super-admin panel
  components/ lib/ (api client, auth-client.js, permissions.js) hooks/
server/
  src/
    app.js  server.js
    config/ (env.js, db.js)
    auth/   (auth.js – betterAuth + mongodbAdapter + organization + admin plugins)
    middleware/ (session, gym, role, subscription, validate, error)
    modules/<feature>/ (routes.js, controller.js, service.js, repo.js, schema.js)
    jobs/   (reminders.js)
    lib/    (stripe.js, email.js, qr.js, pagination.js)
  tests/
```

---

## Roles & permissions (per gym)
| Capability | Owner | Staff | Trainer | Member |
|---|---|---|---|---|
| Gym settings, billing, staff invites | ✅ | – | – | – |
| Members CRUD, assign memberships | ✅ | ✅ | view assigned | self |
| Record payments | ✅ | ✅ | – | view own |
| Check-in (scan/manual) | ✅ | ✅ | ✅ | self QR |
| Classes: create/schedule | ✅ | ✅ | own classes | book/cancel |
| Workout & diet plans | ✅ | – | ✅ (assigned members) | view own, log progress |
| Reports | ✅ | limited | own stats | – |

Super admin (platform level): all gyms, subscriptions, suspend gym, impersonate user, platform metrics.

---

## Data model (MongoDB collections)
Better Auth manages: `user`, `session`, `account`, `verification`, `organization` (= gym), `member` (user↔gym+role), `invitation`.

Domain collections (each has `gymId`, `createdAt`, `updatedAt`):
- **gyms_meta** – `gymId`, address, timezone, currency, logo, `plan` (basic/pro/enterprise), `stripeCustomerId`, `stripeSubscriptionId`, `subscriptionStatus`, `trialEndsAt`, `limits`
- **memberProfiles** – `userId?`, name, phone, email, DOB, gender, emergency contact, photo, `assignedTrainerId`, status, joinedAt, notes
- **membershipPlans** – name, durationDays, price, classCredits?, active
- **memberships** – `memberId`, `planId`, startDate, endDate, status (active/expired/frozen/canceled), amount
- **payments** – `memberId`, `membershipId?`, amount, method (cash/card/bank/mobile), paidAt, receivedBy, receiptNo
- **attendance** – `memberId`, checkInAt, checkOutAt?, method (qr/manual), recordedBy
- **classes** – title, trainerId, capacity, location, recurrence rule, durationMin
- **classSessions** – `classId`, startsAt, endsAt, capacity, status
- **bookings** – `sessionId`, `memberId`, status (booked/canceled/attended/no_show)
- **exercises** – library (global seed + gym custom)
- **workoutPlans** – name, trainerId, days[{ day, exercises[{ exerciseId, sets, reps, weight, rest }] }], assignedTo[memberId]
- **dietPlans** – name, trainerId, meals[{ time, items, calories, macros }], assignedTo
- **progressLogs** – `memberId`, date, weight, bodyFat, measurements{}, notes
- **workoutLogs** – `memberId`, planId, date, completed exercises
- **notifications** – userId, gymId, type, channel, status, sentAt
- **auditLogs** – gymId, actorId, action, entity, entityId, diff

Indexes: `{gymId:1, ...}` compound indexes on every domain collection. Unique `{gymId, receiptNo}`. Unique `{sessionId, memberId}` on bookings. TTL index is not needed. Indexes are created by `server/src/config/indexes.js` on boot.

## SaaS tiers (Stripe Billing, starting values)
| Tier | Members | Staff | Features |
|---|---|---|---|
| Basic | 100 | 3 | Members, memberships, attendance, payments |
| Pro | 500 | 15 | + Classes, workout/diet, reports, email reminders |
| Enterprise | Unlimited | Unlimited | + priority support, advanced reports |

The free trial is 14 days and needs no card. It uses Stripe Checkout (subscription mode) and the Customer Portal. A webhook (`checkout.session.completed`, `customer.subscription.updated/deleted`, `invoice.payment_failed`) updates `gyms_meta.subscriptionStatus`. Feature gating: `server/src/lib/plans.js` holds limits and features per tier and is used by middleware and the UI.

---

## REST API (v1, all under `/api/v1/gyms/:gymSlug`)
`members`, `members/:id/memberships`, `membership-plans`, `payments`, `attendance` (+ `POST attendance/check-in`, `GET members/:id/qr`), `classes`, `class-sessions` (+ `POST /:id/book`, `/:id/cancel`), `exercises`, `workout-plans`, `diet-plans`, `members/:id/progress`, `reports/{overview,revenue,attendance,memberships}`, `staff` (invites via Better Auth org API), `billing/{checkout,portal}`.
Platform routes: `GET /api/v1/me/gyms` (my gyms and roles), `/api/v1/admin/*` (super admin), `/api/webhooks/stripe`.
Gyms are created, and people invited, through Better Auth's organization endpoints (`/api/auth/organization/*`). The `afterCreateOrganization` hook adds the `gyms_meta` record (14-day Pro trial).
Conventions: cursor/page pagination `?page&limit`, `?q` search, error shape `{ error: { code, message, details } }`.

---

## Implementation phases

### Phase 0 – Setup
1. Save this plan as `plan.md` in the repo root. Add `.gitignore`, `README.md` and the npm workspaces root `package.json`.
2. Scaffold `client` (create-next-app, JS, Tailwind, App Router) and `server` (Express, ESM).
3. Add `.env.example` files: `MONGODB_URI`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `STRIPE_*`, `RESEND_API_KEY`, `CLIENT_URL`.
4. Add ESLint/Prettier, and Vitest/Supertest with a test DB (mongodb-memory-server).

### Phase 1 – Auth & multi-tenancy
- Set up Better Auth with `mongodbAdapter(db)`, email+password, email verification, and the organization plugin with custom roles (owner/staff/trainer/member) plus the admin plugin.
- Onboarding: sign up → create gym (slug) → land at `/g/{slug}/dashboard`.
- Gym switcher, staff/member invitations, accepting an invite.
- Middleware pipeline (session → gym → role). Add a tenancy isolation test suite.

### Phase 2 – Members & memberships & payments
- Member profiles CRUD with search, filters and photo, plus membership plans CRUD.
- Assign, renew or freeze a membership, with automatic expiry status.
- Record payments, print or download receipts, and show dues.

### Phase 3 – Attendance
- QR code for each member on `/me`. Staff scanner page uses the camera, with manual check-in as a fallback.
- Validate against the active membership. Attendance history per member and per day.

### Phase 4 – Classes & booking
- Class templates with weekly recurrence → generated sessions.
- Timetable view, capacity limits, booking and cancel rules, marking attendance or no-show.

### Phase 5 – Workout & diet plans
- Exercise library (seed plus custom), plan builder, assigning plans to members.
- Member view of today's workout, workout logs, and progress logs with charts.

### Phase 6 – SaaS billing
- Stripe products and prices per tier, Checkout, Customer Portal and webhook handler.
- Trial banner, enforcing plan limits, and read-only mode when the gym is past_due.

### Phase 7 – Notifications, reports, super admin, PWA
- Email templates: invite, membership expiring (7/3/1 days), payment receipt, class reminder. Sent by cron jobs.
- Reports dashboard: active members, revenue per month, attendance heatmap, expiring memberships, trainer stats.
- Super admin: gyms list, subscription status, suspend gym, impersonate user, platform MRR.
- PWA manifest, service worker, installable member app, mobile-first layouts.

### Phase 8 – Hardening & deploy
- Rate limiting (`express-rate-limit`), `helmet`, CORS, input sanitization, audit logs.
- Deploy: API to a Render web service (root `server/`, start `npm start`, health check `/api/health`, env vars from `server/.env.example`). Website to Vercel (root `client/`, `API_URL` set to the Render URL). Production database on Atlas with its own user and network rules.
- Use Stripe test mode first, then live.

---

## Verification
- **Unit/integration:** Vitest + Supertest per module, including a **tenancy isolation test** (gym A's user can never read or write gym B's data) and role permission tests per route.
- **Stripe:** use `stripe listen --forward-to localhost:4000/api/webhooks/stripe` and test cards for trial → active → past_due → canceled.
- **E2E (Playwright):** owner signs up → creates gym → invites trainer and staff → staff adds member + membership + payment → member logs in, shows QR → staff scans check-in → member books class → trainer assigns workout → owner sees reports.
- **Manual:** with your Atlas URI in `server/.env`, `npm run dev` at the root starts both apps and `http://localhost:3000/api/health` returns `db: "up"`. Check the mobile layout and PWA install in Chrome DevTools.

## Open items (can decide later)
- Product name and branding, and the default currency and timezone (set per gym)
- SMS/WhatsApp provider for notifications (phase 2+)
- Stripe Connect for online member payments (future)
