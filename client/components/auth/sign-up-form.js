"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { signUp } from "@/lib/auth-client";
import { Alert, Button, FormField, Input } from "@/components/ui";
import { authErrorMessage, safeNext, withNext } from "./auth-helpers";
import { signUpSchema } from "./schemas";
import { RedirectIfSignedIn } from "./redirect-if-signed-in";

export function SignUpForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const next = useSearchParams().get("next");
  const [serverError, setServerError] = useState(null);
  const [verifyEmail, setVerifyEmail] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  async function onSubmit(values) {
    setServerError(null);
    const { data, error } = await signUp.email({
      name: values.name,
      email: values.email,
      password: values.password,
    });
    if (error) {
      setServerError(authErrorMessage(error));
      return;
    }
    // In production email verification is required, so sign-up returns no session.
    if (!data?.token) {
      setVerifyEmail(values.email);
      return;
    }
    queryClient.clear();
    router.replace(safeNext(next));
  }

  if (verifyEmail) {
    return (
      <Alert variant="success" title="Check your email">
        We sent a verification link to <strong>{verifyEmail}</strong>. Open it to finish creating
        your account.
      </Alert>
    );
  }

  return (
    <RedirectIfSignedIn>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        {serverError && <Alert variant="error">{serverError}</Alert>}

        <FormField label="Full name" error={errors.name?.message} required>
          <Input autoComplete="name" autoFocus {...register("name")} />
        </FormField>

        <FormField label="Email" error={errors.email?.message} required>
          <Input type="email" autoComplete="email" {...register("email")} />
        </FormField>

        <FormField
          label="Password"
          error={errors.password?.message}
          hint="At least 8 characters"
          required
        >
          <Input type="password" autoComplete="new-password" {...register("password")} />
        </FormField>

        <Button type="submit" loading={isSubmitting} className="w-full">
          Create account
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href={withNext("/sign-in", next)}
            className="font-medium text-brand hover:underline"
          >
            Sign in
          </Link>
        </p>
      </form>
    </RedirectIfSignedIn>
  );
}
