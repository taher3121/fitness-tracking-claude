"use client";

import { useEffect, useId, useLayoutEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Modal dialog on the native <dialog> element: the browser handles focus trapping,
 * the inert background and Escape. Controlled with `open` / `onOpenChange(false)`.
 *
 *   <Dialog open={open} onOpenChange={setOpen} title="Invite staff" description="...">
 *     ...form...
 *     <DialogFooter>...</DialogFooter>
 *   </Dialog>
 */
export function Dialog({ open, onOpenChange, title, description, className, children }) {
  const ref = useRef(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // With cacheComponents, Next keeps hidden routes mounted (React <Activity>).
  // Close the dialog when the route is hidden so it is not open on return.
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descId : undefined}
      // Escape and form method="dialog" fire "close"; keep parent state in sync.
      onClose={() => onOpenChange?.(false)}
      // Click on the backdrop (the dialog element itself, outside the panel) closes.
      onClick={(e) => {
        if (e.target === e.currentTarget) onOpenChange?.(false);
      }}
      className={cn(
        "m-auto w-full max-w-lg rounded-lg border border-border bg-background p-0 text-foreground shadow-xl",
        className,
      )}
    >
      {open && (
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              {title && (
                <h2 id={titleId} className="text-lg font-semibold leading-tight">
                  {title}
                </h2>
              )}
              {description && (
                <p id={descId} className="text-sm text-muted-foreground">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onOpenChange?.(false)}
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Close"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function DialogFooter({ className, ...props }) {
  return (
    <div
      className={cn("flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end", className)}
      {...props}
    />
  );
}
