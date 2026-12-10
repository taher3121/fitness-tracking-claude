/**
 * Only same-origin relative paths are allowed as post-auth redirect targets, so a crafted
 * link like /sign-in?next=https://evil.test (or //evil.test, /\evil.test) can't send
 * users off-site.
 */
export function safeNext(value, fallback = "/") {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}

/** Keeps ?next= when linking between the auth pages. */
export function withNext(path, next) {
  const target = safeNext(next, "");
  return target ? `${path}?next=${encodeURIComponent(target)}` : path;
}

const MESSAGES = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don't match. Please try again.",
  USER_ALREADY_EXISTS: "An account with this email already exists. Try signing in instead.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
    "An account with this email already exists. Try signing in instead.",
  EMAIL_NOT_VERIFIED: "Please verify your email first. We've sent you a verification link.",
  INVALID_EMAIL: "Please enter a valid email address.",
  PASSWORD_TOO_SHORT: "Password must be at least 8 characters.",
  PASSWORD_TOO_LONG: "Password must be at most 128 characters.",
  INVALID_TOKEN: "This reset link is invalid or has expired. Please request a new one.",
};

/** Friendly message for a Better Auth client error ({ code, message, status }). */
export function authErrorMessage(error) {
  if (!error) return null;
  if (error.status === 429) return "Too many attempts. Please wait a moment and try again.";
  return (
    MESSAGES[error.code] ??
    (error.status >= 500 || !error.status
      ? "Something went wrong on our side. Please try again."
      : error.message || "Something went wrong. Please try again.")
  );
}
