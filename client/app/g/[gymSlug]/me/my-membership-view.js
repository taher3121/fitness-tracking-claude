"use client";

import { IdCard } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { useCurrentGym } from "@/components/shell/gym-context";

/** Placeholder until member self-service (P2-09): plan, expiry, payments, QR. */
export function MyMembershipView() {
  const { gym } = useCurrentGym();
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">My membership</h1>
      <Card>
        <CardHeader>
          <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft">
            <IdCard className="size-5 text-brand-hover" aria-hidden />
          </span>
          <CardTitle as="h2">Coming soon</CardTitle>
          <CardDescription>
            Your plan at {gym.name}, its expiry date, payment history and your check-in QR code will
            show here.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
