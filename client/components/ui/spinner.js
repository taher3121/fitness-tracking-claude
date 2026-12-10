import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const SIZES = { sm: "size-4", md: "size-5", lg: "size-8" };

/** Spinning indicator. Pass `label` for a standalone spinner screen readers announce. */
export function Spinner({ size = "md", label, className }) {
  return (
    <span role={label ? "status" : undefined} className="inline-flex items-center">
      <Loader2 className={cn("animate-spin", SIZES[size], className)} aria-hidden />
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
