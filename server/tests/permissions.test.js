import { describe, expect, it } from "vitest";
import { can, capabilitiesFor } from "../src/lib/permissions.js";
import { requirePermission } from "../src/middleware/gym.js";

describe("permissions", () => {
  it("matches the roles table in plan.md", () => {
    expect(capabilitiesFor("owner")).toHaveLength(8);
    expect(can("staff", "members:write")).toBe(true);
    expect(can("staff", "plans:manage")).toBe(false);
    expect(can("trainer", "plans:manage")).toBe(true);
    expect(can("trainer", "payments:write")).toBe(false);
    expect(capabilitiesFor("member")).toEqual([]);
  });

  it("throws on unknown capabilities so typos fail loudly", () => {
    expect(() => can("owner", "members:wirte")).toThrow(/Unknown capability/);
  });

  it("requirePermission passes or throws 403", () => {
    const next = () => "next";
    const mw = requirePermission("members:write");
    expect(mw({ membership: { role: "staff" } }, {}, next)).toBe("next");
    expect(() => mw({ membership: { role: "member" } }, {}, next)).toThrow(
      expect.objectContaining({ status: 403 }),
    );
  });
});
