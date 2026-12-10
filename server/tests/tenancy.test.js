import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createGym, setupTestApp, signUp } from "./helpers/app.js";

/**
 * Tenancy isolation: a user of gym A must never see or change gym B.
 * Every new tenant-scoped route (Phase 2+) adds its cases here.
 */
describe("tenancy isolation", () => {
  let ctx, alice, bob, gymB;

  beforeAll(async () => {
    ctx = await setupTestApp();
    alice = await signUp(ctx.app, { name: "Alice", email: "alice@a.test" });
    bob = await signUp(ctx.app, { name: "Bob", email: "bob@b.test" });
    await createGym(alice.api, { name: "Gym A", slug: "gym-a" });
    gymB = await createGym(bob.api, { name: "Gym B", slug: "gym-b" });
  });
  afterAll(async () => {
    await ctx.teardown();
  });

  it("lists only the user's own gyms", async () => {
    const res = await alice.api.get("/api/v1/me/gyms");
    expect(res.body.gyms.map((g) => g.slug)).toEqual(["gym-a"]);
  });

  it("hides another gym behind 404 (no existence leak)", async () => {
    const res = await alice.api.get("/api/v1/gyms/gym-b");
    expect(res.status).toBe(404);
  });

  it("blocks inviting people into another gym", async () => {
    const res = await alice.api.post("/api/auth/organization/invite-member", {
      email: "intruder@x.test",
      role: "member",
      organizationId: gymB.id,
    });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(await ctx.db.collection("invitation").countDocuments()).toBe(0);
  });

  it("blocks reading another gym's member list", async () => {
    const res = await alice.api.get(
      `/api/auth/organization/list-members?organizationId=${gymB.id}`,
    );
    expect(res.status).toBeGreaterThanOrEqual(400);
  });
});
