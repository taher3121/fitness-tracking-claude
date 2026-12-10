import { GymPage } from "@/components/shell/gym-shell";
import { SettingsView } from "./settings-view";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <GymPage>
      <SettingsView />
    </GymPage>
  );
}
