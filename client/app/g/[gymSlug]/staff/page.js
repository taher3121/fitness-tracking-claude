import { GymPage } from "@/components/shell/gym-shell";
import { StaffView } from "@/components/staff/staff-view";

export const metadata = { title: "Staff" };

export default function StaffPage() {
  return (
    <GymPage>
      <StaffView />
    </GymPage>
  );
}
