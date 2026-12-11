import { GymPage } from "@/components/shell/gym-shell";
import { NewMemberView } from "@/components/members/member-pages";

export const metadata = { title: "Add member" };

export default function NewMemberPage() {
  return (
    <GymPage>
      <NewMemberView />
    </GymPage>
  );
}
