"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MailOpen } from "lucide-react";
import { organization, signOut, useSession } from "@/lib/auth-client";
import { queryKeys } from "@/lib/queries";
import { withNext } from "@/components/auth/auth-helpers";
import { ROLE_LABELS } from "@/components/home/gym-picker";
import {
  Alert,
  Badge,
  Button,
  buttonVariants,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Spinner,
} from "@/components/ui";
import { describeInvitationError } from "./invitation-errors";

/**
 * /accept-invitation/[id]. The invitation email links here.
 * Signed out: explain and offer sign-in / sign-up that return here (?next=).
 * Signed in: load the invitation (Better Auth only shows it to the invited email),
 * then Accept → the gym's dashboard, or Decline → "/".
 */
export function AcceptInvitation() {
  const { id } = useParams();
  const { data: session, isPending } = useSession();
  const returnTo = `/accept-invitation/${encodeURIComponent(id)}`;

  if (isPending) return <LoadingCard />;
  if (!session) return <SignedOutInvite returnTo={returnTo} />;
  return <InvitationForUser id={id} user={session.user} />;
}

function LoadingCard() {
  return (
    <Card>
      <CardContent className="flex justify-center py-12">
        <Spinner />
      </CardContent>
    </Card>
  );
}

function InviteIcon() {
  return (
    <span className="mb-1 flex size-10 items-center justify-center rounded-full bg-brand-soft">
      <MailOpen className="size-5 text-brand" aria-hidden />
    </span>
  );
}

function SignedOutInvite({ returnTo }) {
  return (
    <Card>
      <CardHeader>
        <InviteIcon />
        <CardTitle as="h1" className="text-xl">
          You&apos;ve been invited to join a gym
        </CardTitle>
        <CardDescription>
          Sign in or create an account with the email address the invitation was sent to, then you
          can accept it.
        </CardDescription>
      </CardHeader>
      <CardFooter className="flex-col gap-2">
        <Link
          href={withNext("/sign-up", returnTo)}
          className={buttonVariants({ className: "w-full" })}
        >
          Create an account
        </Link>
        <Link
          href={withNext("/sign-in", returnTo)}
          className={buttonVariants({ variant: "outline", className: "w-full" })}
        >
          I already have an account
        </Link>
      </CardFooter>
    </Card>
  );
}

async function fetchInvitation(id) {
  const { data, error } = await organization.getInvitation({ query: { id } });
  if (error) throw error;
  return data;
}

function InvitationForUser({ id, user }) {
  const invitation = useQuery({
    queryKey: queryKeys.invitation(id),
    queryFn: () => fetchInvitation(id),
    // Better Auth errors here (not found, wrong account) won't fix themselves.
    retry: false,
  });

  if (invitation.isPending) return <LoadingCard />;
  if (invitation.isError) {
    return (
      <InvitationError error={invitation.error} user={user} onRetry={() => invitation.refetch()} />
    );
  }
  return <InvitationDetails invitation={invitation.data} />;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

function InvitationDetails({ invitation }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(null); // "accept" | "decline" | null
  const [error, setError] = useState(null);

  const roleLabel = ROLE_LABELS[invitation.role] ?? invitation.role;
  const expires = formatDate(invitation.expiresAt);

  async function accept() {
    setBusy("accept");
    setError(null);
    const { error: err } = await organization.acceptInvitation({ invitationId: invitation.id });
    if (err) {
      setError(describeInvitationError(err));
      setBusy(null);
      return;
    }
    // Accepting also makes this gym the session's active organization.
    await queryClient.invalidateQueries({ queryKey: queryKeys.myGyms });
    router.replace(`/g/${invitation.organizationSlug}/dashboard`);
  }

  async function decline() {
    setBusy("decline");
    setError(null);
    const { error: err } = await organization.rejectInvitation({ invitationId: invitation.id });
    if (err) {
      setError(describeInvitationError(err));
      setBusy(null);
      return;
    }
    router.replace("/");
  }

  return (
    <Card>
      <CardHeader>
        <InviteIcon />
        <CardTitle as="h1" className="text-xl">
          Join {invitation.organizationName}
        </CardTitle>
        <CardDescription>
          {invitation.inviterEmail} invited you to join as{" "}
          <Badge variant="brand" className="align-middle">
            {roleLabel}
          </Badge>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">Gym</dt>
          <dd className="font-medium">{invitation.organizationName}</dd>
          <dt className="text-muted-foreground">Role</dt>
          <dd className="font-medium">{roleLabel}</dd>
          <dt className="text-muted-foreground">Sent to</dt>
          <dd className="break-all font-medium">{invitation.email}</dd>
          {expires && (
            <>
              <dt className="text-muted-foreground">Expires</dt>
              <dd className="font-medium">{expires}</dd>
            </>
          )}
        </dl>
        {error && (
          <Alert variant="error" title={error.title}>
            {error.message}
          </Alert>
        )}
      </CardContent>
      <CardFooter className="flex-col gap-2">
        <Button
          className="w-full"
          onClick={accept}
          loading={busy === "accept"}
          disabled={busy !== null}
        >
          Accept invitation
        </Button>
        <Button
          variant="ghost"
          className="w-full"
          onClick={decline}
          loading={busy === "decline"}
          disabled={busy !== null}
        >
          Decline
        </Button>
      </CardFooter>
    </Card>
  );
}

function InvitationError({ error, user, onRetry }) {
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);
  const info = describeInvitationError(error);

  // After signing out this page re-renders as the signed-out view, whose sign-in /
  // sign-up buttons come back here, so no navigation is needed (navigating straight to
  // /sign-in can race the session update and bounce back).
  async function switchAccount() {
    setSigningOut(true);
    await signOut();
    queryClient.clear();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1" className="text-xl">
          {info.title}
        </CardTitle>
        <CardDescription>{info.message}</CardDescription>
      </CardHeader>
      {info.kind === "wrong-account" && (
        <CardContent>
          <Alert variant="warning">
            You&apos;re signed in as <strong className="break-all">{user.email}</strong>.
          </Alert>
        </CardContent>
      )}
      <CardFooter className="flex-col gap-2">
        {info.kind === "wrong-account" && (
          <Button className="w-full" onClick={switchAccount} loading={signingOut}>
            Sign out and use the invited email
          </Button>
        )}
        {info.kind === "retry" && (
          <Button className="w-full" onClick={onRetry}>
            Try again
          </Button>
        )}
        <Link
          href="/"
          className={buttonVariants({
            variant: info.kind === "wrong-account" || info.kind === "retry" ? "ghost" : "primary",
            className: "w-full",
          })}
        >
          Go to your gyms
        </Link>
      </CardFooter>
    </Card>
  );
}
