import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { setupTestApp } from "./helpers/app.js";

describe("API basics", () => {
  let ctx;
  beforeAll(async () => {
    ctx = await setupTestApp();
  });
  afterAll(async () => {
    await ctx.teardown();
  });

  it("GET /api/health reports ok with database up", async () => {
    const res = await request(ctx.app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", db: "up" });
  });

  it("returns the standard error shape for unknown routes", async () => {
    const res = await request(ctx.app).get("/api/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("rejects malformed JSON with 400", async () => {
    const res = await request(ctx.app)
      .post("/api/health")
      .set("Content-Type", "application/json")
      .send("{bad json");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("BAD_JSON");
  });
});
