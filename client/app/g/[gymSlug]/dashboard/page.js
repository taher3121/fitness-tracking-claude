import { GymPage } from "@/components/shell/gym-shell";
import { DashboardView } from "./dashboard-view";

export const metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <GymPage>
      <DashboardView />
    </GymPage>
  );
}
