"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation";
import { Archive, Pencil, RotateCcw } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  buttonVariants,
  Card,
  CardContent,
  Dialog,
  DialogFooter,
} from "@/components/ui";
import { useCurrentGym } from "@/components/shell/gym-context";
import { RequireCapability } from "@/components/shell/no-access";
import { EmptyState, ListSkeleton, LoadError } from "@/components/shell/page-states";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { MemberAvatar } from "./member-avatar";
import { BackLink } from "./member-pages";
import { ageOn, formatDay, memberErrorMessage, STATUS_BADGE, STATUS_LABELS } from "./member-rules";
import {
  useArchiveMember,
  useMember,
  useMemberPayments,
  useMemberships,
  useTrainers,
} from "./use-members";

const MEMBERSHIP_BADGE = {
  active: "success",
  scheduled: "brand",
  frozen: "warning",
  expired: "neutral",
  canceled: "outline",
};
const METHOD_LABELS = { cash: "Cash", card: "Card", bank: "Bank transfer", mobile: "Mobile money" };
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** /g/[gymSlug]/members/[memberId] (members:read; trainers: assigned members only). */
export function MemberDetailView() {
  return (
    <RequireCapability capability="members:read">
      <MemberDetailContent />
    </RequireCapability>
  );
}

function MemberDetailContent() {
  const { gym, hasCapability } = useCurrentGym();
  const { memberId } = useParams();
  const query = useMember(gym, memberId);
  const list = `/g/${gym.slug}/members`;

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink href={list}>Members</BackLink>
        <ListSkeleton rows={4} />
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink href={list}>Members</BackLink>
        {query.error?.status === 404 ? (
          <Alert variant="error" title="Member not found">
            This member doesn&apos;t exist, or isn&apos;t assigned to you.
          </Alert>
        ) : (
          <LoadError what="this member" onRetry={() => query.refetch()} />
        )}
      </div>
    );
  }

  const member = query.data;
  const tabs = [
    { id: "profile", label: "Profile" },
    { id: "memberships", label: "Memberships" },
    hasCapability("payments:read") && { id: "payments", label: "Payments" },
    { id: "attendance", label: "Attendance" },
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-6">
      <BackLink href={list}>Members</BackLink>
      <MemberHeader gym={gym} member={member} canWrite={hasCapability("members:write")} />
      <Tabs tabs={tabs}>
        {(tab) =>
          tab === "memberships" ? (
            <MembershipsTab gym={gym} member={member} />
          ) : tab === "payments" ? (
            <PaymentsTab gym={gym} member={member} />
          ) : tab === "attendance" ? (
            <EmptyState>
              <p>Check-ins will show here once attendance tracking is set up.</p>
            </EmptyState>
          ) : (
            <ProfileTab gym={gym} member={member} />
          )
        }
      </Tabs>
    </div>
  );
}

function MemberHeader({ gym, member, canWrite }) {
  const [confirming, setConfirming] = useState(false);
  const archive = useArchiveMember(gym);
  const [error, setError] = useState(null);
  const archived = member.status === "archived";

  const run = async (action) => {
    setError(null);
    try {
      await archive.mutateAsync({ id: member.id, action });
      setConfirming(false);
    } catch (err) {
      setError(memberErrorMessage(err));
    }
  };

  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <MemberAvatar member={member} size="lg" />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{member.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <Badge variant={STATUS_BADGE[member.status]}>{STATUS_LABELS[member.status]}</Badge>
              <span>Member since {formatDay(member.joinedAt)}</span>
            </div>
          </div>
        </div>
        {canWrite && (
          <div className="flex gap-2">
            {archived ? (
              <Button variant="outline" loading={archive.isPending} onClick={() => run("restore")}>
                <RotateCcw className="size-4" aria-hidden />
                Restore
              </Button>
            ) : (
              <>
                <Link
                  href={`/g/${gym.slug}/members/${member.id}/edit`}
                  className={buttonVariants({ variant: "outline" })}
                >
                  <Pencil className="size-4" aria-hidden />
                  Edit
                </Link>
                <Button variant="outline" onClick={() => setConfirming(true)}>
                  <Archive className="size-4" aria-hidden />
                  Archive
                </Button>
              </>
            )}
          </div>
        )}
      </div>
      {archived && (
        <Alert variant="warning">
          This member is archived: hidden from the member list and can&apos;t be edited. Their
          history is kept.
        </Alert>
      )}
      {error && !confirming && <Alert variant="error">{error}</Alert>}

      <Dialog
        open={confirming}
        onOpenChange={(open) => {
          setConfirming(open);
          if (!open) setError(null);
        }}
        title={`Archive ${member.name}?`}
        description="They'll be hidden from the member list. Their memberships and payments are kept, and you can restore them any time."
      >
        {error && <Alert variant="error">{error}</Alert>}
        <DialogFooter>
          <Button variant="outline" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
          <Button variant="destructive" loading={archive.isPending} onClick={() => run("archive")}>
            Archive member
          </Button>
        </DialogFooter>
      </Dialog>
    </header>
  );
}

