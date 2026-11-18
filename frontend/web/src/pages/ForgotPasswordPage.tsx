import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck, Send } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import {
  AuthAlert,
  AuthCard,
  AuthHeading,
  AuthResult,
  AuthSwitch,
} from "@/features/auth/AuthPanel";
import { useAuth } from "@/features/auth/AuthContext";
import { forgotPasswordSchema, type ForgotPasswordValues } from "@/features/auth/schemas";

/**
 * Password reset request. The backend answers the same way whether or not the
 * address exists (account-enumeration protection), so this screen only ever
 * shows the generic confirmation.
 */
export function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      setConfirmation(await requestPasswordReset(values.email));
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Could not send the reset link. Try again.",
      );
    }
  });

  if (confirmation) {
    return (
      <AuthResult icon={MailCheck} title="Check your email" message={confirmation}>
        <p className="text-xs text-muted-foreground">
          The link expires after 60 minutes. If it has expired, request another one.
        </p>
        <Link
          to="/login"
          className="inline-flex h-11 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-[0_14px_38px_-18px_var(--primary)] transition-colors duration-200 ease-quint hover:bg-primary/92"
        >
          Back to sign in
        </Link>
        <Button
          variant="secondary"
          size="lg"
          className="w-full rounded-full"
          onClick={() => setConfirmation(null)}
        >
          Use a different email
        </Button>
      </AuthResult>
    );
  }

  return (
    <div className="space-y-7">
      <AuthHeading
        eyebrow="Account recovery"
        title="Forgot password"
        description="Enter the email address on your account and we will send a reset link."
      />

      {formError && <AuthAlert>{formError}</AuthAlert>}

      <AuthCard>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <Field
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register("email")}
          />

          <Button type="submit" size="lg" className="w-full rounded-full" disabled={isSubmitting}>
            {isSubmitting ? (
              "Sending link…"
            ) : (
              <>
                Send reset link
                <Send className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </Button>
        </form>
      </AuthCard>

      <AuthSwitch prompt="Remembered it?" label="Back to sign in" to="/login" />
    </div>
  );
}
