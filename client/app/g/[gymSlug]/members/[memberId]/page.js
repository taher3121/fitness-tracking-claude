import { Suspense } from "react";
import { GymPage } from "@/components/shell/gym-shell";
import { ListSkeleton } from "@/components/shell/page-states";
import { MemberDetailView } from "@/components/members/member-detail-view";

export const metadata = { title: "Member" };

export default function MemberPage() {
  // Reads [memberId] (useParams) and ?tab (useSearchParams): Suspense for cacheComponents.
  return (
    <GymPage>
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <MemberDetailView />
      </Suspense>
    </GymPage>
  );
}
