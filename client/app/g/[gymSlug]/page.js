"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Spinner } from "@/components/ui";

/** /g/[gymSlug] has no page of its own: go to the dashboard. */
export default function GymIndexPage() {
  const { gymSlug } = useParams();
  const router = useRouter();

  useEffect(() => {
    router.replace(`/g/${gymSlug}/dashboard`);
  }, [gymSlug, router]);

  return (
    <div className="flex justify-center p-8">
      <Spinner label="Opening dashboard" />
    </div>
  );
}
