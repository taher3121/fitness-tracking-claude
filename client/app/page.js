import { HomeGate } from "@/components/home/home-gate";
import { Landing } from "@/components/home/landing";

/**
 * "/": signed-out visitors see the landing page; signed-in users are sent to
 * onboarding, their only gym, or a gym picker (see HomeGate).
 */
export default function Home() {
  return (
    <HomeGate>
      <Landing />
    </HomeGate>
  );
}