/**
 * Accessible tabs (WAI-ARIA tabs pattern) with the selected tab in the URL (?tab=), so
 * a tab can be linked to and survives a reload. `children(tabId)` renders the panel.
 */
function Tabs({ tabs, children }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const refs = useRef({});
  const requested = searchParams.get("tab");
  const current = tabs.some((t) => t.id === requested) ? requested : tabs[0].id;

  const select = (id, focus = false) => {
    const params = new URLSearchParams(searchParams);
    if (id === tabs[0].id) params.delete("tab");
    else params.set("tab", id);
    const qs = params.toString();
    router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
    if (focus) refs.current[id]?.focus();
  };

  const onKeyDown = (e) => {
    const i = tabs.findIndex((t) => t.id === current);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select(tabs[(next + tabs.length) % tabs.length].id, true);
  };

  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label="Member sections"
        // The line under the tabs is an inset shadow, not a border: a border overlapped by the
        // tabs' -1px margin would make overflow-x-auto show a vertical scrollbar.
        className="flex gap-1 overflow-x-auto overflow-y-hidden [box-shadow:inset_0_-1px_0_var(--color-border)]"
        onKeyDown={onKeyDown}
      >
        {tabs.map((t) => {
          const selected = t.id === current;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(t.id)}
              className={cn(
                "whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selected
                  ? "border-brand text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`panel-${current}`} aria-labelledby={`tab-${current}`} tabIndex={0}>
        {children(current)}
      </div>
    </div>
  );
}

function ProfileTab({ gym, member }) {
  const trainers = useTrainers(gym);
  const trainer = trainers.data?.find((t) => t.id === member.assignedTrainerId);
  const age = ageOn(member.dob);
  const ec = member.emergencyContact;

  const details = [
    ["Phone", member.phone],
    ["Email", member.email],
    ["Date of birth", member.dob && `${formatDay(member.dob)}${age !== null ? ` (${age})` : ""}`],
    ["Gender", member.gender && capitalize(member.gender)],
    ["Assigned trainer", member.assignedTrainerId ? (trainer?.name ?? "…") : null],
    ["Joined", formatDay(member.joinedAt)],
    [
      "Emergency contact",
      ec &&
        [ec.name, ec.relation && `(${ec.relation})`, ec.phone && `· ${ec.phone}`]
          .filter(Boolean)
          .join(" "),
    ],
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardContent className="pt-6">
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-[10rem_1fr]">
            {details.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="break-words text-sm font-medium">{value || "—"}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex flex-col gap-2 pt-6">
          <h2 className="text-sm font-semibold">Notes</h2>
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">
            {member.notes || "No notes."}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function MembershipsTab({ gym, member }) {
  const query = useMemberships(gym, member.id);
  if (query.isPending) return <ListSkeleton rows={2} />;
  if (query.isError) return <LoadError what="memberships" onRetry={() => query.refetch()} />;
  if (!query.data.length) {
    return (
      <EmptyState>
        <p>No memberships yet.</p>
      </EmptyState>
    );
  }
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background">
      {query.data.map((m) => (
        <li
          key={m.id}
          className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="text-sm font-medium">{m.planName}</p>
            <p className="text-sm text-muted-foreground">
              {formatDay(m.startDate)} – {formatDay(m.endDate)}
              {m.freezes.length > 0 &&
                ` · frozen ${m.freezes.reduce((n, f) => n + f.days, 0)} days`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm">{formatMoney(m.amount, gym.currency)}</span>
            <Badge variant={MEMBERSHIP_BADGE[m.status]}>{capitalize(m.status)}</Badge>
          </div>
        </li>
      ))}
    </ul>
  );
}

function PaymentsTab({ gym, member }) {
  const query = useMemberPayments(gym, member.id);
  if (query.isPending) return <ListSkeleton rows={2} />;
  if (query.isError) return <LoadError what="payments" onRetry={() => query.refetch()} />;
  const { payments, total, totalAmount } = query.data;
  if (!payments.length) {
    return (
      <EmptyState>
        <p>No payments recorded yet.</p>
      </EmptyState>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {total} payment{total === 1 ? "" : "s"}, {formatMoney(totalAmount, gym.currency)} in total
        {total > payments.length && ` (showing the latest ${payments.length})`}
      </p>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-background">
        {payments.map((p) => (
          <li
            key={p.id}
            className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="text-sm font-medium">{formatMoney(p.amount, gym.currency)}</p>
              <p className="text-sm text-muted-foreground">
                {new Date(p.paidAt).toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}{" "}
                · {METHOD_LABELS[p.method] ?? p.method}
              </p>
            </div>
            <span className="font-mono text-xs text-muted-foreground">{p.receiptNo}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
