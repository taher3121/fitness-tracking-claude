/** Pure rules for the members pages (no React), so they can be unit-tested. */

export const PAGE_SIZE = 20;

export const STATUS_LABELS = { active: "Active", inactive: "Inactive", archived: "Archived" };
export const STATUS_BADGE = { active: "success", inactive: "neutral", archived: "outline" };

/** Status filter on the list. "" = the default: everyone except archived. */
export const STATUS_FILTERS = [
  { value: "", label: "Active & inactive" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "archived", label: "Archived" },
];

export const GENDER_OPTIONS = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "other", label: "Other" },
];

const OBJECT_ID = /^[a-f\d]{24}$/i;
const STATUSES = new Set(["active", "inactive", "archived"]);

/** List state from the URL (?q&status&trainer&page), cleaned of bad values. */
export function parseListParams(searchParams) {
  const get = (k) => searchParams.get(k) ?? "";
  const page = Number.parseInt(get("page"), 10);
  return {
    q: get("q").slice(0, 100),
    status: STATUSES.has(get("status")) ? get("status") : "",
    trainer: OBJECT_ID.test(get("trainer")) ? get("trainer") : "",
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/** The URL query string for a list state (defaults left out). Filter changes reset page. */
export function listSearch(current, changes) {
  const next = { ...current, ...changes };
  if (!("page" in changes)) next.page = 1;
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.status) params.set("status", next.status);
  if (next.trainer) params.set("trainer", next.trainer);
  if (next.page > 1) params.set("page", String(next.page));
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/** API query for GET /members. */
export const toApiQuery = ({ q, status, trainer, page }) => ({
  q: q || undefined,
  status: status || undefined,
  trainerId: trainer || undefined,
  page,
  limit: PAGE_SIZE,
});

/** "Showing 21–40 of 57" numbers. */
export function pageRange({ page, limit, total }) {
  if (!total) return { from: 0, to: 0 };
  const from = (page - 1) * limit + 1;
  return { from: Math.min(from, total), to: Math.min(page * limit, total) };
}

/** "2026-03-01" or an ISO timestamp → "2026-03-01". */
export const toDay = (value) => (value ? String(value).slice(0, 10) : "");

/**
 * Formats a calendar date. Dates of birth and join dates are calendar days stored at
 * midnight UTC, so they are formatted in UTC: otherwise users west of UTC see the day before.
 */
export function formatDay(value, locale) {
  if (!value) return "—";
  return new Date(`${toDay(value)}T00:00:00Z`).toLocaleDateString(locale, {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function ageOn(dob, today = new Date()) {
  if (!dob) return null;
  const [y, m, d] = toDay(dob).split("-").map(Number);
  let age = today.getUTCFullYear() - y;
  const beforeBirthday =
    today.getUTCMonth() + 1 < m || (today.getUTCMonth() + 1 === m && today.getUTCDate() < d);
  if (beforeBirthday) age -= 1;
  return age;
}

export const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "?";

/** Empty form, or the form filled from a member returned by the API. */
export function toFormValues(member) {
  const ec = member?.emergencyContact ?? {};
  return {
    name: member?.name ?? "",
    phone: member?.phone ?? "",
    email: member?.email ?? "",
    dob: toDay(member?.dob),
    gender: member?.gender ?? "",
    photoUrl: member?.photoUrl ?? "",
    assignedTrainerId: member?.assignedTrainerId ?? "",
    status: member?.status === "inactive" ? "inactive" : "active",
    joinedAt: toDay(member?.joinedAt),
    notes: member?.notes ?? "",
    emergencyName: ec.name ?? "",
    emergencyPhone: ec.phone ?? "",
    emergencyRelation: ec.relation ?? "",
  };
}

/**
 * Form values → API body. Empty fields become null so editing can clear them; the
 * emergency contact is null when all three parts are empty. On create, joinedAt is left
 * out when empty (the server uses today).
 */
export function toPayload(values, { isNew }) {
  const text = (v) => (v?.trim() ? v.trim() : null);
  const emergency = {
    name: text(values.emergencyName),
    phone: text(values.emergencyPhone),
    relation: text(values.emergencyRelation),
  };
  const body = {
    name: values.name.trim(),
    phone: text(values.phone),
    email: text(values.email),
    dob: values.dob || null,
    gender: values.gender || null,
    photoUrl: text(values.photoUrl),
    assignedTrainerId: values.assignedTrainerId || null,
    status: values.status,
    notes: text(values.notes),
    emergencyContact: Object.values(emergency).some(Boolean) ? emergency : null,
  };
  if (values.joinedAt) body.joinedAt = values.joinedAt;
  else if (!isNew) delete body.joinedAt;
  return body;
}

// API field → form field, for server validation errors.
const FIELD_MAP = { emergencyContact: "emergencyName" };

/**
 * Field errors from an API error, as [[formField, message]]: zod issues
 * (VALIDATION_ERROR, details = issues) or a single { field } detail.
 */
export function fieldErrors(error) {
  if (!error) return [];
  if (error.code === "VALIDATION_ERROR" && Array.isArray(error.details)) {
    return error.details
      .filter((issue) => issue.path?.length)
      .map((issue) => {
        const [first, second] = issue.path;
        const field =
          first === "emergencyContact" && second
            ? `emergency${second[0].toUpperCase()}${second.slice(1)}`
            : (FIELD_MAP[first] ?? first);
        return [field, issue.message];
      });
  }
  if (error.details?.field) return [[error.details.field, error.message]];
  return [];
}

/** A sentence for an API error that isn't about a single field. */
export function memberErrorMessage(error) {
  if (!error) return null;
  if (error.status === 0) return error.message;
  if (error.status === 403) return "You don't have permission to do this.";
  if (error.status === 404) return "This member no longer exists.";
  if (error.status === 409) return error.message;
  if (error.status === 400) return "Some details need fixing. Check the highlighted fields.";
  return "Something went wrong. Please try again.";
}
