"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, Search } from "lucide-react";
import { Badge, Button, buttonVariants, Input, Select } from "@/components/ui";
import { useCurrentGym } from "@/components/shell/gym-context";
import { RequireCapability } from "@/components/shell/no-access";
import { EmptyState, ListSkeleton, LoadError } from "@/components/shell/page-states";
import { MemberAvatar } from "./member-avatar";
import {
  formatDay,
  listSearch,
  pageRange,
  parseListParams,
  STATUS_BADGE,
  STATUS_FILTERS,
  STATUS_LABELS,
  toApiQuery,
} from "./member-rules";
import { useMembers, useTrainers } from "./use-members";

const SEARCH_DELAY_MS = 300;
const GRID =
  "md:grid md:grid-cols-[minmax(0,2fr)_7rem_minmax(0,1fr)_8rem] md:items-center md:gap-4";

/** Members list (members:read). Trainers only ever get their assigned members. */
export function MembersView() {
  return (
    <RequireCapability capability="members:read">
      <MembersContent />
    </RequireCapability>
  );
}

function MembersContent() {
  const { gym, hasCapability } = useCurrentGym();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const params = useMemo(() => parseListParams(searchParams), [searchParams]);

  const canWrite = hasCapability("members:write");
  const seesEveryone = hasCapability("members:read_all");
  const query = useMembers(gym, toApiQuery(params));
  const trainers = useTrainers(gym);
  const trainerName = useMemo(
    () => new Map((trainers.data ?? []).map((t) => [t.id, t.name])),
    [trainers.data],
  );

  // Filters live in the URL, so a filtered list can be bookmarked and Back works.
  const go = (changes) => {
    const current = parseListParams(new URLSearchParams(window.location.search));
    router.replace(`${pathname}${listSearch(current, changes)}`, { scroll: false });
  };

  // The search box updates the URL after a short pause in typing.
  const [search, setSearch] = useState(params.q);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const onSearch = (value) => {
    setSearch(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => go({ q: value.trim() }), SEARCH_DELAY_MS);
  };

  const data = query.data;
  const filtered = Boolean(params.q || params.status || params.trainer);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
          <p className="text-sm text-muted-foreground">
            {seesEveryone
              ? `Everyone who trains at ${gym.name}.`
              : "Members assigned to you. Ask the front desk to assign more."}
          </p>
        </div>
        {canWrite && (
          <Link href={`/g/${gym.slug}/members/new`} className={buttonVariants()}>
            <Plus className="size-4" aria-hidden />
            Add member
          </Link>
        )}
      </header>

      <div className="flex flex-col gap-2 sm:flex-row" role="search">
        <div className="relative sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            placeholder="Search name, email or phone"
            aria-label="Search members"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select
          aria-label="Filter by status"
          value={params.status}
          onChange={(e) => go({ status: e.target.value })}
          options={STATUS_FILTERS}
          className="sm:w-48"
        />
        {seesEveryone && (
          <Select
            aria-label="Filter by trainer"
            value={params.trainer}
            onChange={(e) => go({ trainer: e.target.value })}
            options={[
              { value: "", label: "All trainers" },
              ...(trainers.data ?? []).map((t) => ({ value: t.id, label: t.name })),
            ]}
            className="sm:w-48"
          />
        )}
      </div>

      {query.isPending ? (
        <ListSkeleton rows={5} />
      ) : query.isError ? (
        <LoadError what="members" onRetry={() => query.refetch()} />
      ) : data.members.length === 0 ? (
        <EmptyState>
          {data.total > 0 ? (
            <>
              <p>There are no members on this page.</p>
              <Button variant="outline" size="sm" onClick={() => go({ page: 1 })}>
                Go to the first page
              </Button>
            </>
          ) : filtered ? (
            <p>No members match these filters.</p>
          ) : seesEveryone ? (
            <>
              <p>No members yet.</p>
              {canWrite && (
                <Link
                  href={`/g/${gym.slug}/members/new`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Add your first member
                </Link>
              )}
            </>
          ) : (
            <p>No members are assigned to you yet.</p>
          )}
        </EmptyState>
      ) : (
        <>
          <MembersTable
            gym={gym}
            members={data.members}
            trainerName={trainerName}
            dimmed={query.isPlaceholderData}
          />
          <Pagination
            data={data}
            onPage={(page) => go({ page })}
            loading={query.isPlaceholderData}
          />
        </>
      )}
    </div>
  );
}

function MembersTable({ gym, members, trainerName, dimmed }) {
  return (
    <div
      className={`overflow-hidden rounded-lg border border-border bg-background transition-opacity ${dimmed ? "opacity-60" : ""}`}
    >
      <div
        className={`hidden border-b border-border bg-muted/50 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground ${GRID}`}
        aria-hidden
      >
        <span>Member</span>
        <span>Status</span>
        <span>Trainer</span>
        <span>Joined</span>
      </div>
      <ul className="divide-y divide-border">
        {members.map((m) => (
          <li key={m.id}>
            <Link
              href={`/g/${gym.slug}/members/${m.id}`}
              className={`flex flex-col gap-2 px-4 py-3 hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none ${GRID}`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <MemberAvatar member={m} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{m.name}</span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {[m.phone, m.email].filter(Boolean).join(" · ") || "No contact details"}
                  </span>
                </span>
              </span>
              <span>
                <Badge variant={STATUS_BADGE[m.status]}>{STATUS_LABELS[m.status]}</Badge>
              </span>
              <span className="truncate text-sm text-muted-foreground">
                <span className="md:hidden">Trainer: </span>
                {m.assignedTrainerId ? (trainerName.get(m.assignedTrainerId) ?? "—") : "—"}
              </span>
              <span className="text-sm text-muted-foreground">
                <span className="md:hidden">Joined </span>
                {formatDay(m.joinedAt)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Pagination({ data, onPage, loading }) {
  const { from, to } = pageRange(data);
  return (
    <nav
      aria-label="Pages"
      className="flex flex-col items-center justify-between gap-3 text-sm text-muted-foreground sm:flex-row"
    >
      <p aria-live="polite">
        Showing {from}–{to} of {data.total}
      </p>
      {data.totalPages > 1 && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={data.page <= 1 || loading}
            onClick={() => onPage(data.page - 1)}
          >
            <ChevronLeft className="size-4" aria-hidden />
            Previous
          </Button>
          <span>
            Page {data.page} of {data.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={data.page >= data.totalPages || loading}
            onClick={() => onPage(data.page + 1)}
          >
            Next
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      )}
    </nav>
  );
}
