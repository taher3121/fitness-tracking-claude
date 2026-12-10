"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { useCurrentGym } from "./gym-context";
import { GymSwitcher } from "./gym-switcher";
import { NavIcon } from "./nav-icons";
import { TrialBadge } from "./trial-badge";
import { UserMenu } from "./user-menu";

const SECTIONS = [
  { id: "gym", label: null },
  { id: "me", label: "Me" },
];

/** NAV_ITEMS the user's role may see (capability null = everyone). */
export function visibleNavItems(items, hasCapability) {
  return items.filter((item) => item.capability === null || hasCapability(item.capability));
}

/** True when `pathname` is the item's page or a page below it. */
export function isActive(pathname, href) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({ onNavigate }) {
  const { gym, hasCapability } = useCurrentGym();
  const pathname = usePathname();
  const base = `/g/${gym.slug}`;
  const items = visibleNavItems(NAV_ITEMS, hasCapability);

  return (
    <nav aria-label="Gym" className="flex flex-col gap-4">
      {SECTIONS.map((section) => {
        const sectionItems = items.filter((i) => (i.section ?? "gym") === section.id);
        if (!sectionItems.length) return null;
        return (
          <div key={section.id} className="flex flex-col gap-1">
            {section.label && (
              <p className="px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {section.label}
              </p>
            )}
            <ul className="flex flex-col gap-0.5">
              {sectionItems.map((item) => {
                const href = `${base}/${item.href}`;
                const active = isActive(pathname, href);
                return (
                  <li key={item.href}>
                    <Link
                      href={href}
                      onNavigate={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-2 rounded-md px-2 py-2 text-sm font-medium transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "bg-brand-soft text-brand-hover"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <NavIcon name={item.icon} className="size-4" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

/** Sidebar contents, shared by the desktop sidebar and the mobile drawer. */
export function SidebarContent({ onNavigate }) {
  const { gym } = useCurrentGym();
  return (
    <div className="flex h-full flex-col gap-4 p-3">
      <GymSwitcher onNavigate={onNavigate} />
      <TrialBadge gym={gym} className="self-start" />
      <div className="flex-1 overflow-y-auto">
        <NavLinks onNavigate={onNavigate} />
      </div>
      <div className="border-t border-border pt-3">
        <UserMenu />
      </div>
    </div>
  );
}
