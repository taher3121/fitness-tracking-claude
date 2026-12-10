"use client";

import { useCallback, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useDismiss } from "./use-dismiss";

/**
 * Accessible dropdown menu (menu button pattern).
 * - trigger: button with aria-haspopup/aria-expanded
 * - keyboard: ArrowDown/ArrowUp/Home/End move between items, Escape closes and
 *   returns focus to the trigger, Tab closes
 * - closes on click outside, on choosing an item, and when the route is hidden
 *
 * `children` is a render function receiving `close`; render <MenuItem>s inside it.
 */
export function Menu({ trigger, label, align = "start", side = "bottom", className, children }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();

  const close = useCallback(() => setOpen(false), []);
  useDismiss({ open, onClose: close, ref: rootRef, returnFocusRef: buttonRef });

  const items = () => Array.from(menuRef.current?.querySelectorAll('[role="menuitem"]') ?? []);
  const focusItem = (index) => {
    const list = items();
    if (!list.length) return;
    list[(index + list.length) % list.length].focus();
  };

  const openAndFocus = (index) => {
    setOpen(true);
    // wait for the menu to render
    requestAnimationFrame(() => focusItem(index));
  };

  const onButtonKeyDown = (e) => {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openAndFocus(0);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      openAndFocus(-1);
    }
  };

  const onMenuKeyDown = (e) => {
    const list = items();
    const current = list.indexOf(document.activeElement);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusItem(current + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focusItem(current - 1);
    } else if (e.key === "Home") {
      e.preventDefault();
      focusItem(0);
    } else if (e.key === "End") {
      e.preventDefault();
      focusItem(-1);
    } else if (e.key === "Tab") {
      close();
    }
  };

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onButtonKeyDown}
        className="flex w-full items-center gap-2 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {trigger}
      </button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onMenuKeyDown}
          className={cn(
            "absolute z-50 min-w-56 overflow-hidden rounded-md border border-border bg-background p-1 shadow-lg",
            side === "bottom" ? "top-full mt-1" : "bottom-full mb-1",
            align === "start" ? "left-0" : "right-0",
          )}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
}

const ITEM =
  "flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm outline-none " +
  "hover:bg-muted focus-visible:bg-muted";

/** A menu entry. Pass `as={Link}` + href for navigation, or onClick for actions. */
export function MenuItem({ as: Tag = "button", className, ...props }) {
  const extra = Tag === "button" ? { type: "button" } : {};
  return (
    <Tag role="menuitem" tabIndex={-1} className={cn(ITEM, className)} {...extra} {...props} />
  );
}

export function MenuLabel({ className, ...props }) {
  return (
    <div
      role="presentation"
      className={cn("px-2 pb-1 pt-2 text-xs font-medium text-muted-foreground", className)}
      {...props}
    />
  );
}

export function MenuSeparator() {
  return <div role="separator" className="my-1 h-px bg-border" />;
}
