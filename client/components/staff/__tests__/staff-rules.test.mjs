import { test } from "node:test";
import assert from "node:assert/strict";
import {
  filterMembers,
  memberLockReason,
  pendingInvitations,
  staffErrorMessage,
} from "../staff-rules.js";

const m = (id, role, userId, name, email) => ({ id, role, userId, user: { name, email } });
const members = [
  m("1", "owner", "u1", "Olivia Owner", "o@x.test"),
  m("2", "trainer", "u2", "Tom Trainer", "tom@x.test"),
  m("3", "member", "u3", "Max Member", "max@x.test"),
];

test("memberLockReason: self and last owner are locked, others are not", () => {
  assert.match(memberLockReason(members[0], { currentUserId: "u1", ownerCount: 1 }), /This is you/);
  assert.match(
    memberLockReason(members[0], { currentUserId: "u9", ownerCount: 1 }),
    /at least one owner/,
  );
  assert.equal(memberLockReason(members[0], { currentUserId: "u9", ownerCount: 2 }), null);
  assert.equal(memberLockReason(members[1], { currentUserId: "u1", ownerCount: 1 }), null);
});

test("filterMembers: by name, email (case-insensitive) and role", () => {
  assert.deepEqual(
    filterMembers(members, { query: "tom" }).map((x) => x.id),
    ["2"],
  );
  assert.deepEqual(
    filterMembers(members, { query: "MAX@X" }).map((x) => x.id),
    ["3"],
  );
  assert.deepEqual(
    filterMembers(members, { role: "owner" }).map((x) => x.id),
    ["1"],
  );
  assert.equal(filterMembers(members, { query: "  " }).length, 3);
  assert.equal(filterMembers(members, { query: "tom", role: "member" }).length, 0);
});

test("pendingInvitations: only pending, newest first, expired flagged", () => {
  const now = new Date("2026-12-10T00:00:00Z");
  const list = pendingInvitations(
    [
      { id: "a", status: "pending", createdAt: "2026-12-01", expiresAt: "2026-12-08" },
      { id: "b", status: "accepted", createdAt: "2026-12-05", expiresAt: "2026-12-12" },
      { id: "c", status: "pending", createdAt: "2026-12-09", expiresAt: "2026-12-16" },
    ],
    now,
  );
  assert.deepEqual(
    list.map((i) => [i.id, i.expired]),
    [
      ["c", false],
      ["a", true],
    ],
  );
});

test("staffErrorMessage: friendly text for known codes, safe fallback otherwise", () => {
  assert.match(
    staffErrorMessage({ code: "USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION", status: 400 }),
    /pending invitation/,
  );
  assert.match(
    staffErrorMessage({ code: "YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER", status: 400 }),
    /at least one owner/,
  );
  assert.equal(
    staffErrorMessage({ status: 500, message: "boom" }),
    "Something went wrong. Please try again.",
  );
  assert.match(staffErrorMessage({ status: 429 }), /Too many/);
});
