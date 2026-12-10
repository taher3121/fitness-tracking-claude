import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { CLIENT_URL, setupTestApp, signUp } from "./helpers/app.js";
import { demoteSuperAdmin, promoteToSuperAdmin } from "../src/lib/superadmin.js";

async function signIn(app, email, password = "password123") {
  const agent = request.agent(app);
  const res = await agent
    .post("/api/auth/sign-in/email")
    .set("Origin", CLIENT_URL)
    .send({ email, password });
  if (res.status !== 200) throw new Error(`sign-in failed: ${res.status} ${res.text}`);
  return { get: (url) => agent.get(url).set("Origin", CLIENT_URL) };
}

describe("super admin promotion", () => {
  let ctx;

  beforeAll(async () => {
    ctx = await setupTestApp();
    await signUp(ctx.app, { name: "Ada Admin", email: "ada@platform.test" });
    await signUp(ctx.app, { name: "Norm User", email: "norm@platform.test" });
  });
  afterAll(async () => {
    await ctx.teardown();
  });

  it("promotes by email (case-insensitive) and is idempotent", async () => {
    const first = await promoteToSuperAdmin(ctx.db, "  ADA@Platform.test ");
    expect(first).toEqual({ email: "ada@platform.test", role: "admin", changed: true });
    const again = await promoteToSuperAdmin(ctx.db, "ada@platform.test");
    expect(again.changed).toBe(false);
  });

  it("a super admin can use admin endpoints; a normal user cannot", async () => {
    const ada = await signIn(ctx.app, "ada@platform.test");
    const ok = await ada.get("/api/auth/admin/list-users");
    expect(ok.status).toBe(200);
    expect(ok.body.users.map((u) => u.email)).toContain("norm@platform.test");

    const norm = await signIn(ctx.app, "norm@platform.test");
    const denied = await norm.get("/api/auth/admin/list-users");
    expect(denied.status).toBe(403);
  });

  it("demote removes admin access", async () => {
    const res = await demoteSuperAdmin(ctx.db, "ada@platform.test");
    expect(res).toMatchObject({ role: "user", changed: true });

    const ada = await signIn(ctx.app, "ada@platform.test");
    const denied = await ada.get("/api/auth/admin/list-users");
    expect(denied.status).toBe(403);
  });

  it("throws a clear error for an unknown email", async () => {
    await expect(promoteToSuperAdmin(ctx.db, "ghost@platform.test")).rejects.toThrow(
      /No user found/,
    );
    await expect(promoteToSuperAdmin(ctx.db, "")).rejects.toThrow(/email address is required/);
  });
});
