"use client";

import { Badge } from "@/components/ui";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days left until `endsAt` (rounded up), never below 0. */
export function daysLeft(endsAt, now = Date.now()) {
  const end = new Date(endsAt).getTime();
  if (Number.isNaN(end)) return null;
  return Math.max(0, Math.ceil((end - now) / DAY_MS));
}

/** "Trial: N days left" while the gym is trialing; nothing otherwise. */
export function TrialBadge({ gym, className }) {
  if (gym.subscriptionStatus !== "trialing") return null;
  const days = daysLeft(gym.trialEndsAt);
  if (days === null) return null;

  if (days === 0) {
    return (
      <Badge variant="danger" className={className}>
        Trial ended
      </Badge>
    );
  }
  return (
    <Badge variant={days <= 3 ? "warning" : "brand"} className={className}>
      Trial: {days} {days === 1 ? "day" : "days"} left
    </Badge>
  );
}
