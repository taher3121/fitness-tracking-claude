import { describe, expect, it, vi } from "vitest";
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

  it("requirePermission calls next() for allowed roles and throws 403 otherwise", () => {
    const next = vi.fn();
    const mw = requirePermission("members:write");

    mw({ membership: { role: "staff" } }, {}, next);
    expect(next).toHaveBeenCalledOnce();

    expect(() => mw({ membership: { role: "member" } }, {}, next)).toThrow(
      expect.objectContaining({ status: 403 }),
    );
    expect(() => mw({}, {}, next)).toThrow(expect.objectContaining({ status: 403 }));
    expect(next).toHaveBeenCalledOnce();
  });
});
