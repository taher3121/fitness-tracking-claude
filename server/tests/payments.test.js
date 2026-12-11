import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDays, formatDay, todayIn } from "../src/lib/dates.js";
import { computeDues, formatReceiptNo, receiptPrefix } from "../src/modules/payments/service.js";
import { createGym, joinGym, setupTestApp, signUp } from "./helpers/app.js";

const G = "/api/v1/gyms/iron-temple";
const day = (offset = 0) => formatDay(addDays(todayIn("UTC"), offset));

describe("receipt numbers and dues (unit)", () => {
  it("builds the prefix from the gym's initials", () => {
    expect(receiptPrefix("Iron Temple", "iron-temple")).toBe("IT");
    expect(receiptPrefix("Power House Gym & Spa", "x")).toBe("PHG");
    expect(receiptPrefix("Gold's", "golds-gym")).toBe("GS");
    expect(receiptPrefix("Ψ", "zen-studio")).toBe("ZEN");
    expect(receiptPrefix("", "")).toBe("RC");
    expect(formatReceiptNo("IT", 123)).toBe("IT-000123");
    expect(formatReceiptNo("IT", 1234567)).toBe("IT-1234567");
  });

  it("dues = amount − linked payments, never negative, zero when canceled", () => {
    const m = (id, amount, status = "active") => ({
      _id: { toHexString: () => id },
      amount,
      status,
    });
    const paid = new Map([
      ["a", 2000],
      ["b", 9999],
      ["c", 0],
    ]);
    const { items, totalDue } = computeDues(
      [m("a", 5000), m("b", 5000), m("c", 3000, "canceled"), m("d", 1000)],
      paid,
    );
    expect(items.map((i) => i.due)).toEqual([3000, 0, 0, 1000]);
    expect(totalDue).toBe(4000);
  });
});

