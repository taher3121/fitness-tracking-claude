"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Alert, buttonVariants, Card, CardContent } from "@/components/ui";
import { useCurrentGym } from "@/components/shell/gym-context";
import { RequireCapability } from "@/components/shell/no-access";
import { ListSkeleton } from "@/components/shell/page-states";
import { MemberForm } from "./member-form";
import { memberErrorMessage } from "./member-rules";
import { useMember } from "./use-members";

export function BackLink({ href, children }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {children}
    </Link>
  );
}

/** /g/[gymSlug]/members/new (members:write). */
export function NewMemberView() {
  return (
    <RequireCapability capability="members:write">
      <NewMemberContent />
    </RequireCapability>
  );
}

function NewMemberContent() {
  const { gym } = useCurrentGym();
  const router = useRouter();
  const list = `/g/${gym.slug}/members`;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <BackLink href={list}>Members</BackLink>
      <h1 className="text-2xl font-semibold tracking-tight">Add member</h1>
      <Card>
        <CardContent className="pt-6">
          <MemberForm
            gym={gym}
            onSaved={(m) => router.push(`${list}/${m.id}`)}
            onCancel={() => router.push(list)}
          />
        </CardContent>
      </Card>
    </div>
  );
}

/** /g/[gymSlug]/members/[memberId]/edit (members:write). */
export function EditMemberView() {
  return (
    <RequireCapability capability="members:write">
      <EditMemberContent />
    </RequireCapability>
  );
}

function EditMemberContent() {
  const { gym } = useCurrentGym();
  const { memberId } = useParams();
  const router = useRouter();
  const query = useMember(gym, memberId);
  const detail = `/g/${gym.slug}/members/${memberId}`;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <BackLink href={detail}>{query.data?.name ?? "Member"}</BackLink>
      <h1 className="text-2xl font-semibold tracking-tight">Edit member</h1>
      {query.isPending ? (
        <ListSkeleton rows={4} />
      ) : query.isError ? (
        <Alert variant="error">{memberErrorMessage(query.error)}</Alert>
      ) : query.data.status === "archived" ? (
        <Alert variant="warning" title="This member is archived">
          Restore them from their profile before editing.
        </Alert>
      ) : (
        <Card>
          <CardContent className="pt-6">
            {/* key: start from fresh values if a different member loads in place */}
            <MemberForm
              key={query.data.id}
              gym={gym}
              member={query.data}
              onSaved={() => router.push(detail)}
              onCancel={() => router.push(detail)}
            />
          </CardContent>
        </Card>
      )}
      {query.isError && (
        <Link href={`/g/${gym.slug}/members`} className={buttonVariants({ variant: "outline" })}>
          Back to members
        </Link>
      )}
    </div>
  );
}
