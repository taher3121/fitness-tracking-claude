import { cn } from "@/lib/utils";

export const controlClass =
  "flex h-10 w-full rounded-md border border-border bg-background px-3 py-2 text-sm " +
  "placeholder:text-muted-foreground " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:border-transparent " +
  "disabled:cursor-not-allowed disabled:opacity-50 " +
  "aria-invalid:border-red-500 aria-invalid:focus-visible:ring-red-500";

/** Text input. Works with react-hook-form's register() (ref is a regular prop in React 19). */
export function Input({ className, type = "text", ...props }) {
  return <input type={type} className={cn(controlClass, className)} {...props} />;
}
