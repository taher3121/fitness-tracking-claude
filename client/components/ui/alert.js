import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  info: { className: "border-sky-200 bg-sky-50 text-sky-900", Icon: Info },
  success: { className: "border-emerald-200 bg-emerald-50 text-emerald-900", Icon: CheckCircle2 },
  warning: { className: "border-amber-200 bg-amber-50 text-amber-900", Icon: AlertTriangle },
  error: { className: "border-red-200 bg-red-50 text-red-900", Icon: XCircle },
};

/**
 * Inline message. Errors and warnings use role="alert" so screen readers announce them
 * as soon as they appear (e.g. a failed form submit).
 */
export function Alert({ variant = "info", title, className, children, ...props }) {
  const { className: variantClass, Icon } = VARIANTS[variant];
  const urgent = variant === "error" || variant === "warning";
  return (
    <div
      role={urgent ? "alert" : "status"}
      className={cn("flex gap-3 rounded-md border p-4 text-sm", variantClass, className)}
      {...props}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="flex flex-col gap-1">
        {title && <p className="font-medium">{title}</p>}
        {children && <div>{children}</div>}
      </div>
    </div>
  );
}
