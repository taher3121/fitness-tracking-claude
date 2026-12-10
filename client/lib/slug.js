/**
 * Gym slug rules. A slug is the gym's URL segment: /g/{slug}/...
 * Lowercase ASCII letters, digits and single hyphens; 3–40 chars; no leading/trailing hyphen.
 * Plain module (no React), so it can be unit-tested with `node --test`.
 */
export const SLUG_MIN = 3;
export const SLUG_MAX = 40;

/** Words that would be confusing or collide with app routes if used as a gym URL. */
export const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "app",
  "auth",
  "billing",
  "dashboard",
  "g",
  "gym",
  "gyms",
  "help",
  "login",
  "logout",
  "me",
  "new",
  "onboarding",
  "pricing",
  "settings",
  "sign-in",
  "sign-up",
  "signin",
  "signup",
  "support",
  "www",
]);

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Turns any text (e.g. a gym name) into a slug candidate. May return "" for symbol-only input. */
export function slugify(text) {
  return String(text ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip accents: "Café" -> "Cafe"
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, "");
}

/** Returns an error message for an invalid slug, or null when it is valid. */
export function slugError(slug) {
  if (!slug) return "Choose a web address for your gym";
  if (slug.length < SLUG_MIN) return `Use at least ${SLUG_MIN} characters`;
  if (slug.length > SLUG_MAX) return `Use at most ${SLUG_MAX} characters`;
  if (!SLUG_PATTERN.test(slug)) {
    return "Use lowercase letters, numbers and single hyphens (no hyphen at the start or end)";
  }
  if (RESERVED_SLUGS.has(slug)) return "This address is reserved. Please choose another";
  return null;
}

export const isValidSlug = (slug) => slugError(slug) === null;
