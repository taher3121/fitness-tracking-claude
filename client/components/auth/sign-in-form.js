"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { signIn } from "@/lib/auth-client";
import { Alert, Button, FormField, Input } from "@/components/ui";
import { authErrorMessage, safeNext, withNext } from "./auth-helpers";
import { signInSchema } from "./schemas";
import { RedirectIfSignedIn } from "./redirect-if-signed-in";

export function SignInForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const next = useSearchParams().get("next");
  const [serverError, setServerError] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(signInSchema), defaultValues: { email: "", password: "" } });

  async function onSubmit(values) {
    setServerError(null);
    const { error } = await signIn.email({ email: values.email, password: values.password });
    if (error) {
      setServerError(authErrorMessage(error));
      return;
    }
    queryClient.clear(); // never show a previous user's cached data
    router.replace(safeNext(next));
  }

  return (
    <RedirectIfSignedIn>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        {serverError && <Alert variant="error">{serverError}</Alert>}

        <FormField label="Email" error={errors.email?.message} required>
          <Input type="email" autoComplete="email" autoFocus {...register("email")} />
        </FormField>

        <FormField label="Password" error={errors.password?.message} required>
          <Input type="password" autoComplete="current-password" {...register("password")} />
        </FormField>

        <div className="-mt-2 text-right text-sm">
          <Link href="/forgot-password" className="text-brand hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" loading={isSubmitting} className="w-full">
          Sign in
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          New to GymOS?{" "}
          <Link
            href={withNext("/sign-up", next)}
            className="font-medium text-brand hover:underline"
          >
            Create an account
          </Link>
        </p>
      </form>
    </RedirectIfSignedIn>
  );
}
