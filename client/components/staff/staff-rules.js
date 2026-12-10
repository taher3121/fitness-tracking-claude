// Relative import (not "@/") so `node --test` can load this file without the Next.js alias.
import { GYM_ROLES } from "../../lib/permissions.js";

/** Pure rules for the staff page (no React), so they can be unit-tested. */

export const ROLE_LABELS = {
  owner: "Owner",
  staff: "Staff",
  trainer: "Trainer",
  member: "Member",
};

export const ROLE_OPTIONS = GYM_ROLES.map((value) => ({ value, label: ROLE_LABELS[value] }));

export const ROLE_BADGE = {
  owner: "brand",
  staff: "neutral",
  trainer: "neutral",
  member: "outline",
};

export const countOwners = (members) => members.filter((m) => m.role === "owner").length;

/**
 * Why the owner can't change this member's role or remove them, or null if they can.
 * The server enforces the same (and more); this explains it before the user tries.
 */
export function memberLockReason(member, { currentUserId, ownerCount }) {
  if (member.userId === currentUserId) {
    return "This is you. Another owner has to change your role or remove you.";
  }
  if (member.role === "owner" && ownerCount <= 1) {
    return "A gym needs at least one owner.";
  }
  return null;
}

/** Filters members by a search string (name or email) and a role ("" = all roles). */
export function filterMembers(members, { query = "", role = "" } = {}) {
  const q = query.trim().toLowerCase();
  return members.filter((m) => {
    if (role && m.role !== role) return false;
    if (!q) return true;
    return (
      m.user?.name?.toLowerCase().includes(q) || m.user?.email?.toLowerCase().includes(q) || false
    );
  });
}

/** Pending invitations only, newest first, each marked expired or not. */
export function pendingInvitations(invitations, now = new Date()) {
  return invitations
    .filter((inv) => inv.status === "pending")
    .map((inv) => ({ ...inv, expired: new Date(inv.expiresAt) <= now }))
    .sort((a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0));
}

const MESSAGES = {
  USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION: "This person is already part of the gym.",
  USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
    "This person already has a pending invitation. Use Resend in the invitations list.",
  YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER: "A gym needs at least one owner.",
  YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER: "A gym needs at least one owner.",
  YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION: "Only the gym owner can invite people.",
  YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
    "You are not allowed to invite someone with this role.",
  YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER: "You are not allowed to change this person's role.",
  YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER: "You are not allowed to remove this person.",
  MEMBER_NOT_FOUND: "This person is no longer part of the gym.",
  INVITATION_NOT_FOUND: "This invitation no longer exists.",
};

/** Friendly message for a Better Auth client error ({ code, message, status }). */
export function staffErrorMessage(error) {
  if (!error) return null;
  if (error.status === 429) return "Too many requests. Please wait a moment and try again.";
  if (MESSAGES[error.code]) return MESSAGES[error.code];
  if (!error.status || error.status >= 500) return "Something went wrong. Please try again.";
  return error.message || "Something went wrong. Please try again.";
}

export function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
