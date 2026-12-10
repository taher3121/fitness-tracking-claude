/**
 * Better Auth invitation error codes → what the page shows.
 * Better Auth returns INVITATION_NOT_FOUND for missing, expired, canceled, rejected and
 * already-accepted invitations alike, so the message covers all of those.
 */
export const INVITATION_ERRORS = {
  INVITATION_NOT_FOUND: {
    kind: "invalid",
    title: "This invitation is no longer valid",
    message:
      "It may have expired, been canceled, or already been used. Ask the gym to send you a new invitation.",
  },
  YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: {
    kind: "wrong-account",
    title: "This invitation is for a different email",
    message: "Sign in with the email address the invitation was sent to.",
  },
  EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION: {
    kind: "verify",
    title: "Verify your email first",
    message: "Open the verification link we sent you, then come back to this invitation.",
  },
  EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION: {
    kind: "verify",
    title: "Verify your email first",
    message: "Open the verification link we sent you, then come back to this invitation.",
  },
  ORGANIZATION_NOT_FOUND: {
    kind: "invalid",
    title: "This gym no longer exists",
    message: "The gym that invited you has been removed.",
  },
  INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION: {
    kind: "invalid",
    title: "This invitation is no longer valid",
    message: "The person who invited you is no longer part of the gym. Ask the gym for a new one.",
  },
  ORGANIZATION_MEMBERSHIP_LIMIT_REACHED: {
    kind: "invalid",
    title: "This gym is full",
    message: "The gym has reached its member limit. Contact the gym.",
  },
};

/** Normalizes a Better Auth client error ({ code, message, status }) into what the UI shows. */
export function describeInvitationError(error) {
  const known = INVITATION_ERRORS[error?.code];
  if (known) return known;
  if (error?.status === 429) {
    return {
      kind: "retry",
      title: "Too many attempts",
      message: "Please wait a moment and try again.",
    };
  }
  return {
    kind: "retry",
    title: "Something went wrong",
    message: "We couldn't load this invitation. Please try again.",
  };
}
