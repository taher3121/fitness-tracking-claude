import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createGym, joinGym, setupTestApp, signUp } from "./helpers/app.js";

const BASE = "/api/v1/gyms/iron-temple/members";

describe("member profiles API", () => {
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

  const create = (api, body) => api.post(BASE, body);

  describe("create and read", () => {
    it("owner creates a member and normalises the input", async () => {
      const res = await create(owner.api, {
        name: "  Jane Doe ",
        email: " Jane@Example.COM ",
        phone: "+1 555 0100",
        dob: "1990-04-02",
        gender: "female",
        emergencyContact: { name: "John Doe", phone: "555 0101", relation: "spouse" },
        notes: "",
      });
      expect(res.status).toBe(201);
      expect(res.body.member).toMatchObject({
        name: "Jane Doe",
        email: "jane@example.com",
        phone: "+1 555 0100",
        dob: "1990-04-02T00:00:00.000Z",
        gender: "female",
        status: "active",
        notes: null,
        userId: null,
        assignedTrainerId: null,
      });
      expect(res.body.member.id).toMatch(/^[a-f\d]{24}$/);
      expect(res.body.member.joinedAt).toBeTruthy();

      const stored = await ctx.db.collection("memberProfiles").findOne({ name: "Jane Doe" });
      expect(stored.gymId.toHexString()).toBe(gym.id);

      const get = await owner.api.get(`${BASE}/${res.body.member.id}`);
      expect(get.status).toBe(200);
      expect(get.body.member.name).toBe("Jane Doe");
    });

    it("staff can create and edit members", async () => {
      const res = await create(staff.api, { name: "Staff Made" });
      expect(res.status).toBe(201);
      const patch = await staff.api.patch(`${BASE}/${res.body.member.id}`, { phone: "123" });
      expect(patch.status).toBe(200);
      expect(patch.body.member.phone).toBe("123");
    });

    it("rejects invalid input with 400", async () => {
      for (const body of [
        {},
        { name: "" },
        { name: "X", email: "not-an-email" },
        { name: "X", dob: "2999-01-01" },
        { name: "X", dob: "02/04/1990" },
        { name: "X", gender: "robot" },
        { name: "X", photoUrl: "javascript:alert(1)" },
        { name: "X", status: "archived" },
        { name: "X", gymId: "abc" },
      ]) {
        const res = await create(owner.api, body);
        expect(res.status, JSON.stringify(body)).toBe(400);
        expect(res.body.error.code).toBe("VALIDATION_ERROR");
      }
    });

    it("answers 404 for a malformed or unknown id", async () => {
      expect((await owner.api.get(`${BASE}/not-an-id`)).status).toBe(404);
      expect((await owner.api.get(`${BASE}/${"0".repeat(24)}`)).status).toBe(404);
    });
  });

  describe("permissions", () => {
    let id;
    beforeAll(async () => {
      id = (await create(owner.api, { name: "Perm Test" })).body.member.id;
    });

    it("trainer can read (assigned members only, see trainer scope) but not write", async () => {
      expect((await trainer.api.get(BASE)).status).toBe(200);
      expect((await create(trainer.api, { name: "Nope" })).status).toBe(403);
      expect((await trainer.api.patch(`${BASE}/${id}`, { name: "Nope" })).status).toBe(403);
      expect((await trainer.api.post(`${BASE}/${id}/archive`)).status).toBe(403);
    });

    it("member can neither read nor write the member list", async () => {
      expect((await member.api.get(BASE)).status).toBe(403);
      expect((await member.api.get(`${BASE}/${id}`)).status).toBe(403);
      expect((await create(member.api, { name: "Nope" })).status).toBe(403);
      expect((await member.api.patch(`${BASE}/${id}`, { name: "Nope" })).status).toBe(403);
      expect((await member.api.post(`${BASE}/${id}/archive`)).status).toBe(403);
    });

    it("signed-out requests get 401", async () => {
      const { default: request } = await import("supertest");
      expect((await request(ctx.app).get(BASE)).status).toBe(401);
    });
  });

  describe("update", () => {
    it("updates only the given fields and clears with null or empty string", async () => {
      const { id } = (
        await create(owner.api, { name: "Up Date", phone: "111", email: "u@d.test", notes: "hi" })
      ).body.member;
      const res = await owner.api.patch(`${BASE}/${id}`, {
        phone: null,
        notes: "",
        status: "inactive",
      });
      expect(res.status).toBe(200);
      expect(res.body.member).toMatchObject({
        name: "Up Date",
        email: "u@d.test",
        phone: null,
        notes: null,
        status: "inactive",
      });
    });

    it("rejects an empty update", async () => {
      const { id } = (await create(owner.api, { name: "Empty" })).body.member;
      expect((await owner.api.patch(`${BASE}/${id}`, {})).status).toBe(400);
    });
  });

  describe("assigned trainer", () => {
    it("accepts a trainer of this gym", async () => {
      const res = await create(owner.api, { name: "Trained", assignedTrainerId: trainer.user.id });
      expect(res.status).toBe(201);
      expect(res.body.member.assignedTrainerId).toBe(trainer.user.id);

      const unassign = await owner.api.patch(`${BASE}/${res.body.member.id}`, {
        assignedTrainerId: null,
      });
      expect(unassign.body.member.assignedTrainerId).toBeNull();
    });

    it("rejects staff, members and unknown users as trainers", async () => {
      for (const userId of [staff.user.id, member.user.id, "0".repeat(24)]) {
        const res = await create(owner.api, { name: "Bad Trainer", assignedTrainerId: userId });
        expect(res.status).toBe(400);
        expect(res.body.error.details).toEqual({ field: "assignedTrainerId" });
      }
    });
  });

  describe("archive and restore", () => {
    it("archives (soft delete), hides from the default list, then restores", async () => {
      const { id } = (await create(owner.api, { name: "Zz Archived" })).body.member;

      const archived = await owner.api.post(`${BASE}/${id}/archive`);
      expect(archived.status).toBe(200);
      expect(archived.body.member.status).toBe("archived");
      expect(archived.body.member.archivedAt).toBeTruthy();
      expect(
        await ctx.db.collection("memberProfiles").countDocuments({ name: "Zz Archived" }),
      ).toBe(1);

      const list = await owner.api.get(`${BASE}?q=zz archived`);
      expect(list.body.members).toEqual([]);
      const archivedList = await owner.api.get(`${BASE}?q=zz archived&status=archived`);
      expect(archivedList.body.members.map((m) => m.id)).toEqual([id]);

      // Still readable by id (history), but not editable.
      expect((await owner.api.get(`${BASE}/${id}`)).status).toBe(200);
      const edit = await owner.api.patch(`${BASE}/${id}`, { name: "Changed" });
      expect(edit.status).toBe(409);

      const restored = await owner.api.post(`${BASE}/${id}/restore`);
      expect(restored.status).toBe(200);
      expect(restored.body.member).toMatchObject({ status: "active", archivedAt: null });
      expect((await owner.api.post(`${BASE}/${id}/restore`)).status).toBe(409);
    });
  });

  describe("trainers list", () => {
    it("lists the people members can be assigned to (trainers and owners), by name", async () => {
      const res = await staff.api.get("/api/v1/gyms/iron-temple/trainers");
      expect(res.status).toBe(200);
      const byId = Object.fromEntries(res.body.trainers.map((t) => [t.id, t]));
      expect(byId[trainer.user.id]).toMatchObject({ name: "tom@a.test", role: "trainer" });
      expect(byId[owner.user.id]).toMatchObject({ name: "Olivia Owner", role: "owner" });
      expect(byId[staff.user.id]).toBeUndefined();
      expect(byId[member.user.id]).toBeUndefined();
      const names = res.body.trainers.map((t) => t.name);
      expect(names).toEqual([...names].sort());
    });

    it("needs members:read", async () => {
      expect((await trainer.api.get("/api/v1/gyms/iron-temple/trainers")).status).toBe(200);
      expect((await member.api.get("/api/v1/gyms/iron-temple/trainers")).status).toBe(403);
    });
  });

  describe("trainer scope (assigned members only)", () => {
    let mine, theirs, unassigned, otherTrainer;

    beforeAll(async () => {
      otherTrainer = await joinGym(ctx, owner.api, gym.id, {
        email: "tess@a.test",
        role: "trainer",
      });
      const make = async (name, assignedTrainerId) =>
        (await create(owner.api, { name, assignedTrainerId })).body.member.id;
      mine = await make("Scope Mine", trainer.user.id);
      theirs = await make("Scope Theirs", otherTrainer.user.id);
      unassigned = await make("Scope Nobody");
    });

    const names = async (api, qs) =>
      (await api.get(`${BASE}?q=scope${qs ?? ""}`)).body.members.map((m) => m.name);

    it("trainer lists only members assigned to them", async () => {
      expect(await names(trainer.api)).toEqual(["Scope Mine"]);
      expect(await names(otherTrainer.api)).toEqual(["Scope Theirs"]);
      const res = await trainer.api.get(`${BASE}?q=scope`);
      expect(res.body.total).toBe(1);
    });

    it("trainer cannot widen the scope with the trainerId filter", async () => {
      expect(await names(trainer.api, `&trainerId=${otherTrainer.user.id}`)).toEqual([]);
      expect(await names(trainer.api, `&trainerId=${trainer.user.id}`)).toEqual(["Scope Mine"]);
    });

    it("trainer gets 404 for a member not assigned to them", async () => {
      expect((await trainer.api.get(`${BASE}/${mine}`)).status).toBe(200);
      expect((await trainer.api.get(`${BASE}/${theirs}`)).status).toBe(404);
      expect((await trainer.api.get(`${BASE}/${unassigned}`)).status).toBe(404);
    });

    it("reassigning a member moves them between trainers", async () => {
      await owner.api.patch(`${BASE}/${theirs}`, { assignedTrainerId: trainer.user.id });
      expect(await names(trainer.api)).toEqual(["Scope Mine", "Scope Theirs"]);
      expect((await otherTrainer.api.get(`${BASE}/${theirs}`)).status).toBe(404);
    });

    it("owner and staff still see every member", async () => {
      const all = ["Scope Mine", "Scope Nobody", "Scope Theirs"];
      expect(await names(owner.api)).toEqual(all);
      expect(await names(staff.api)).toEqual(all);
    });
  });

  describe("list, search, filters, pagination", () => {
    let ctx2, own, coach, gymSlug;
    const url = (qs = "") => `/api/v1/gyms/${gymSlug}/members${qs}`;

    beforeAll(async () => {
      // A separate gym so other tests' members don't affect counts.
      ctx2 = ctx;
      own = await signUp(ctx2.app, { name: "List Owner", email: "list@a.test" });
      const g = await createGym(own.api, { name: "List Gym", slug: "list-gym" });
      gymSlug = "list-gym";
      coach = await joinGym(ctx2, own.api, g.id, { email: "coach@a.test", role: "trainer" });
      const names = ["alice", "Bob", "carol", "Dave", "eve", "Frank", "grace"];
      for (const [i, name] of names.entries()) {
        await own.api.post(url(), {
          name,
          email: `${name.toLowerCase()}@mail.test`,
          phone: `+44 7000 00${i}`,
          assignedTrainerId: i % 2 === 0 ? coach.user.id : undefined,
          status: name === "eve" ? "inactive" : "active",
        });
      }
      await own.api.post(url(), { name: "a.b (special)" });
    });

    it("sorts by name case-insensitively and excludes archived by default", async () => {
      const res = await own.api.get(url());
      expect(res.status).toBe(200);
      expect(res.body.members.map((m) => m.name)).toEqual([
        "a.b (special)",
        "alice",
        "Bob",
        "carol",
        "Dave",
        "eve",
        "Frank",
        "grace",
      ]);
      expect(res.body).toMatchObject({ page: 1, limit: 20, total: 8, totalPages: 1 });
    });

    it("paginates", async () => {
      const p1 = await own.api.get(url("?limit=3&page=1"));
      const p3 = await own.api.get(url("?limit=3&page=3"));
      expect(p1.body.members.map((m) => m.name)).toEqual(["a.b (special)", "alice", "Bob"]);
      expect(p3.body.members.map((m) => m.name)).toEqual(["Frank", "grace"]);
      expect(p3.body).toMatchObject({ page: 3, limit: 3, total: 8, totalPages: 3 });
      expect((await own.api.get(url("?limit=500"))).status).toBe(400);
      expect((await own.api.get(url("?page=0"))).status).toBe(400);
    });

    it("searches name, email and phone, case-insensitively", async () => {
      const names = async (q) =>
        (await own.api.get(url(`?q=${encodeURIComponent(q)}`))).body.members.map((m) => m.name);
      expect(await names("BOB")).toEqual(["Bob"]);
      expect(await names("frank@mail")).toEqual(["Frank"]);
      expect(await names("7000 003")).toEqual(["Dave"]);
      expect(await names("a.b (")).toEqual(["a.b (special)"]); // regex characters are literal
      expect(await names(".*")).toEqual([]);
    });

    it("filters by status and trainer", async () => {
      const inactive = await own.api.get(url("?status=inactive"));
      expect(inactive.body.members.map((m) => m.name)).toEqual(["eve"]);

      const coached = await own.api.get(url(`?trainerId=${coach.user.id}`));
      expect(coached.body.members.map((m) => m.name)).toEqual(["alice", "carol", "eve", "grace"]);

      expect((await own.api.get(url("?trainerId=nope"))).status).toBe(400);
      expect((await own.api.get(url("?status=deleted"))).status).toBe(400);
    });
  });
});