describe("payments API", () => {
  let ctx, owner, staff, trainer, memberUser, gym, plan;

  const newMember = async (name, extra = {}) =>
    (await owner.api.post(`${G}/members`, { name, ...extra })).body.member.id;
  const assign = async (memberId, body = {}) =>
    (await owner.api.post(`${G}/members/${memberId}/memberships`, { planId: plan.id, ...body }))
      .body.membership;
  const pay = (api, memberId, body) => api.post(`${G}/members/${memberId}/payments`, body);
  const dues = async (memberId) => (await owner.api.get(`${G}/members/${memberId}/dues`)).body;

  beforeAll(async () => {
    ctx = await setupTestApp();
    owner = await signUp(ctx.app, { name: "Olivia Owner", email: "owner@a.test" });
    gym = await createGym(owner.api, { name: "Iron Temple", slug: "iron-temple" });
    staff = await joinGym(ctx, owner.api, gym.id, {
      email: "sam@a.test",
      role: "staff",
      name: "Sam Staff",
    });
    trainer = await joinGym(ctx, owner.api, gym.id, { email: "tom@a.test", role: "trainer" });
    memberUser = await joinGym(ctx, owner.api, gym.id, { email: "mia@a.test", role: "member" });
    plan = (
      await owner.api.post(`${G}/membership-plans`, {
        name: "Monthly",
        durationDays: 30,
        price: 5000,
      })
    ).body.plan;
  });
  afterAll(async () => {
    await ctx.teardown();
  });

  it("records a payment with the next receipt number", async () => {
    const memberId = await newMember("First Payer");
    const res = await pay(staff.api, memberId, {
      amount: 2500,
      method: "cash",
      notes: "Front desk",
    });
    expect(res.status).toBe(201);
    expect(res.body.payment).toMatchObject({
      receiptNo: "IT-000001",
      memberId,
      membershipId: null,
      amount: 2500,
      method: "cash",
      notes: "Front desk",
      receivedBy: staff.user.id,
    });
    expect(Date.now() - new Date(res.body.payment.paidAt).getTime()).toBeLessThan(60_000);

    const next = await pay(owner.api, memberId, { amount: 100, method: "card", reference: "4242" });
    expect(next.body.payment).toMatchObject({ receiptNo: "IT-000002", reference: "4242" });
  });

  it("gives 20 concurrent payments unique, sequential receipt numbers", async () => {
    // A fresh gym, so its sequence starts at 1 and the first-use upsert is raced too.
    const own = await signUp(ctx.app, { name: "Rush Owner", email: "rush@a.test" });
    await createGym(own.api, { name: "Power House Gym", slug: "power-house" });
    const memberId = (
      await own.api.post("/api/v1/gyms/power-house/members", { name: "Busy Member" })
    ).body.member.id;

    const results = await Promise.all(
      Array.from({ length: 20 }, () =>
        own.api.post(`/api/v1/gyms/power-house/members/${memberId}/payments`, {
          amount: 100,
          method: "cash",
        }),
      ),
    );
    expect(results.map((r) => r.status)).toEqual(Array(20).fill(201));
    const receipts = results.map((r) => r.body.payment.receiptNo).sort();
    expect(receipts).toEqual(
      Array.from({ length: 20 }, (_, i) => `PHG-${String(i + 1).padStart(6, "0")}`),
    );
  });

  it("rejects invalid payments with 400", async () => {
    const memberId = await newMember("Bad Payer");
    const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    for (const body of [
      {},
      { amount: 0, method: "cash" },
      { amount: 49.5, method: "cash" },
      { amount: "100", method: "cash" },
      { amount: 100, method: "cheque" },
      { amount: 100, method: "cash", paidAt: future },
      { amount: 100, method: "cash", paidAt: "yesterday" },
      { amount: 100, method: "cash", receiptNo: "IT-999999" },
    ]) {
      const res = await pay(owner.api, memberId, body);
      expect(res.status, JSON.stringify(body)).toBe(400);
    }
    expect((await pay(owner.api, "0".repeat(24), { amount: 1, method: "cash" })).status).toBe(404);
  });

  describe("dues", () => {
    it("assign → pay part → dues shown → pay rest → dues 0", async () => {
      const memberId = await newMember("Dues Flow");
      const m = await assign(memberId);
      expect(await dues(memberId)).toMatchObject({
        totalDue: 5000,
        memberships: [
          { membershipId: m.id, planName: "Monthly", amount: 5000, paid: 0, due: 5000 },
        ],
      });

      await pay(owner.api, memberId, { amount: 2000, method: "cash", membershipId: m.id });
      expect((await dues(memberId)).totalDue).toBe(3000);

      // A payment not linked to a membership (e.g. a towel) does not reduce dues.
      await pay(owner.api, memberId, { amount: 500, method: "cash" });
      expect((await dues(memberId)).totalDue).toBe(3000);

      const over = await pay(owner.api, memberId, {
        amount: 3001,
        method: "card",
        membershipId: m.id,
      });
      expect(over.status).toBe(400);
      expect(over.body.error.details).toEqual({ field: "amount", due: 3000 });

      await pay(owner.api, memberId, { amount: 3000, method: "card", membershipId: m.id });
      expect(await dues(memberId)).toMatchObject({
        totalDue: 0,
        memberships: [{ paid: 5000, due: 0 }],
      });
      const extra = await pay(owner.api, memberId, {
        amount: 1,
        method: "cash",
        membershipId: m.id,
      });
      expect(extra.status).toBe(400);
    });

    it("adds up several memberships; a discounted amount is what is owed", async () => {
      const memberId = await newMember("Dues Many");
      await assign(memberId, { startDate: day(-30) });
      await assign(memberId, { startDate: day(0), amount: 4000 });
      expect((await dues(memberId)).totalDue).toBe(9000);
    });

    it("canceled memberships owe nothing and take no payments", async () => {
      const memberId = await newMember("Dues Canceled");
      const m = await assign(memberId);
      await owner.api.post(`${G}/memberships/${m.id}/cancel`);
      expect(await dues(memberId)).toMatchObject({
        totalDue: 0,
        memberships: [{ canceled: true, due: 0 }],
      });
      const res = await pay(owner.api, memberId, {
        amount: 100,
        method: "cash",
        membershipId: m.id,
      });
      expect(res.status).toBe(409);
    });

    it("refuses a membership of another member", async () => {
      const a = await newMember("Owner Of Membership");
      const b = await newMember("Someone Else");
      const m = await assign(a);
      const res = await pay(owner.api, b, { amount: 100, method: "cash", membershipId: m.id });
      expect(res.status).toBe(400);
      expect(res.body.error.details).toEqual({ field: "membershipId" });
    });
  });

  describe("list and receipt", () => {
    let memberId, membership;

    beforeAll(async () => {
      memberId = await newMember("List Payer", { phone: "555 0199" });
      membership = await assign(memberId);
      const at = (offset) => new Date(`${day(offset)}T12:00:00Z`).toISOString();
      await pay(owner.api, memberId, { amount: 1000, method: "cash", paidAt: at(-10) });
      await pay(owner.api, memberId, { amount: 2000, method: "card", paidAt: at(-5) });
      await pay(owner.api, memberId, {
        amount: 3000,
        method: "bank",
        paidAt: new Date(Date.now() - 60_000).toISOString(), // today, not in the future
        membershipId: membership.id,
      });
    });

    const list = (qs) => owner.api.get(`${G}/payments?memberId=${memberId}${qs ?? ""}`);

    it("lists a member's payments, newest first, with the total amount", async () => {
      const res = await list();
      expect(res.status).toBe(200);
      expect(res.body.payments.map((p) => p.amount)).toEqual([3000, 2000, 1000]);
      expect(res.body).toMatchObject({ total: 3, totalAmount: 6000, page: 1, totalPages: 1 });
    });

    it("filters by method and by an inclusive day range", async () => {
      expect((await list("&method=card")).body.payments.map((p) => p.amount)).toEqual([2000]);
      const range = await list(`&from=${day(-10)}&to=${day(-5)}`);
      expect(range.body.payments.map((p) => p.amount)).toEqual([2000, 1000]);
      expect(range.body.totalAmount).toBe(3000);
      expect((await list(`&from=${day(-4)}`)).body.payments.map((p) => p.amount)).toEqual([3000]);
      expect((await list(`&from=${day(0)}&to=${day(-1)}`)).status).toBe(400);
      expect((await list("&method=gold")).status).toBe(400);
    });

    it("paginates", async () => {
      const p2 = await list("&limit=2&page=2");
      expect(p2.body.payments.map((p) => p.amount)).toEqual([1000]);
      expect(p2.body).toMatchObject({ total: 3, totalPages: 2, totalAmount: 6000 });
    });

    it("returns everything a receipt needs", async () => {
      const paymentId = (await list("&method=bank")).body.payments[0].id;
      const res = await owner.api.get(`${G}/payments/${paymentId}`);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        payment: { amount: 3000, method: "bank" },
        currency: "USD",
        gym: { name: "Iron Temple" },
        member: { id: memberId, name: "List Payer", phone: "555 0199" },
        membership: { id: membership.id, planName: "Monthly", startDate: membership.startDate },
        receivedBy: { id: owner.user.id, name: "Olivia Owner" },
      });
      expect(res.body.payment.receiptNo).toMatch(/^IT-\d{6}$/);
      expect((await owner.api.get(`${G}/payments/nope`)).status).toBe(404);
      expect((await owner.api.get(`${G}/payments/${"0".repeat(24)}`)).status).toBe(404);
    });
  });

  describe("permissions", () => {
    let memberId, paymentId;
    beforeAll(async () => {
      memberId = await newMember("Perm Payer", { assignedTrainerId: trainer.user.id });
      paymentId = (await pay(owner.api, memberId, { amount: 100, method: "cash" })).body.payment.id;
    });

    it("staff can record and read payments", async () => {
      expect((await pay(staff.api, memberId, { amount: 100, method: "cash" })).status).toBe(201);
      expect((await staff.api.get(`${G}/payments`)).status).toBe(200);
      expect((await staff.api.get(`${G}/payments/${paymentId}`)).status).toBe(200);
      expect((await staff.api.get(`${G}/members/${memberId}/dues`)).status).toBe(200);
    });

    it("trainer and member roles can neither record nor read payments", async () => {
      for (const user of [trainer, memberUser]) {
        expect((await pay(user.api, memberId, { amount: 100, method: "cash" })).status).toBe(403);
        expect((await user.api.get(`${G}/payments`)).status).toBe(403);
        expect((await user.api.get(`${G}/payments/${paymentId}`)).status).toBe(403);
        expect((await user.api.get(`${G}/members/${memberId}/dues`)).status).toBe(403);
      }
    });

    it("there is no way to edit or delete a payment", async () => {
      expect((await owner.api.patch(`${G}/payments/${paymentId}`, { amount: 1 })).status).toBe(404);
      expect((await owner.api.delete(`${G}/payments/${paymentId}`)).status).toBe(404);
    });
  });
});
