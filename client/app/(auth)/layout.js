import Link from "next/link";
import { Dumbbell } from "lucide-react";

/** Centered, mobile-friendly frame shared by sign-in, sign-up and password reset. */
export default function AuthLayout({ children }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-muted/40 px-4 py-10">
      <Link
        href="/"
        className="mb-6 flex items-center gap-2 text-lg font-semibold tracking-tight"
        aria-label="GymOS home"
      >
        <Dumbbell className="size-6 text-brand" aria-hidden />
        GymOS
      </Link>
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}
