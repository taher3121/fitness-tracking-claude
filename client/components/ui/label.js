import { cn } from "@/lib/utils";

/** Form label. Pass htmlFor (FormField does this for you). */
export function Label({ className, ...props }) {
  return <label className={cn("text-sm font-medium leading-none", className)} {...props} />;
}
