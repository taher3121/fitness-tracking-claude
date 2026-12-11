import { Suspense } from "react";
import { GymPage } from "@/components/shell/gym-shell";
import { ListSkeleton } from "@/components/shell/page-states";
import { MembersView } from "@/components/members/members-view";

export const metadata = { title: "Members" };

export default function MembersPage() {
  // MembersView reads the URL query (useSearchParams), so cacheComponents needs Suspense.
  return (
    <GymPage>
      <Suspense fallback={<ListSkeleton rows={5} />}>
        <MembersView />
      </Suspense>
    </GymPage>
  );
}
