import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env.js";

describe("loadEnv", () => {
  it("applies defaults", () => {
    const env = loadEnv({
      MONGODB_URI: "mongodb://localhost:27017",
      BETTER_AUTH_SECRET: "x".repeat(32),
    });
    expect(env.PORT).toBe(4000);
    expect(env.CLIENT_URL).toBe("http://localhost:3000");
    expect(env.MONGODB_DB).toBe("fitness_saas");
    expect(env.JOBS_ENABLED).toBe(true);
  });

  it("parses JOBS_ENABLED as a boolean", () => {
    const base = { MONGODB_URI: "mongodb://localhost:27017", BETTER_AUTH_SECRET: "x".repeat(32) };
    expect(loadEnv({ ...base, JOBS_ENABLED: "false" }).JOBS_ENABLED).toBe(false);
    expect(loadEnv({ ...base, JOBS_ENABLED: "true" }).JOBS_ENABLED).toBe(true);
    expect(() => loadEnv({ ...base, JOBS_ENABLED: "maybe" })).toThrow(/JOBS_ENABLED/);
  });

  it("throws a readable error when MONGODB_URI is missing", () => {
    expect(() => loadEnv({ BETTER_AUTH_SECRET: "x".repeat(32) })).toThrow(/MONGODB_URI/);
  });
});
