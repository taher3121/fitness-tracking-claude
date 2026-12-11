/**
 * Gym workspace navigation: the ONE list of sidebar items.
 * Each feature adds its own entries here (one line per item), so parallel work
 * doesn't collide in layout code.
 *
 * - href: path relative to /g/[gymSlug] (e.g. "members" → /g/iron-temple/members)
 * - label: text shown in the sidebar
 * - icon: lucide icon name (resolved to a component by the sidebar)
 * - capability: null = everyone in the gym; otherwise a capability from
 *   server/src/lib/permissions.js (mirrored in client/lib/permissions.js)
 * - section: "gym" (running the gym) or "me" (the signed-in person's own pages)
 */
export const NAV_ITEMS = [
  {
    href: "dashboard",
    label: "Dashboard",
    icon: "LayoutDashboard",
    capability: null,
    section: "gym",
  },
  {
    href: "members",
    label: "Members",
    icon: "UsersRound",
    capability: "members:read",
    section: "gym",
  },
  { href: "staff", label: "Staff", icon: "Users", capability: "gym:manage", section: "gym" },
  {
    href: "settings",
    label: "Settings",
    icon: "Settings",
    capability: "gym:manage",
    section: "gym",
  },
  { href: "me", label: "My membership", icon: "IdCard", capability: null, section: "me" },
];
