import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inject } from "vitest";
import { randomUUID } from "node:crypto";
import express, { Router } from "express";
import request from "supertest";
import { MongoClient, ObjectId } from "mongodb";
import { collectIndexes, ensureIndexes } from "../src/config/indexes.js";
import { createV1Router } from "../src/routes.js";
import { errorHandler } from "../src/middleware/error.js";
import { MODULES } from "../src/modules/index.js";

/** A feature module defined only in this test: proves the registry is the only wiring needed. */
const widgets = {
  name: "widgets",
  indexes: { widgets: [{ key: { gymId: 1, name: 1 }, name: "gym_name" }] },
  mountRoot(router) {
    router.get("/me/widgets", (req, res) => res.json({ user: req.user.id }));
  },
  mount(gymRouter) {
    const r = Router();
    r.get("/", (req, res) => res.json({ gym: req.gym.slug, role: req.membership.role }));
    gymRouter.use("/widgets", r);
  },
};

describe("module registry", () => {
  let client, db, app;
  const userId = new ObjectId();

  beforeAll(async () => {
    client = await new MongoClient(inject("mongoUri")).connect();
    db = client.db(`test_${randomUUID().slice(0, 8)}`);

    // A gym the fake user belongs to, stored the way Better Auth stores it.
    const gymId = new ObjectId();
    await db.collection("organization").insertOne({ _id: gymId, name: "W Gym", slug: "w-gym" });
    await db.collection("member").insertOne({ organizationId: gymId, userId, role: "staff" });

    const auth = {
      api: { getSession: async () => ({ user: { id: userId.toHexString() }, session: {} }) },
    };
    app = express();
    app.use("/api/v1", createV1Router({ db, auth, modules: [...MODULES, widgets] }));
    app.use(errorHandler);
  });
  afterAll(async () => {
    await db.dropDatabase();
    await client.close();
  });

  it("registers the gyms module with its gyms_meta index", () => {
    expect(MODULES.map((m) => m.name)).toContain("gyms");
    expect(collectIndexes().gyms_meta).toEqual([{ key: { gymId: 1 }, unique: true }]);
  });

  it("creates a module's indexes, idempotently", async () => {
    await ensureIndexes(db, [widgets]);
    await ensureIndexes(db, [widgets]);
    const names = (await db.collection("widgets").indexes()).map((i) => i.name);
    expect(names).toContain("gym_name");
  });

  it("mounts a module's root routes under /api/v1", async () => {
    const res = await request(app).get("/api/v1/me/widgets");
    expect(res.status).toBe(200);
    expect(res.body.user).toBe(userId.toHexString());
  });

  it("mounts a module's gym routes behind resolveGym", async () => {
    const ok = await request(app).get("/api/v1/gyms/w-gym/widgets");
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ gym: "w-gym", role: "staff" });

    const missing = await request(app).get("/api/v1/gyms/other-gym/widgets");
    expect(missing.status).toBe(404);
  });

  it("keeps existing module routes working alongside new ones", async () => {
    const res = await request(app).get("/api/v1/me/gyms");
    expect(res.status).toBe(200);
    expect(res.body.gyms.map((g) => g.slug)).toEqual(["w-gym"]);
  });
});
