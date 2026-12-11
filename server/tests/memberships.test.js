import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ObjectId } from "mongodb";
import { addDays, formatDay, parseDay, todayIn } from "../src/lib/dates.js";
import { expireMemberships } from "../src/jobs/expire-memberships.js";
import { createGym, joinGym, setupTestApp, signUp } from "./helpers/app.js";

const G = "/api/v1/gyms/iron-temple";
const day = (offset = 0) => formatDay(addDays(todayIn("UTC"), offset));

describe("memberships API", () => {
  let ctx, owner, trainer, memberUser, gym, monthly, annual, retired;
  const forMember = (id) => `${G}/members/${id}/memberships`;
  const ms = (id, action = "") => `${G}/memberships/${id}${action ? `/${action}` : ""}`;

  const newMember = async (name, extra = {}) =>
    (await owner.api.post(`${G}/members`, { name, ...extra })).body.member.id;
  const assign = (memberId, body) => owner.api.post(forMember(memberId), body);

  beforeAll(async () => {
    ctx = await setupTestApp();
    owner = await signUp(ctx.app, { name: "Olivia Owner", email: "owner@a.test" });
    gym = await createGym(owner.api, { name: "Iron Temple", slug: "iron-temple" });
    trainer = await joinGym(ctx, owner.api, gym.id, { email: "tom@a.test", role: "trainer" });
    memberUser = await joinGym(ctx, owner.api, gym.id, { email: "mia@a.test", role: "member" });
    const plan = async (body) => (await owner.api.post(`${G}/membership-plans`, body)).body.plan;
    monthly = await plan({ name: "Monthly", durationDays: 30, price: 5000, classCredits: 8 });
    annual = await plan({ name: "Annual", durationDays: 365, price: 50000 });
    retired = await plan({ name: "Old", durationDays: 30, price: 1000 });
    await owner.api.patch(`${G}/membership-plans/${retired.id}`, { active: false });
  });
  afterAll(async () => {
    await ctx.teardown();
  });

  describe("assign", () => {
    it("starts today by default, with an inclusive end date and a plan snapshot", async () => {
      const memberId = await newMember("Assign Default");
      const res = await assign(memberId, { planId: monthly.id });
      expect(res.status).toBe(201);
      expect(res.body.membership).toMatchObject({
        memberId,
        planId: monthly.id,
        planName: "Monthly",
        durationDays: 30,
        classCredits: 8,
        amount: 5000,
        startDate: day(0),
        endDate: day(29),
        status: "active",
        freezes: [],
      });

      // Later plan edits don't change an existing membership.
      await owner.api.patch(`${G}/membership-plans/${monthly.id}`, { price: 6000 });
      const list = await owner.api.get(forMember(memberId));
      expect(list.body.memberships[0].amount).toBe(5000);
      await owner.api.patch(`${G}/membership-plans/${monthly.id}`, { price: 5000 });
    });

    it("accepts a start date and a discounted amount", async () => {
      const memberId = await newMember("Assign Custom");
      const res = await assign(memberId, {
        planId: annual.id,
        startDate: day(7),
        amount: 45000,
        notes: "New year offer",
      });
      expect(res.status).toBe(201);
      expect(res.body.membership).toMatchObject({
        amount: 45000,
        startDate: day(7),
        endDate: day(7 + 364),
        status: "scheduled",
        notes: "New year offer",
      });
    });

    it("rejects bad input and unusable plans", async () => {
      const memberId = await newMember("Assign Bad");
      for (const body of [
        {},
        { planId: "nope" },
        { planId: monthly.id, startDate: "2026-02-30" },
        { planId: monthly.id, amount: 49.5 },
        { planId: monthly.id, extra: 1 },
      ]) {
        expect((await assign(memberId, body)).status, JSON.stringify(body)).toBe(400);
      }
      const inactive = await assign(memberId, { planId: retired.id });
      expect(inactive.status).toBe(400);
      expect(inactive.body.error.details).toEqual({ field: "planId" });
      expect((await assign(memberId, { planId: new ObjectId().toHexString() })).status).toBe(400);
    });

    it("refuses overlapping memberships (409)", async () => {
      const memberId = await newMember("Overlap");
      await assign(memberId, { planId: monthly.id });
      expect((await assign(memberId, { planId: monthly.id, startDate: day(10) })).status).toBe(409);
      // Back-to-back is fine.
      expect((await assign(memberId, { planId: monthly.id, startDate: day(30) })).status).toBe(201);
    });

    it("refuses archived and unknown members", async () => {
      const memberId = await newMember("Archived");
      await owner.api.post(`${G}/members/${memberId}/archive`);
      expect((await assign(memberId, { planId: monthly.id })).status).toBe(409);
      expect((await assign("0".repeat(24), { planId: monthly.id })).status).toBe(404);
      expect((await assign("bad", { planId: monthly.id })).status).toBe(404);
    });
  });

  describe("renew", () => {
    it("early: starts the day after the current end", async () => {
      const memberId = await newMember("Renew Early");
      const current = (await assign(memberId, { planId: monthly.id })).body.membership;
      const res = await owner.api.post(ms(current.id, "renew"));
      expect(res.status).toBe(201);
      expect(res.body.membership).toMatchObject({
        startDate: day(30),
        endDate: day(59),
        status: "scheduled",
        renewedFromId: current.id,
      });
      // Renewing the same period twice would overlap.
      expect((await owner.api.post(ms(current.id, "renew"))).status).toBe(409);
    });

    it("late: starts today, not on the old end date", async () => {
      const memberId = await newMember("Renew Late");
      const old = (await assign(memberId, { planId: monthly.id, startDate: day(-40) })).body
        .membership;
      expect(old).toMatchObject({ endDate: day(-11), status: "expired" });
      const res = await owner.api.post(ms(old.id, "renew"), { planId: annual.id, amount: 40000 });
      expect(res.status).toBe(201);
      expect(res.body.membership).toMatchObject({
        planName: "Annual",
        amount: 40000,
        startDate: day(0),
        endDate: day(364),
        status: "active",
      });
    });

    it("refuses canceled memberships and inactive plans", async () => {
      const memberId = await newMember("Renew Refused");
      const m = (await assign(memberId, { planId: monthly.id })).body.membership;
      expect((await owner.api.post(ms(m.id, "renew"), { planId: retired.id })).status).toBe(400);
      await owner.api.post(ms(m.id, "cancel"));
      expect((await owner.api.post(ms(m.id, "renew"))).status).toBe(409);
    });
  });

  describe("freeze and unfreeze", () => {
    it("same-day freeze and unfreeze leaves the end date alone", async () => {
      const memberId = await newMember("Freeze Same Day");
      const m = (await assign(memberId, { planId: monthly.id })).body.membership;
      const frozen = await owner.api.post(ms(m.id, "freeze"));
      expect(frozen.status).toBe(200);
      expect(frozen.body.membership).toMatchObject({ status: "frozen", frozenFrom: day(0) });

      expect((await owner.api.post(ms(m.id, "freeze"))).status).toBe(409);
      expect((await owner.api.post(ms(m.id, "renew"))).status).toBe(409);
      expect((await assign(memberId, { planId: monthly.id, startDate: day(100) })).status).toBe(
        409,
      );

      const thawed = await owner.api.post(ms(m.id, "unfreeze"));
      expect(thawed.body.membership).toMatchObject({
        status: "active",
        endDate: day(29),
        frozenFrom: null,
        freezes: [{ from: day(0), to: day(0), days: 0 }],
      });
      expect((await owner.api.post(ms(m.id, "unfreeze"))).status).toBe(409);
    });

    it("moves the end date, and any renewal after it, by the frozen days", async () => {
      const memberId = await newMember("Freeze Week");
      const m = (await assign(memberId, { planId: monthly.id, startDate: day(-10) })).body
        .membership;
      const next = (await owner.api.post(ms(m.id, "renew"))).body.membership;
      expect(next.startDate).toBe(day(20));

      await owner.api.post(ms(m.id, "freeze"));
      // Pretend the freeze began 6 days ago.
      await ctx.db
        .collection("memberships")
        .updateOne({ _id: new ObjectId(m.id) }, { $set: { frozenFrom: parseDay(day(-6)) } });

      const thawed = (await owner.api.post(ms(m.id, "unfreeze"))).body.membership;
      expect(thawed).toMatchObject({
        status: "active",
        endDate: day(19 + 6),
        freezes: [{ from: day(-6), to: day(0), days: 6 }],
      });
      const moved = (await owner.api.get(ms(next.id))).body.membership;
      expect(moved).toMatchObject({ startDate: day(26), endDate: day(55) });
    });

    it("only a currently active membership can be frozen", async () => {
      const memberId = await newMember("Freeze Scheduled");
      const future = (await assign(memberId, { planId: monthly.id, startDate: day(5) })).body
        .membership;
      expect((await owner.api.post(ms(future.id, "freeze"))).status).toBe(409);
      expect((await owner.api.post(ms(future.id, "freeze"), { from: day(0) })).status).toBe(400);
    });
  });

  describe("cancel", () => {
    it("cancels active or frozen memberships, with a reason", async () => {
      const memberId = await newMember("Cancel Me");
      const m = (await assign(memberId, { planId: monthly.id })).body.membership;
      await owner.api.post(ms(m.id, "freeze"));
      const res = await owner.api.post(ms(m.id, "cancel"), { reason: "Moved away" });
      expect(res.status).toBe(200);
      expect(res.body.membership).toMatchObject({
        status: "canceled",
        cancelReason: "Moved away",
        frozenFrom: null,
      });
      expect(res.body.membership.canceledAt).toBeTruthy();
      expect((await owner.api.post(ms(m.id, "cancel"))).status).toBe(409);
      // A canceled period no longer blocks a new one.
      expect((await assign(memberId, { planId: monthly.id })).status).toBe(201);
    });

    it("an expired membership cannot be canceled", async () => {
      const memberId = await newMember("Cancel Expired");
      const m = (await assign(memberId, { planId: monthly.id, startDate: day(-60) })).body
        .membership;
      expect((await owner.api.post(ms(m.id, "cancel"))).status).toBe(409);
    });
  });

  describe("permissions", () => {
    let mine, notMine, membershipOfNotMine;
    beforeAll(async () => {
      mine = await newMember("Trainer Mine", { assignedTrainerId: trainer.user.id });
      notMine = await newMember("Trainer Not Mine");
      await assign(mine, { planId: monthly.id });
      membershipOfNotMine = (await assign(notMine, { planId: monthly.id })).body.membership.id;
    });

    it("trainer reads memberships of assigned members only, and cannot change them", async () => {
      const list = await trainer.api.get(forMember(mine));
      expect(list.status).toBe(200);
      expect(list.body.memberships).toHaveLength(1);
      const mId = list.body.memberships[0].id;
      expect((await trainer.api.get(ms(mId))).status).toBe(200);

      expect((await trainer.api.get(forMember(notMine))).status).toBe(404);
      expect((await trainer.api.get(ms(membershipOfNotMine))).status).toBe(404);

      expect((await trainer.api.post(forMember(mine), { planId: monthly.id })).status).toBe(403);
      for (const action of ["renew", "freeze", "unfreeze", "cancel"]) {
        expect((await trainer.api.post(ms(mId, action))).status).toBe(403);
      }
    });

    it("member role cannot use the staff membership routes", async () => {
      expect((await memberUser.api.get(forMember(mine))).status).toBe(403);
      expect((await memberUser.api.get(ms(membershipOfNotMine))).status).toBe(403);
      expect((await memberUser.api.post(forMember(mine), { planId: monthly.id })).status).toBe(403);
    });
  });

  describe("expiry job", () => {
    it("flips ended memberships to expired, once", async () => {
      const memberId = await newMember("Job Expired");
      const ended = (await assign(memberId, { planId: monthly.id, startDate: day(-31) })).body
        .membership; // ended yesterday
      const live = (await assign(memberId, { planId: monthly.id, startDate: day(0) })).body
        .membership;

      const stored = () =>
        ctx.db
          .collection("memberships")
          .findOne({ _id: new ObjectId(ended.id) })
          .then((m) => m.status);
      expect(await stored()).toBe("active");

      expect(await expireMemberships(ctx.db)).toBeGreaterThanOrEqual(1);
      expect(await stored()).toBe("expired");
      expect(await expireMemberships(ctx.db)).toBe(0); // idempotent

      expect((await owner.api.get(ms(ended.id))).body.membership.status).toBe("expired");
      expect((await owner.api.get(ms(live.id))).body.membership.status).toBe("active");
    });

    it("uses each gym's own timezone for 'today'", async () => {
      const now = new Date("2026-03-10T20:00:00Z"); // already Mar 11 in Dhaka (UTC+6)
      const col = ctx.db.collection("memberships");
      const make = async (gymId) =>
        (
          await col.insertOne({
            gymId,
            memberId: new ObjectId(),
            status: "active",
            startDate: parseDay("2026-02-09"),
            endDate: parseDay("2026-03-10"),
          })
        ).insertedId;

      const utcGym = new ObjectId();
      const dhakaGym = new ObjectId();
      await ctx.db.collection("gyms_meta").insertMany([
        { gymId: utcGym, timezone: "UTC" },
        { gymId: dhakaGym, timezone: "Asia/Dhaka" },
      ]);
      const inUtc = await make(utcGym);
      const inDhaka = await make(dhakaGym);

      await expireMemberships(ctx.db, now);
      expect((await col.findOne({ _id: inUtc })).status).toBe("active"); // last day today
      expect((await col.findOne({ _id: inDhaka })).status).toBe("expired");
    });
  });
});
