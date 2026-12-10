import { Suspense } from "react";
import { Card, CardContent, Spinner } from "@/components/ui";
import { AcceptInvitation } from "@/components/invitations/accept-invitation";

export const metadata = { title: "Accept invitation" };

function Loading() {
  return (
    <Card>
      <CardContent className="flex justify-center py-12">
        <Spinner />
      </CardContent>
    </Card>
  );
}

export default function AcceptInvitationPage() {
  // AcceptInvitation reads the [id] param (useParams), so cacheComponents needs Suspense.
  return (
    <Suspense fallback={<Loading />}>
      <AcceptInvitation />
    </Suspense>
  );
}
