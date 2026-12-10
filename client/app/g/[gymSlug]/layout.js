import { Suspense } from "react";
import { GymShell, ShellSkeleton } from "@/components/shell/gym-shell";

/**
 * Gym workspace layout. The gym slug is only known at request time, so the shell
 * (which reads useParams/usePathname) renders inside <Suspense> as cacheComponents requires.
 */
export default function GymLayout({ children }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <GymShell>{children}</GymShell>
    </Suspense>
  );
}
