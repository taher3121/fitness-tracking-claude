import { ObjectId } from "mongodb";

/** Parses a 24-char hex id. Returns null for anything else, so callers can answer 404. */
export function parseObjectId(value) {
  if (value instanceof ObjectId) return value;
  return typeof value === "string" && /^[a-f\d]{24}$/i.test(value) ? new ObjectId(value) : null;
}

/** Escapes user input for use inside a RegExp (search boxes). */
export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
