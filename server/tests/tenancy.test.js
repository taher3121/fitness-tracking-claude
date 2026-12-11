import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createGym, joinGym, setupTestApp, signUp } from "./helpers/app.js";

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

  describe("member profiles", () => {
    let bobMemberId, bobTrainer;
    const A = "/api/v1/gyms/gym-a/members";
    const B = "/api/v1/gyms/gym-b/members";

    beforeAll(async () => {
      const res = await bob.api.post(B, { name: "Bobs Member", email: "bm@b.test" });
      bobMemberId = res.body.member.id;
      await alice.api.post(A, { name: "Alices Member" });
      bobTrainer = await joinGym(ctx, bob.api, gymB.id, { email: "bt@b.test", role: "trainer" });
    });

    it("hides gym B's member routes behind 404", async () => {
      expect((await alice.api.get(B)).status).toBe(404);
      expect((await alice.api.get(`${B}/${bobMemberId}`)).status).toBe(404);
      expect((await alice.api.post(B, { name: "Intruder" })).status).toBe(404);
    });

    it("does not list gym B's members in gym A", async () => {
      const res = await alice.api.get(A);
      expect(res.body.members.map((m) => m.name)).toEqual(["Alices Member"]);
      const search = await alice.api.get(`${A}?q=bm@b.test`);
      expect(search.body.members).toEqual([]);
    });

    it("cannot read, edit, archive or restore gym B's member by id through gym A", async () => {
      expect((await alice.api.get(`${A}/${bobMemberId}`)).status).toBe(404);
      expect((await alice.api.patch(`${A}/${bobMemberId}`, { name: "Hacked" })).status).toBe(404);
      expect((await alice.api.post(`${A}/${bobMemberId}/archive`)).status).toBe(404);
      expect((await alice.api.post(`${A}/${bobMemberId}/restore`)).status).toBe(404);

      const res = await bob.api.get(`${B}/${bobMemberId}`);
      expect(res.body.member).toMatchObject({ name: "Bobs Member", status: "active" });
    });

    it("lists only gym A's trainers", async () => {
      expect((await alice.api.get("/api/v1/gyms/gym-b/trainers")).status).toBe(404);
      const res = await alice.api.get("/api/v1/gyms/gym-a/trainers");
      expect(res.body.trainers.map((t) => t.id)).toEqual([alice.user.id]);
    });

    it("cannot assign gym B's trainer to a gym A member", async () => {
      const res = await alice.api.post(A, { name: "X", assignedTrainerId: bobTrainer.user.id });
      expect(res.status).toBe(400);
    });
  });

  describe("membership plans", () => {
    let bobPlanId;
    const A = "/api/v1/gyms/gym-a/membership-plans";
    const B = "/api/v1/gyms/gym-b/membership-plans";
    const plan = { name: "Monthly", durationDays: 30, price: 5000 };

    beforeAll(async () => {
      bobPlanId = (await bob.api.post(B, plan)).body.plan.id;
      await alice.api.post(A, { ...plan, name: "Alice Monthly" });
    });

    it("hides gym B's plan routes behind 404", async () => {
      expect((await alice.api.get(B)).status).toBe(404);
      expect((await alice.api.get(`${B}/${bobPlanId}`)).status).toBe(404);
      expect((await alice.api.post(B, { ...plan, name: "Intruder" })).status).toBe(404);
    });

    it("does not list gym B's plans in gym A", async () => {
      const res = await alice.api.get(A);
      expect(res.body.plans.map((p) => p.name)).toEqual(["Alice Monthly"]);
    });

    it("cannot read or edit gym B's plan by id through gym A", async () => {
      expect((await alice.api.get(`${A}/${bobPlanId}`)).status).toBe(404);
      expect((await alice.api.patch(`${A}/${bobPlanId}`, { price: 1 })).status).toBe(404);
      const res = await bob.api.get(`${B}/${bobPlanId}`);
      expect(res.body.plan.price).toBe(5000);
    });

    it("the same plan name can exist in two gyms", async () => {
      const res = await alice.api.post(A, plan);
      expect(res.status).toBe(201);
    });
  });

  describe("memberships", () => {
    let bobMemberId, bobMembershipId, bobPlanId, aliceMemberId, alicePlanId;
    const A = "/api/v1/gyms/gym-a";
    const B = "/api/v1/gyms/gym-b";

    beforeAll(async () => {
      bobPlanId = (
        await bob.api.post(`${B}/membership-plans`, {
          name: "Bob Plan",
          durationDays: 30,
          price: 100,
        })
      ).body.plan.id;
      bobMemberId = (await bob.api.post(`${B}/members`, { name: "Bob Customer" })).body.member.id;
      bobMembershipId = (
        await bob.api.post(`${B}/members/${bobMemberId}/memberships`, { planId: bobPlanId })
      ).body.membership.id;
      alicePlanId = (
        await alice.api.post(`${A}/membership-plans`, {
          name: "Alice Plan",
          durationDays: 30,
          price: 100,
        })
      ).body.plan.id;
      aliceMemberId = (await alice.api.post(`${A}/members`, { name: "Alice Customer" })).body.member
        .id;
    });

    it("hides gym B's membership routes behind 404", async () => {
      expect((await alice.api.get(`${B}/members/${bobMemberId}/memberships`)).status).toBe(404);
      expect((await alice.api.get(`${B}/memberships/${bobMembershipId}`)).status).toBe(404);
    });

    it("cannot read or change gym B's memberships through gym A", async () => {
      expect((await alice.api.get(`${A}/members/${bobMemberId}/memberships`)).status).toBe(404);
      expect(
        (await alice.api.post(`${A}/members/${bobMemberId}/memberships`, { planId: alicePlanId }))
          .status,
      ).toBe(404);
      expect((await alice.api.get(`${A}/memberships/${bobMembershipId}`)).status).toBe(404);
      for (const action of ["renew", "freeze", "unfreeze", "cancel"]) {
        const res = await alice.api.post(`${A}/memberships/${bobMembershipId}/${action}`);
        expect(res.status, action).toBe(404);
      }
      const res = await bob.api.get(`${B}/memberships/${bobMembershipId}`);
      expect(res.body.membership.status).toBe("active");
    });

    it("cannot assign gym B's plan to a gym A member", async () => {
      const res = await alice.api.post(`${A}/members/${aliceMemberId}/memberships`, {
        planId: bobPlanId,
      });
      expect(res.status).toBe(400);
    });
  });

  describe("payments", () => {
    let bobMemberId, bobMembershipId, bobPaymentId, aliceMemberId;
    const A = "/api/v1/gyms/gym-a";
    const B = "/api/v1/gyms/gym-b";

    beforeAll(async () => {
      const plan = (
        await bob.api.post(`${B}/membership-plans`, {
          name: "Pay Plan",
          durationDays: 30,
          price: 900,
        })
      ).body.plan;
      bobMemberId = (await bob.api.post(`${B}/members`, { name: "Bob Payer" })).body.member.id;
      bobMembershipId = (
        await bob.api.post(`${B}/members/${bobMemberId}/memberships`, { planId: plan.id })
      ).body.membership.id;
      bobPaymentId = (
        await bob.api.post(`${B}/members/${bobMemberId}/payments`, { amount: 900, method: "cash" })
      ).body.payment.id;
      aliceMemberId = (await alice.api.post(`${A}/members`, { name: "Alice Payer" })).body.member
        .id;
    });

    it("hides gym B's payment routes behind 404", async () => {
      expect((await alice.api.get(`${B}/payments`)).status).toBe(404);
      expect((await alice.api.get(`${B}/payments/${bobPaymentId}`)).status).toBe(404);
      expect((await alice.api.get(`${B}/members/${bobMemberId}/dues`)).status).toBe(404);
    });

    it("cannot read, list or pay gym B's records through gym A", async () => {
      expect((await alice.api.get(`${A}/payments/${bobPaymentId}`)).status).toBe(404);
      expect((await alice.api.get(`${A}/members/${bobMemberId}/dues`)).status).toBe(404);
      const list = await alice.api.get(`${A}/payments?memberId=${bobMemberId}`);
      expect(list.body).toMatchObject({ payments: [], total: 0, totalAmount: 0 });
      const res = await alice.api.post(`${A}/members/${bobMemberId}/payments`, {
        amount: 1,
        method: "cash",
      });
      expect(res.status).toBe(404);
    });

    it("cannot link a gym A payment to gym B's membership", async () => {
      const res = await alice.api.post(`${A}/members/${aliceMemberId}/payments`, {
        amount: 1,
        method: "cash",
        membershipId: bobMembershipId,
      });
      expect(res.status).toBe(400);
    });

    it("keeps receipt numbers separate per gym", async () => {
      const res = await alice.api.post(`${A}/members/${aliceMemberId}/payments`, {
        amount: 1,
        method: "cash",
      });
      expect(res.body.payment.receiptNo).toBe("GA-000001");
    });
  });
});
