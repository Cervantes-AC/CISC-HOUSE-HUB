import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Eye, EyeOff, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { useAuth } from "@/features/auth/AuthContext";
import { registerSchema, type RegisterValues } from "@/features/auth/schemas";

/**
 * Self-registration. The backend creates a `student` account with
 * `is_active = false` (confirmed policy), so this screen ends in a
 * pending-activation message rather than a session.
 */
export function RegisterPage() {
  const { user, register: registerAccount } = useAuth();
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      full_name: "",
      email: "",
      password: "",
      password_confirmation: "",
      accept_terms: false,
    },
  });

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      const message = await registerAccount({
        full_name: values.full_name,
        email: values.email,
        password: values.password,
        password_confirmation: values.password_confirmation,
      });
      setConfirmation(message);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Registration failed. Please try again.");
    }
  });

  if (confirmation) {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-card p-6 text-center shadow-sm">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/10">
          <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-hidden="true" />
        </span>
        <h1 className="text-xl font-semibold tracking-tight">Registration received</h1>
        <p className="text-sm text-muted-foreground">{confirmation}</p>
        <Link
          to="/login"
          className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Go to sign in
        </Link>
        <p className="text-xs text-muted-foreground">
          You cannot sign in until an administrator has activated the account.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Create an account</h1>
        <p className="text-sm text-muted-foreground">
          Registration is open to CISC students. An administrator activates new accounts.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
        >
          {formError}
        </div>
      )}

      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm"
      >
        <Field
          label="Full name"
          type="text"
          autoComplete="name"
          placeholder="Juan Dela Cruz"
          error={errors.full_name?.message}
          {...register("full_name")}
        />

        <Field
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register("email")}
        />

        <Field
          label="Password"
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
          label="Confirm password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          error={errors.password_confirmation?.message}
          {...register("password_confirmation")}
        />

        <div className="space-y-1.5">
          <label className="flex items-start gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
              {...register("accept_terms")}
            />
            <span>
              I have read the{" "}
              <Link to="/privacy" className="text-primary underline-offset-4 hover:underline">
                privacy notice
              </Link>{" "}
              and the{" "}
              <Link to="/terms" className="text-primary underline-offset-4 hover:underline">
                terms of use
              </Link>
              .
            </span>
          </label>
          {errors.accept_terms && (
            <p className="text-xs text-destructive">{errors.accept_terms.message}</p>
          )}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? (
            "Creating account…"
          ) : (
            <>
              Create account
              <UserPlus className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
