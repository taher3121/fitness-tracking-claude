import { describe, expect, it, vi } from "vitest";
import { PERMISSIONS, can, capabilitiesFor } from "../src/lib/permissions.js";
import { PERMISSIONS as CLIENT_PERMISSIONS } from "../../client/lib/permissions.js";
import { requirePermission } from "../src/middleware/gym.js";

describe("permissions", () => {
  it("matches the roles table in plan.md", () => {
    expect(capabilitiesFor("owner")).toHaveLength(10);
    expect(can("staff", "payments:read")).toBe(true);
    expect(can("trainer", "payments:read")).toBe(false);
    expect(can("staff", "members:read_all")).toBe(true);
    expect(can("trainer", "members:read_all")).toBe(false);
    expect(can("staff", "members:write")).toBe(true);
    expect(can("staff", "plans:manage")).toBe(false);
    expect(can("trainer", "plans:manage")).toBe(true);
    expect(can("trainer", "payments:write")).toBe(false);
    expect(capabilitiesFor("member")).toEqual([]);
  });

  it("is mirrored exactly by client/lib/permissions.js", () => {
    expect(CLIENT_PERMISSIONS).toEqual(PERMISSIONS);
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
