"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { useCurrentGym } from "@/components/shell/gym-context";
import { RequireCapability } from "@/components/shell/no-access";

export function SettingsView() {
  return (
    <RequireCapability capability="gym:manage">
      <SettingsContent />
    </RequireCapability>
  );
}

/** Owner placeholder: gym profile, timezone and currency editing come later. */
function SettingsContent() {
  const { gym } = useCurrentGym();
  const rows = [
    ["Gym name", gym.name],
    ["Workspace URL", `/g/${gym.slug}`],
    ["Timezone", gym.timezone],
    ["Currency", gym.currency],
    ["Plan", gym.plan],
  ];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <Card>
        <CardHeader>
          <CardTitle as="h2">Gym profile</CardTitle>
          <CardDescription>Editing these comes in a later update.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 sm:grid-cols-[10rem_1fr]">
            {rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="text-sm font-medium">{value ?? "—"}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
