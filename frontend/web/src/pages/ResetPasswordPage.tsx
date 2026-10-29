import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, KeyRound, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { AuthAlert, AuthCard, AuthHeading, AuthResult } from "@/features/auth/AuthPanel";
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
      <AuthResult icon={KeyRound} title="Password updated" message={confirmation}>
        <Link
          to="/login"
          className="inline-flex h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-[0_14px_38px_-18px_var(--primary)] transition-colors duration-200 ease-quint hover:bg-primary/92"
        >
          Go to sign in
        </Link>
      </AuthResult>
    );
  }

  // A link without both parameters cannot be honoured — ask for a new one
  // rather than submitting an invalid request.
  if (!token || !email) {
    return (
      <AuthResult
        icon={ShieldAlert}
        tone="danger"
        title="This link is incomplete"
        message="The password reset link is missing its token or email address, so it cannot be used. Request a new link to continue."
      >
        <Link
          to="/forgot-password"
          className="inline-flex h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-[0_14px_38px_-18px_var(--primary)] transition-colors duration-200 ease-quint hover:bg-primary/92"
        >
          Request a new link
        </Link>
      </AuthResult>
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
    <div className="space-y-7">
      <AuthHeading
        eyebrow="Account recovery"
        title="Choose a new password"
        description={
          <>
            Resetting the password for <span className="font-medium text-foreground">{email}</span>.
          </>
        }
      />

      {formError && (
        <AuthAlert>
          <p>{formError}</p>
          <Link
            to="/forgot-password"
            className="mt-1 inline-block text-xs font-medium underline underline-offset-4"
          >
            Request a new link
          </Link>
        </AuthAlert>
      )}

      <AuthCard>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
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
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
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

          <Button type="submit" size="lg" className="w-full rounded-full" disabled={isSubmitting}>
            {isSubmitting ? "Updating password…" : "Update password"}
          </Button>
        </form>
      </AuthCard>

      <p className="text-center text-sm text-muted-foreground">
        <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
