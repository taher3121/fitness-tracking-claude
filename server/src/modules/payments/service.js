/**
 * Receipt numbers look like "IT-000123": a per-gym prefix (initials of the gym name,
 * fixed when the gym's first payment is recorded) and a per-gym sequence.
 */
export function receiptPrefix(gymName = "", slug = "") {
  const initials = gymName
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 3);
  if (initials.length >= 2) return initials;
  const fromSlug = slug
    .replace(/[^a-z0-9]/gi, "")
    .toUpperCase()
    .slice(0, 3);
  return fromSlug.length >= 2 ? fromSlug : "RC";
}

export const formatReceiptNo = (prefix, seq) => `${prefix}-${String(seq).padStart(6, "0")}`;

/**
 * What a member owes: per membership, amount − payments linked to it (never below 0).
 * Canceled memberships owe nothing. Payments not linked to a membership don't reduce dues.
 */
export function computeDues(memberships, paidByMembershipId) {
  const items = memberships.map((m) => {
    const paid = paidByMembershipId.get(m._id.toHexString()) ?? 0;
    const due = m.status === "canceled" ? 0 : Math.max(0, m.amount - paid);
    return { membership: m, paid, due };
  });
  return { items, totalDue: items.reduce((sum, i) => sum + i.due, 0) };
}
