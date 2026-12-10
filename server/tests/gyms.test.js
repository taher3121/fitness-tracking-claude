import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { ObjectId } from "mongodb";
import { createGym, setupTestApp, signUp } from "./helpers/app.js";

describe("gyms: onboarding and access", () => {
  let ctx, owner, gym;

  beforeAll(async () => {
    ctx = await setupTestApp();
    owner = await signUp(ctx.app, { name: "Olivia Owner", email: "owner@a.test" });
    gym = await createGym(owner.api, { name: "Iron Temple", slug: "iron-temple" });
  });
  afterAll(async () => {
    await ctx.teardown();
  });

  it("creates the gym's SaaS record on a 14-day Pro trial", async () => {
    const meta = await ctx.db.collection("gyms_meta").findOne({ gymId: new ObjectId(gym.id) });
    expect(meta).toMatchObject({ plan: "pro", subscriptionStatus: "trialing" });
    const days = (meta.trialEndsAt - meta.createdAt) / 86_400_000;
    expect(days).toBe(14);
  });

  it("makes the creator the gym owner", async () => {
    const res = await owner.api.get("/api/v1/me/gyms");
    expect(res.status).toBe(200);
    expect(res.body.gyms).toEqual([
      { id: gym.id, name: "Iron Temple", slug: "iron-temple", logo: null, role: "owner" },
    ]);
  });

  it("returns gym details with the caller's role and capabilities", async () => {
    const res = await owner.api.get("/api/v1/gyms/iron-temple");
    expect(res.status).toBe(200);
    expect(res.body.gym).toMatchObject({ slug: "iron-temple", plan: "pro", currency: "USD" });
    expect(res.body.membership.role).toBe("owner");
    expect(res.body.membership.capabilities).toContain("gym:manage");
  });

  it("rejects duplicate gym slugs", async () => {
    const res = await owner.api.post("/api/auth/organization/create", {
      name: "Copy",
      slug: "iron-temple",
    });
    expect(res.status).toBe(400);
  });

  it("requires sign-in for /api/v1", async () => {
    const res = await request(ctx.app).get("/api/v1/me/gyms");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHORIZED");
  });

  it("answers 404 for a gym slug that does not exist", async () => {
    const res = await owner.api.get("/api/v1/gyms/nope");
    expect(res.status).toBe(404);
  });
});
