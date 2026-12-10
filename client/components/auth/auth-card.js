import { Suspense } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Spinner,
} from "@/components/ui";

/**
 * Card shell for the auth pages. The form inside reads the URL (useSearchParams), so it is
 * wrapped in Suspense, which cacheComponents requires for prerendering.
 */
export function AuthCard({ title, description, children }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h1" className="text-xl">
          {title}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <Suspense
          fallback={
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          }
        >
          {children}
        </Suspense>
      </CardContent>
    </Card>
  );
}
