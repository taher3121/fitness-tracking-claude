import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ageOn,
  fieldErrors,
  formatDay,
  initials,
  listSearch,
  memberErrorMessage,
  pageRange,
  parseListParams,
  toApiQuery,
  toFormValues,
  toPayload,
} from "../member-rules.js";

const params = (s) => new URLSearchParams(s);
const ID = "a".repeat(24);

test("parseListParams reads and cleans the URL", () => {
  assert.deepEqual(parseListParams(params("")), { q: "", status: "", trainer: "", page: 1 });
  assert.deepEqual(parseListParams(params(`q=jane&status=archived&trainer=${ID}&page=3`)), {
    q: "jane",
    status: "archived",
    trainer: ID,
    page: 3,
  });
  assert.deepEqual(parseListParams(params("status=deleted&trainer=x&page=-2")), {
    q: "",
    status: "",
    trainer: "",
    page: 1,
  });
});

test("listSearch builds the URL, dropping defaults and resetting page on filter change", () => {
  const current = { q: "jane", status: "", trainer: "", page: 3 };
  assert.equal(listSearch(current, { page: 4 }), "?q=jane&page=4");
  assert.equal(listSearch(current, { status: "inactive" }), "?q=jane&status=inactive");
  assert.equal(listSearch(current, { q: "" }), "");
});

test("toApiQuery maps the URL state to the API", () => {
  assert.deepEqual(toApiQuery({ q: "", status: "", trainer: ID, page: 2 }), {
    q: undefined,
    status: undefined,
    trainerId: ID,
    page: 2,
    limit: 20,
  });
});

test("pageRange", () => {
  assert.deepEqual(pageRange({ page: 2, limit: 20, total: 57 }), { from: 21, to: 40 });
  assert.deepEqual(pageRange({ page: 3, limit: 20, total: 57 }), { from: 41, to: 57 });
  assert.deepEqual(pageRange({ page: 1, limit: 20, total: 0 }), { from: 0, to: 0 });
});

test("calendar days are formatted in UTC, so the date never shifts", () => {
  assert.equal(formatDay("1990-04-02T00:00:00.000Z", "en-US"), "Apr 2, 1990");
  assert.equal(formatDay("2026-01-01", "en-US"), "Jan 1, 2026");
  assert.equal(formatDay(null), "—");
});

test("ageOn counts birthdays correctly", () => {
  const today = new Date("2026-04-02T10:00:00Z");
  assert.equal(ageOn("1990-04-02", today), 36);
  assert.equal(ageOn("1990-04-03", today), 35);
  assert.equal(ageOn(null, today), null);
});

test("initials", () => {
  assert.equal(initials("Jane Mary Doe"), "JM");
  assert.equal(initials("bob"), "B");
  assert.equal(initials(""), "?");
});

test("form values round-trip, empty fields become null", () => {
  const member = {
    name: "Jane",
    phone: null,
    email: "j@x.test",
    dob: "1990-04-02T00:00:00.000Z",
    gender: "female",
    emergencyContact: { name: "John", phone: null, relation: "spouse" },
    photoUrl: null,
    assignedTrainerId: ID,
    status: "inactive",
    joinedAt: "2026-01-05T00:00:00.000Z",
    notes: null,
  };
  const values = toFormValues(member);
  assert.equal(values.dob, "1990-04-02");
  assert.equal(values.joinedAt, "2026-01-05");
  assert.equal(values.emergencyName, "John");

  const body = toPayload({ ...values, phone: "  ", notes: " hi " }, { isNew: false });
  assert.deepEqual(body, {
    name: "Jane",
    phone: null,
    email: "j@x.test",
    dob: "1990-04-02",
    gender: "female",
    photoUrl: null,
    assignedTrainerId: ID,
    status: "inactive",
    notes: "hi",
    emergencyContact: { name: "John", phone: null, relation: "spouse" },
    joinedAt: "2026-01-05",
  });
});

test("a new member with no join date or emergency contact sends neither", () => {
  const body = toPayload({ ...toFormValues(null), name: " Max " }, { isNew: true });
  assert.equal(body.name, "Max");
  assert.equal(body.emergencyContact, null);
  assert.equal("joinedAt" in body, false);
  assert.equal(body.status, "active");
});

test("fieldErrors maps server errors to form fields", () => {
  assert.deepEqual(
    fieldErrors({
      code: "VALIDATION_ERROR",
      details: [
        { path: ["email"], message: "Invalid email" },
        { path: ["emergencyContact", "phone"], message: "Too long" },
        { path: [], message: "Nothing to update" },
      ],
    }),
    [
      ["email", "Invalid email"],
      ["emergencyPhone", "Too long"],
    ],
  );
  assert.deepEqual(
    fieldErrors({
      code: "BAD_REQUEST",
      message: "Not a trainer",
      details: { field: "assignedTrainerId" },
    }),
    [["assignedTrainerId", "Not a trainer"]],
  );
  assert.deepEqual(fieldErrors(null), []);
});

test("memberErrorMessage", () => {
  assert.match(memberErrorMessage({ status: 409, message: "Restore them first." }), /Restore/);
  assert.match(memberErrorMessage({ status: 403 }), /permission/);
  assert.match(memberErrorMessage({ status: 500 }), /Something went wrong/);
});
