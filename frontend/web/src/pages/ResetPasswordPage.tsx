import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, KeyRound, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useAuth } from "@/features/auth/AuthContext";
import { resetPasswordSchema, type ResetPasswordValues } from "@/features/auth/schemas";

/**
 * Reset link landing page. The Laravel reset URL carries `token` and `email`
 * as query parameters (AppServiceProvider::boot), so the form only asks for the
 * new password.
 */
export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const email = searchParams.get("email");
  const { resetPassword } = useAuth();
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", password_confirmation: "" },
  });

  if (confirmation) {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-card p-6 text-center shadow-sm">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/10">
          <KeyRound className="h-6 w-6 text-emerald-600" aria-hidden="true" />
        </span>
        <h1 className="text-xl font-semibold tracking-tight">Password updated</h1>
        <p className="text-sm text-muted-foreground">{confirmation}</p>
        <Link
          to="/login"
          className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Go to sign in
        </Link>
      </div>
    );
  }

  // A link without both parameters cannot be honoured — ask for a new one
  // rather than submitting an invalid request.
  if (!token || !email) {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-card p-6 text-center shadow-sm">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10">
          <ShieldAlert className="h-6 w-6 text-destructive" aria-hidden="true" />
        </span>
        <h1 className="text-xl font-semibold tracking-tight">This link is incomplete</h1>
        <p className="text-sm text-muted-foreground">
          The password reset link is missing its token or email address, so it cannot be used.
          Request a new link to continue.
        </p>
        <Link
          to="/forgot-password"
          className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Request a new link
        </Link>
      </div>
    );
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      setConfirmation(
        await resetPassword({
          token,
          email,
          password: values.password,
          password_confirmation: values.password_confirmation,
        }),
      );
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "This password reset link is invalid or has expired.",
      );
    }
  });

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
        <p className="text-sm text-muted-foreground">
          Resetting the password for <span className="font-medium text-foreground">{email}</span>.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          <p>{formError}</p>
          <Link
            to="/forgot-password"
            className="mt-1 inline-block text-xs font-medium underline underline-offset-4"
          >
            Request a new link
          </Link>
        </div>
      )}

      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm"
      >
        <Field
          label="New password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          hint="At least 8 characters, including a letter and a number."
          error={errors.password?.message}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          }
          {...register("password")}
        />

        <Field
          label="Confirm new password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          error={errors.password_confirmation?.message}
          {...register("password_confirmation")}
        />

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Updating password…" : "Update password"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
