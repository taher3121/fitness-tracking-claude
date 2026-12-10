import { RequireAuth } from "@/components/require-auth";
import { CreateGymForm } from "@/components/onboarding/create-gym-form";

export const metadata = { title: "Set up your gym" };

/** Create a gym (the signed-in user becomes its owner). Also used to add another gym. */
export default function OnboardingPage() {
  return (
    <RequireAuth>
      <CreateGymForm />
    </RequireAuth>
  );
}
