---
name: local-testing
description: Run GymOS locally on a throwaway in-memory DB for agent, manual or browser testing, including several sessions in parallel. Use before starting the API or web app to test a change.
---

# Local testing without Atlas / in parallel sessions

- `CLIENT_URL=http://localhost:<webport> node server/scripts/dev-memory.js <apiport>` runs the API on a throwaway in-memory DB and prints emails to the console.
- From `client/`, run `NEXT_DIST_DIR=.next-<name> API_URL=http://localhost:<apiport> npx next dev -p <webport>`. The separate build folder stops parallel sessions overwriting each other's build. Delete it when done.
- Use the in-memory DB for agent and manual testing, not the Atlas dev DB. Seed every role with `node server/scripts/seed-demo.js <webOrigin>`; accounts are listed at the top of that file.
- Browser cookies are shared across ports on the same host. For parallel browser testing use `127.0.0.1:<port>` instead of `localhost`, so sessions don't sign each other out.
