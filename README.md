# Fitness SaaS (working name: GymOS)

Multi-gym fitness management SaaS. Gym owners subscribe monthly; each gym has owners, staff, trainers and members.
See [plan.md](plan.md) for the full product and implementation plan.

## Stack

- **client/** – Next.js (App Router, JavaScript), Tailwind CSS
- **server/** – Node.js + Express 5, MongoDB native driver, Better Auth (Phase 1), Stripe (Phase 6)
- npm workspaces monorepo

## Getting started

Requires Node.js 20+ and a MongoDB Atlas cluster (or local MongoDB).

```bash
npm install
cp server/.env.example server/.env   # fill in MONGODB_URI
cp client/.env.example client/.env.local
npm run dev                          # API on :4000, web on :3000
```

The web app proxies `/api/*` to the API (target set by `API_URL`, read at build time), so check http://localhost:3000/api/health.

## Scripts (from repo root)

| Command          | What it does                                         |
| ---------------- | ---------------------------------------------------- |
| `npm run dev`    | Run API and web app together                         |
| `npm test`       | Server tests (Vitest + Supertest, in-memory MongoDB) |
| `npm run lint`   | ESLint for both apps                                 |
| `npm run format` | Prettier                                             |
| `npm run build`  | Production build of the web app                      |
