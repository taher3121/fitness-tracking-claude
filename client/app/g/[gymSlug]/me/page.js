import { GymPage } from "@/components/shell/gym-shell";
import { MyMembershipView } from "./my-membership-view";

export const metadata = { title: "My membership" };

export default function MyMembershipPage() {
  return (
    <GymPage>
      <MyMembershipView />
    </GymPage>
  );
}
