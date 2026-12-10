"use client";

import { useEffect, useLayoutEffect } from "react";

/**
 * Closes a transient menu/popover:
 * - on a click or touch outside `ref`
 * - on Escape (focus goes back to `returnFocusRef`, usually the trigger button)
 * - when the route is hidden (cacheComponents keeps up to 3 routes mounted inside
 *   React <Activity>; effects are cleaned up on hide, so the cleanup closes it)
 */
export function useDismiss({ open, onClose, ref, returnFocusRef }) {
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        returnFocusRef?.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, ref, returnFocusRef]);

  // Reset on hide, per the Next.js "Preserving UI state" guide.
  useLayoutEffect(() => () => onClose(), [onClose]);
}
