import { inject } from "vitest";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { loadEnv } from "../../src/config/env.js";
import { connectDb, closeDb, getClient } from "../../src/config/db.js";
import { ensureIndexes } from "../../src/config/indexes.js";
import { createAuth } from "../../src/auth/auth.js";
import { createApp } from "../../src/app.js";

export const CLIENT_URL = "http://localhost:3000";

/** Builds an app wired to a fresh, isolated test database. Sent emails are captured in `outbox`. */
export async function setupTestApp() {
  const env = loadEnv({
    NODE_ENV: "test",
    CLIENT_URL,
    MONGODB_URI: inject("mongoUri"),
    MONGODB_DB: `test_${randomUUID().slice(0, 8)}`,
    BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret-123",
  });
  const db = await connectDb(env.MONGODB_URI, env.MONGODB_DB);
  await ensureIndexes(db);

  const outbox = [];
  const sendEmail = async (msg) => {
    outbox.push(msg);
  };
  const auth = createAuth({ env, db, client: getClient(), sendEmail });
  const app = createApp({ env, db, auth });

  return {
    app,
    db,
    env,
    auth,
    outbox,
    async teardown() {
      await db.dropDatabase();
      await closeDb();
    },
  };
}

/**
 * A signed-in test user. `api` wraps a cookie-keeping supertest agent and sends the
 * Origin header Better Auth expects from the browser.
 */
export async function signUp(app, { name, email, password = "password123" }) {
  const agent = request.agent(app);
  const call = (method, url) => agent[method](url).set("Origin", CLIENT_URL);
  const api = {
    get: (url) => call("get", url),
    post: (url, body) => call("post", url).send(body ?? {}),
    put: (url, body) => call("put", url).send(body ?? {}),
    patch: (url, body) => call("patch", url).send(body ?? {}),
    delete: (url) => call("delete", url),
  };
  const res = await api.post("/api/auth/sign-up/email", { name, email, password });
  if (res.status !== 200) throw new Error(`sign-up failed: ${res.status} ${res.text}`);
  return { api, user: res.body.user };
}

export async function createGym(api, { name, slug }) {
  const res = await api.post("/api/auth/organization/create", { name, slug });
  if (res.status !== 200) throw new Error(`create gym failed: ${res.status} ${res.text}`);
  return res.body;
}

/** Invitation id from the latest invitation email sent to `email`. */
export function invitationIdFor(outbox, email) {
  const mail = outbox.findLast((m) => m.to === email && /accept-invitation\//.test(m.text));
  if (!mail) throw new Error(`no invitation email for ${email}`);
  return mail.text.match(/accept-invitation\/(\w+)/)[1];
}

/**
 * Signs up a new user and adds them to the gym with `role`, through a real invitation
 * sent by the gym owner (`ownerApi`). Returns the signed-in user.
 */
export async function joinGym(ctx, ownerApi, gymId, { email, role, name = email }) {
  const invite = await ownerApi.post("/api/auth/organization/invite-member", {
    email,
    role,
    organizationId: gymId,
  });
  if (invite.status !== 200) throw new Error(`invite failed: ${invite.status} ${invite.text}`);
  const invitationId = invitationIdFor(ctx.outbox, email);
  const user = await signUp(ctx.app, { name, email });
  const accept = await user.api.post("/api/auth/organization/accept-invitation", { invitationId });
  if (accept.status !== 200) throw new Error(`accept failed: ${accept.status} ${accept.text}`);
  return user;
}
