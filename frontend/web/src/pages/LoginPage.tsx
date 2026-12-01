import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { AuthAlert, AuthCard, AuthHeading, AuthSwitch } from "@/features/auth/AuthPanel";
import { useAuth } from "@/features/auth/AuthContext";
import { loginSchema, type LoginValues } from "@/features/auth/schemas";
import { consumeSessionExpiredNotice } from "@/lib/session";

interface LocationState {
  from?: string;
}

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  // Set when a request came back 401 mid-session (see AuthProvider).
  const [sessionExpired] = useState(consumeSessionExpiredNotice);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  // The page the route guard sent them from (a scanned check-in link keeps its
  // query), or the dashboard on a direct visit. Every role shares the same shell;
  // the visible modules differ, and the API enforces the rest.
  const from = (location.state as LocationState | null)?.from;
  const destination = from && from !== "/login" ? from : "/dashboard";

  // A signed-in visitor never sees this screen. This also runs the moment
  // sign-in succeeds, so it must lead to the same place as the submit handler.
  if (user) {
    return <Navigate to={destination} replace />;
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      await login(values.email, values.password);
      navigate(destination, { replace: true });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Sign-in failed. Please try again.");
    }
  });

  return (
    <div className="space-y-7">
      <AuthHeading
        eyebrow="Members only"
        title="Sign in"
        description="Use an account that has been activated by an administrator."
      />

      {sessionExpired && !formError && (
        <Banner tone="info" autoHideMs={0}>
          Your session expired, so you were signed out. Sign in again to pick up where you left off.
        </Banner>
      )}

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

          <Field
            label="Password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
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

          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <Button type="submit" size="lg" className="w-full rounded-full" disabled={isSubmitting}>
            {isSubmitting ? (
              "Signing in…"
            ) : (
              <>
                Sign in
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </Button>
        </form>
      </AuthCard>

      <div className="space-y-3">
        <AuthSwitch prompt="No account yet?" label="Create one" to="/register" />
        <p className="text-center text-xs text-muted-foreground">
          New accounts stay inactive until an administrator reviews them.
        </p>
      </div>
    </div>
  );
}
