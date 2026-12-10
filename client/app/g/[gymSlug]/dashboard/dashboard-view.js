"use client";

import Link from "next/link";
import {
  Activity,
  CalendarClock,
  CalendarDays,
  CreditCard,
  Dumbbell,
  IdCard,
  UserCheck,
  Users,
} from "lucide-react";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  buttonVariants,
} from "@/components/ui";
import { ROLE_LABELS, useCurrentGym } from "@/components/shell/gym-context";

/**
 * Placeholder cards: real numbers arrive with members (Phase 2), attendance (Phase 3),
 * classes (Phase 4), workouts (Phase 5) and reports (Phase 7).
 * Which view a user gets is decided by capabilities, not role names.
 */
const VIEWS = {
  // Owner / staff: people who run the gym day to day.
  operations: {
    intro: "Here's how the gym is doing.",
    cards: [
      { label: "Active members", icon: Users, phase: "Members" },
      { label: "Check-ins today", icon: Activity, phase: "Attendance" },
      { label: "Classes this week", icon: CalendarDays, phase: "Classes" },
      // Revenue is business information: only with gym:manage (owner).
      { label: "Revenue this month", icon: CreditCard, phase: "Payments", needs: "gym:manage" },
    ],
    gettingStarted:
      "Your workspace is ready. Member management, check-ins, classes and reports will appear here as they are added.",
  },
  // Trainers: their own clients and classes.
  trainer: {
    intro: "Your clients and classes at a glance.",
    cards: [
      { label: "My clients", icon: UserCheck, phase: "Members" },
      { label: "My classes today", icon: CalendarClock, phase: "Classes" },
      { label: "Plans assigned", icon: Dumbbell, phase: "Workout plans" },
    ],
    gettingStarted:
      "Your assigned members, your classes and the training plans you build will appear here as they are added.",
  },
  // Members: their own membership and training.
  member: {
    intro: "Your membership and training in one place.",
    cards: [
      { label: "My membership", icon: IdCard, phase: "Memberships" },
      { label: "My next class", icon: CalendarClock, phase: "Classes" },
      { label: "Today's workout", icon: Dumbbell, phase: "Workout plans" },
    ],
    gettingStarted:
      "Your membership details, class bookings and workouts will appear here as your gym sets them up.",
  },
};

function pickView(hasCapability) {
  if (hasCapability("members:write")) return VIEWS.operations;
  if (hasCapability("plans:manage") || hasCapability("classes:manage")) return VIEWS.trainer;
  return VIEWS.member;
}

export function DashboardView() {
  const { gym, membership, hasCapability } = useCurrentGym();
  const view = pickView(hasCapability);
  const cards = view.cards.filter((card) => !card.needs || hasCapability(card.needs));
  const isMemberView = view === VIEWS.member;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Welcome to {gym.name}</h1>
          <Badge variant="brand">{ROLE_LABELS[membership.role] ?? membership.role}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">{view.intro}</p>
      </div>

      <div
        className={
          cards.length === 4
            ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            : "grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        }
      >
        {cards.map(({ label, icon: Icon, phase }) => (
          <Card key={label}>
            <CardHeader className="flex-row items-center justify-between pb-2">
              <CardDescription>{label}</CardDescription>
              <Icon className="size-4 text-muted-foreground" aria-hidden />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold text-muted-foreground">—</p>
              <p className="mt-1 text-xs text-muted-foreground">Available once {phase} is set up</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle as="h2">Getting started</CardTitle>
          <CardDescription>{view.gettingStarted}</CardDescription>
        </CardHeader>
        {isMemberView && (
          <CardContent>
            <Link
              href={`/g/${gym.slug}/me`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <IdCard className="size-4" aria-hidden />
              View my membership
            </Link>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
