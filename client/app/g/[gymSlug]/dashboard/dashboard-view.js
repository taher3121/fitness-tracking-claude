"use client";

import { Activity, CalendarDays, CreditCard, Users } from "lucide-react";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { ROLE_LABELS, useCurrentGym } from "@/components/shell/gym-context";

// Placeholder KPIs: real numbers arrive with the members (Phase 2),
// attendance (Phase 3), classes (Phase 4) and reports (Phase 7) features.
const KPIS = [
  { label: "Active members", icon: Users, phase: "Members" },
  { label: "Check-ins today", icon: Activity, phase: "Attendance" },
  { label: "Classes this week", icon: CalendarDays, phase: "Classes" },
  { label: "Revenue this month", icon: CreditCard, phase: "Payments" },
];

export function DashboardView() {
  const { gym, membership } = useCurrentGym();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Welcome to {gym.name}</h1>
        <Badge variant="brand">{ROLE_LABELS[membership.role] ?? membership.role}</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {KPIS.map(({ label, icon: Icon, phase }) => (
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
          <CardDescription>
            Your workspace is ready. Member management, check-ins, classes and reports will appear
            here as they are added.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
