"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { authClient } from "@/lib/auth-client";
import { Alert, Button, FormField, Input, buttonVariants } from "@/components/ui";
import { authErrorMessage } from "./auth-helpers";
import { resetPasswordSchema } from "./schemas";

/**
 * The emailed link goes to /api/auth/reset-password/:token, which redirects here with
 * ?token=... (valid) or ?error=INVALID_TOKEN (bad or expired).
 */
export function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token");
  const linkError = params.get("error");
  const [serverError, setServerError] = useState(null);
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  if (linkError || !token) {
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="error" title="This reset link doesn't work">
          It may have expired or already been used. Request a new link to reset your password.
        </Alert>
        <Link href="/forgot-password" className={buttonVariants({ className: "w-full" })}>
          Request a new link
        </Link>
      </div>
    );
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="success" title="Password updated">
          You can now sign in with your new password.
        </Alert>
        <Link href="/sign-in" className={buttonVariants({ className: "w-full" })}>
          Sign in
        </Link>
      </div>
    );
  }

  async function onSubmit({ password }) {
    setServerError(null);
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    if (error) {
      setServerError(authErrorMessage(error));
      return;
    }
    setDone(true);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      {serverError && <Alert variant="error">{serverError}</Alert>}

      <FormField
        label="New password"
        error={errors.password?.message}
        hint="At least 8 characters"
        required
      >
        <Input type="password" autoComplete="new-password" autoFocus {...register("password")} />
      </FormField>

      <FormField label="Confirm new password" error={errors.confirmPassword?.message} required>
        <Input type="password" autoComplete="new-password" {...register("confirmPassword")} />
      </FormField>

      <Button type="submit" loading={isSubmitting} className="w-full">
        Reset password
      </Button>
    </form>
  );
}
