import { cn } from "@/lib/utils";
import { Spinner } from "./spinner";

const BASE =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-colors " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 " +
  "disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0";

const VARIANTS = {
  primary: "bg-brand text-brand-foreground hover:bg-brand-hover",
  secondary: "bg-muted text-foreground hover:bg-zinc-200",
  outline: "border border-border bg-background hover:bg-muted",
  ghost: "hover:bg-muted",
  destructive: "bg-red-600 text-white hover:bg-red-700",
};

const SIZES = {
  sm: "h-8 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-6 text-base",
  icon: "size-10",
};

/** Class names for a button look; use on <Link> to style links as buttons. */
export function buttonVariants({ variant = "primary", size = "md", className } = {}) {
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}

/**
 * Button. `loading` disables it and shows a spinner (keeps its label for screen readers).
 * Defaults to type="button" so it never submits a form by accident; pass type="submit".
 */
export function Button({
  variant,
  size,
  loading = false,
  disabled,
  type = "button",
  className,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={buttonVariants({ variant, size, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Spinner size="sm" />}
      {children}
    </button>
  );
}
