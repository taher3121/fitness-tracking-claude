import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createGym, joinGym, setupTestApp, signUp } from "./helpers/app.js";

const BASE = "/api/v1/gyms/iron-temple/membership-plans";
const monthly = { name: "Monthly", durationDays: 30, price: 4999 };

describe("membership plans API", () => {
  let ctx, owner, staff, trainer, member, gym;

  beforeAll(async () => {
    ctx = await setupTestApp();
    owner = await signUp(ctx.app, { name: "Olivia Owner", email: "owner@a.test" });
    gym = await createGym(owner.api, { name: "Iron Temple", slug: "iron-temple" });
    staff = await joinGym(ctx, owner.api, gym.id, { email: "sam@a.test", role: "staff" });
    trainer = await joinGym(ctx, owner.api, gym.id, { email: "tom@a.test", role: "trainer" });
    member = await joinGym(ctx, owner.api, gym.id, { email: "mia@a.test", role: "member" });
  });
  afterAll(async () => {
    await ctx.teardown();
  });

  it("owner creates a plan; price is stored as integer minor units", async () => {
    const res = await owner.api.post(BASE, { ...monthly, description: " Gym floor access " });
    expect(res.status).toBe(201);
    expect(res.body.plan).toMatchObject({
      name: "Monthly",
      description: "Gym floor access",
      durationDays: 30,
      price: 4999,
      classCredits: null,
      active: true,
    });
    const stored = await ctx.db.collection("membershipPlans").findOne({ name: "Monthly" });
    expect(stored.price).toBe(4999);
    expect(Number.isInteger(stored.price)).toBe(true);
    expect(stored.gymId.toHexString()).toBe(gym.id);

    const get = await owner.api.get(`${BASE}/${res.body.plan.id}`);
    expect(get.status).toBe(200);
    expect(get.body.plan.name).toBe("Monthly");
  });

  it("rejects invalid plans with 400", async () => {
    for (const body of [
      {},
      { ...monthly, name: "Fractional", price: 49.99 },
      { ...monthly, name: "Text price", price: "4999" },
      { ...monthly, name: "Negative", price: -1 },
      { ...monthly, name: "Zero days", durationDays: 0 },
      { ...monthly, name: "Half day", durationDays: 1.5 },
      { ...monthly, name: "Credits", classCredits: -2 },
      { ...monthly, name: "Extra", gymId: "x" },
    ]) {
      const res = await owner.api.post(BASE, body);
      expect(res.status, JSON.stringify(body)).toBe(400);
    }
  });

  it("plan names are unique per gym, ignoring case (409)", async () => {
    const dup = await owner.api.post(BASE, { ...monthly, name: "MONTHLY" });
    expect(dup.status).toBe(409);

    const other = (await owner.api.post(BASE, { ...monthly, name: "Quarterly", durationDays: 90 }))
      .body.plan;
    const rename = await owner.api.patch(`${BASE}/${other.id}`, { name: "monthly" });
    expect(rename.status).toBe(409);
  });

  it("allows free plans and class credits", async () => {
    const res = await owner.api.post(BASE, {
      name: "Trial week",
      durationDays: 7,
      price: 0,
      classCredits: 2,
    });
    expect(res.status).toBe(201);
    expect(res.body.plan).toMatchObject({ price: 0, classCredits: 2 });
  });

  it("updates fields and deactivates instead of deleting", async () => {
    const { id } = (await owner.api.post(BASE, { ...monthly, name: "Annual", durationDays: 365 }))
      .body.plan;

    const upd = await owner.api.patch(`${BASE}/${id}`, { price: 39900, classCredits: null });
    expect(upd.status).toBe(200);
    expect(upd.body.plan).toMatchObject({ name: "Annual", price: 39900, classCredits: null });

    const off = await owner.api.patch(`${BASE}/${id}`, { active: false });
    expect(off.body.plan.active).toBe(false);
    expect((await owner.api.delete(`${BASE}/${id}`)).status).toBe(404); // no delete route

    const active = await owner.api.get(`${BASE}?active=true`);
    expect(active.body.plans.map((p) => p.name)).not.toContain("Annual");
    const inactive = await owner.api.get(`${BASE}?active=false`);
    expect(inactive.body.plans.map((p) => p.name)).toEqual(["Annual"]);

    // The default list has everything: active first, then by name.
    const all = await owner.api.get(BASE);
    expect(all.body.plans.map((p) => p.name)).toEqual([
      "Monthly",
      "Quarterly",
      "Trial week",
      "Annual",
    ]);
    expect(all.body.currency).toBe("USD");

    expect((await owner.api.patch(`${BASE}/${id}`, { active: true })).body.plan.active).toBe(true);
  });

  it("rejects an empty update and answers 404 for bad ids", async () => {
    const { id } = (await owner.api.get(BASE)).body.plans[0];
    expect((await owner.api.patch(`${BASE}/${id}`, {})).status).toBe(400);
    expect((await owner.api.get(`${BASE}/nope`)).status).toBe(404);
    expect((await owner.api.get(`${BASE}/${"0".repeat(24)}`)).status).toBe(404);
    expect((await owner.api.patch(`${BASE}/${"0".repeat(24)}`, { price: 1 })).status).toBe(404);
    expect((await owner.api.get(`${BASE}?active=yes`)).status).toBe(400);
  });

  describe("permissions", () => {
    let id;
    beforeAll(async () => {
      id = (await owner.api.get(BASE)).body.plans[0].id;
    });

    it("staff and trainer can read plans but not change them", async () => {
      for (const user of [staff, trainer]) {
        expect((await user.api.get(BASE)).status).toBe(200);
        expect((await user.api.get(`${BASE}/${id}`)).status).toBe(200);
        expect((await user.api.post(BASE, { ...monthly, name: "Nope" })).status).toBe(403);
        expect((await user.api.patch(`${BASE}/${id}`, { price: 1 })).status).toBe(403);
      }
    });

    it("member can neither read nor change plans", async () => {
      expect((await member.api.get(BASE)).status).toBe(403);
      expect((await member.api.get(`${BASE}/${id}`)).status).toBe(403);
      expect((await member.api.post(BASE, { ...monthly, name: "Nope" })).status).toBe(403);
      expect((await member.api.patch(`${BASE}/${id}`, { price: 1 })).status).toBe(403);
    });
  });
});
