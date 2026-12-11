import { Circle, IdCard, LayoutDashboard, Settings, Users, UsersRound } from "lucide-react";

/**
 * lucide icons used by NAV_ITEMS (client/lib/nav.js), by name.
 * Only the icons listed here are bundled: add the import + entry when a feature
 * adds a nav item with a new icon. Unknown names fall back to a neutral dot.
 */
const ICONS = { LayoutDashboard, Users, UsersRound, Settings, IdCard };

export function NavIcon({ name, className }) {
  const Icon = ICONS[name] ?? Circle;
  return <Icon className={className} aria-hidden />;
}
