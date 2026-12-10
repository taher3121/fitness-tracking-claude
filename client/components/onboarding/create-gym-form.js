"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, XCircle } from "lucide-react";
import { organization } from "@/lib/auth-client";
import { queryKeys, useMyGyms } from "@/lib/queries";
import { slugError, slugify, SLUG_MAX } from "@/lib/slug";
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  FormField,
  Input,
  Spinner,
  buttonVariants,
} from "@/components/ui";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your gym's name").max(80, "Use at most 80 characters"),
  slug: z.string().superRefine((slug, ctx) => {
    const message = slugError(slug);
    if (message) ctx.addIssue({ code: "custom", message });
  }),
});

const TAKEN_MESSAGE = "This address is already taken. Try another one.";
const TAKEN_CODES = new Set(["ORGANIZATION_ALREADY_EXISTS", "ORGANIZATION_SLUG_ALREADY_TAKEN"]);

/** Debounced availability check: "idle" | "checking" | "available" | "taken" | "unknown". */
function useSlugAvailability(slug) {
  // Result of the last finished check, tagged with the slug it was for.
  const [result, setResult] = useState({ slug: null, status: "idle" });
  const valid = !slugError(slug);

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      let status = "unknown";
      try {
        const { error } = await organization.checkSlug({ slug });
        if (!error) status = "available";
        else if (TAKEN_CODES.has(error.code)) status = "taken";
      } catch {
        // network problem: leave as "unknown"; the server still rejects duplicates on submit
      }
      if (!cancelled) setResult({ slug, status });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [slug, valid]);

  if (!valid) return "idle";
  return result.slug === slug ? result.status : "checking";
}

// The site's host for the URL preview. Empty during server rendering.
const noopSubscribe = () => () => {};
const useHost = () =>
  useSyncExternalStore(
    noopSubscribe,
    () => window.location.host,
    () => "",
  );

function SlugStatus({ status }) {
  if (status === "checking") {
    return (
      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Spinner size="sm" /> Checking availability…
      </span>
    );
  }
  if (status === "available") {
    return (
      <span className="flex items-center gap-1.5 text-sm text-emerald-700">
        <CheckCircle2 className="size-4" aria-hidden /> Available
      </span>
    );
  }
  if (status === "taken") {
    return (
      <span className="flex items-center gap-1.5 text-sm text-red-600">
        <XCircle className="size-4" aria-hidden /> Already taken
      </span>
    );
  }
  return null;
}

export function CreateGymForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: gyms } = useMyGyms();
  const hasGyms = Boolean(gyms?.length);

  // Keep the slug in step with the name until the user edits the slug themselves.
  const [slugEdited, setSlugEdited] = useState(false);
  const [formError, setFormError] = useState(null);
  const host = useHost();

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: "", slug: "" },
    mode: "onTouched",
  });

  const slug = useWatch({ control, name: "slug" });
  const availability = useSlugAvailability(slug);

  const nameField = register("name", {
    onChange: (e) => {
      if (!slugEdited) {
        setValue("slug", slugify(e.target.value), { shouldValidate: Boolean(errors.slug) });
      }
    },
  });

  const slugField = register("slug", {
    onChange: (e) => {
      setSlugEdited(true);
      // Lowercase and swap spaces as they type, but leave other characters for validation.
      const cleaned = e.target.value.toLowerCase().replace(/\s+/g, "-");
      if (cleaned !== e.target.value) setValue("slug", cleaned, { shouldValidate: true });
    },
  });

  async function onSubmit(values) {
    setFormError(null);
    if (availability === "taken") {
      setError("slug", { message: TAKEN_MESSAGE }, { shouldFocus: true });
      return;
    }
    const { data, error } = await organization.create({
      name: values.name.trim(),
      slug: values.slug,
    });
    if (error) {
      if (TAKEN_CODES.has(error.code)) {
        setError("slug", { message: TAKEN_MESSAGE }, { shouldFocus: true });
      } else {
        setFormError(error.message || "Could not create your gym. Please try again.");
      }
      return;
    }
    await queryClient.invalidateQueries({ queryKey: queryKeys.myGyms });
    router.replace(`/g/${data?.slug ?? values.slug}/dashboard`);
  }

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-6 py-12">
      {hasGyms && (
        <Link
          href="/"
          className={buttonVariants({ variant: "ghost", size: "sm", className: "mb-4 self-start" })}
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to my gyms
        </Link>
      )}

      <Card>
        <CardHeader>
          <CardTitle as="h1" className="text-2xl">
            {hasGyms ? "Create another gym" : "Set up your gym"}
          </CardTitle>
          <CardDescription>
            You&apos;ll be the owner. You can invite staff, trainers and members next. Your 14-day
            free trial starts today.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
            {formError && (
              <Alert variant="error" title="Something went wrong">
                {formError}
              </Alert>
            )}

            <FormField label="Gym name" required error={errors.name?.message}>
              <Input
                placeholder="Iron Temple Fitness"
                autoComplete="organization"
                autoFocus
                maxLength={80}
                {...nameField}
              />
            </FormField>

            <FormField
              label="Web address"
              required
              error={errors.slug?.message}
              hint={`Lowercase letters, numbers and hyphens. ${SLUG_MAX} characters max.`}
            >
              <Input
                placeholder="iron-temple"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                maxLength={SLUG_MAX}
                {...slugField}
              />
            </FormField>

            <div className="-mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="truncate text-sm text-muted-foreground">
                {host || "yourdomain"}/g/
                <span className="font-medium text-foreground">{slug || "your-gym"}</span>
              </p>
              <SlugStatus status={availability} />
            </div>

            <Button type="submit" size="lg" loading={isSubmitting}>
              Create gym
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
