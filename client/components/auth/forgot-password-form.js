"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authClient } from "@/lib/auth-client";
import { Alert, Button, FormField, Input } from "@/components/ui";
import { authErrorMessage } from "./auth-helpers";
import { forgotPasswordSchema } from "./schemas";

export function ForgotPasswordForm() {
  const [serverError, setServerError] = useState(null);
  const [sentTo, setSentTo] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: "" } });

  async function onSubmit({ email }) {
    setServerError(null);
    const { error } = await authClient.requestPasswordReset({
      email,
      redirectTo: "/reset-password",
    });
    if (error) {
      setServerError(authErrorMessage(error));
      return;
    }
    setSentTo(email);
  }

  if (sentTo) {
    // Same message whether or not the account exists, so emails can't be probed.
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="success" title="Check your email">
          If an account exists for <strong>{sentTo}</strong>, we&apos;ve sent a link to reset your
          password. The link expires in 1 hour.
        </Alert>
        <Link
          href="/sign-in"
          className="text-center text-sm font-medium text-brand hover:underline"
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      {serverError && <Alert variant="error">{serverError}</Alert>}

      <FormField label="Email" error={errors.email?.message} required>
        <Input type="email" autoComplete="email" autoFocus {...register("email")} />
      </FormField>

      <Button type="submit" loading={isSubmitting} className="w-full">
        Send reset link
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link href="/sign-in" className="font-medium text-brand hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
