"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { Menu as MenuIcon, X } from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { useGym } from "@/lib/queries";
import { RequireAuth } from "@/components/require-auth";
import {
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { GymProvider, makeGymState, useGymState } from "./gym-context";
import { SidebarContent } from "./sidebar";
import { TrialBadge } from "./trial-badge";

/**
 * Layout part of the gym workspace (/g/[gymSlug]/*). Loads the gym and shares its state.
 *
 * It ALWAYS renders {children}: with cacheComponents, Next.js validates that every
 * segment can navigate instantly, and a layout that withholds children (auth guard,
 * loading state) drops the page segment. Guarding is done per page by <GymPage>.
 * The sidebar/top bar appear once the gym is ready.
 *
 * Reads useParams/usePathname, so the layout renders it inside <Suspense>.
 */
export function GymShell({ children }) {
  const { gymSlug } = useParams();
  const { data: session, isPending: sessionPending } = useSession();
  const signedOut = !sessionPending && !session;
  const query = useGym(gymSlug, { enabled: Boolean(session) });
  const { data, error, isPending, isRefetching, refetch } = query;

  const state = useMemo(
    () => makeGymState({ signedOut, query: { data, error, isPending, isRefetching, refetch } }),
    [signedOut, data, error, isPending, isRefetching, refetch],
  );

  return (
    <GymProvider value={state}>
      {state.status === "ready" ? <WorkspaceLayout>{children}</WorkspaceLayout> : children}
    </GymProvider>
  );
}

/**
 * Wrap every gym workspace page's content in this. It handles signed-out redirects,
 * loading, "gym not found" (also used when the user isn't a member) and load errors,
 * and renders `children` only once the gym is ready (so useCurrentGym() is safe).
 */
export function GymPage({ children }) {
  return (
    <RequireAuth>
      <GymGate>{children}</GymGate>
    </RequireAuth>
  );
}

function GymGate({ children }) {
  const state = useGymState();
  switch (state.status) {
    case "ready":
      return children;
    case "notFound":
      return <GymNotFound />;
    case "error":
      return (
        <CenteredCard
          title="Couldn't load this gym"
          description={state.error?.message ?? "Something went wrong."}
        >
          <Button onClick={() => state.refetch()} loading={state.isRefetching}>
            Try again
          </Button>
        </CenteredCard>
      );
    default:
      return <ShellSkeleton />;
  }
}

function WorkspaceLayout({ children }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const { gym } = useGymState();

  return (
    <div className="flex min-h-screen bg-zinc-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-border bg-background lg:block">
        <SidebarContent />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-background px-3 lg:hidden">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <MenuIcon className="size-5" aria-hidden />
          </Button>
          <span className="min-w-0 flex-1 truncate font-semibold">{gym.name}</span>
          <TrialBadge gym={gym} />
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      <MobileDrawer open={drawerOpen} onClose={closeDrawer} />
    </div>
  );
}

/**
 * Mobile navigation drawer on a native <dialog> (focus trap + Escape for free).
 * Closes on: Escape, backdrop click, the close button, any navigation, and when the
 * route is hidden by cacheComponents' <Activity>.
 */
function MobileDrawer({ open, onClose }) {
  const ref = useRef(null);
  const pathname = usePathname();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Any route change (including back/forward) closes the drawer.
  useEffect(() => {
    onClose();
  }, [pathname, onClose]);

  // Close when the route is hidden (effects are cleaned up on hide).
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      dialog?.close();
      onClose();
    };
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      aria-label="Navigation"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-0 h-full max-h-none w-72 max-w-[85vw] border-r border-border bg-background p-0 text-foreground backdrop:bg-black/40 lg:hidden"
    >
      {open && (
        <div className="relative h-full">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="absolute right-2 top-2 z-10 rounded-md p-1 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" aria-hidden />
          </button>
          <SidebarContent onNavigate={onClose} />
        </div>
      )}
    </dialog>
  );
}

/** Placeholder while the gym loads; mirrors the shell layout to avoid a jump. */
export function ShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-zinc-50" aria-busy="true" aria-label="Loading gym">
      <div className="fixed inset-y-0 left-0 hidden w-64 border-r border-border bg-background p-3 lg:block">
        <div className="h-12 animate-pulse rounded-md bg-muted" />
        <div className="mt-6 space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-8 animate-pulse rounded-md bg-muted" />
          ))}
        </div>
      </div>
      <div className="flex-1 p-4 sm:p-6 lg:p-8 lg:pl-72">
        <div className="h-8 w-48 animate-pulse rounded-md bg-muted" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      </div>
    </div>
  );
}

function CenteredCard({ title, description, children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader className="items-center">
          <CardTitle as="h1">{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent className="flex justify-center gap-2">{children}</CardContent>
      </Card>
    </div>
  );
}

function GymNotFound() {
  return (
    <CenteredCard
      title="Gym not found"
      description="This gym doesn't exist, or you don't have access to it."
    >
      <Link href="/" className={buttonVariants()}>
        Go to your gyms
      </Link>
    </CenteredCard>
  );
}
