import { Suspense } from "react";
import { GymPage } from "@/components/shell/gym-shell";
import { ListSkeleton } from "@/components/shell/page-states";
import { EditMemberView } from "@/components/members/member-pages";

export const metadata = { title: "Edit member" };

export default function EditMemberPage() {
  return (
    <GymPage>
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <EditMemberView />
      </Suspense>
    </GymPage>
  );
}
