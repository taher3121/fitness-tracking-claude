import { cn } from "@/lib/utils";
import { initials } from "./member-rules";

/** A member's photo, or their initials when there is none. */
export function MemberAvatar({ member, size = "md", className }) {
  const box = size === "lg" ? "size-16 text-xl" : "size-9 text-sm";
  if (member.photoUrl) {
    return (
      // Member photos can live on any host, so a plain <img> (next/image needs an allow-list).
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={member.photoUrl}
        alt=""
        className={cn("shrink-0 rounded-full bg-muted object-cover", box, className)}
      />
    );
  }
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-brand-soft font-semibold text-brand-hover",
        box,
        className,
      )}
      aria-hidden
    >
      {initials(member.name)}
    </span>
  );
}
