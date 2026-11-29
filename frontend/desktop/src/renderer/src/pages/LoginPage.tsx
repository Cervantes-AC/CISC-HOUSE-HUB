import { useState, type FormEvent } from "react";
import type {
  ApiConnectionStatus,
  DesktopLoginResult,
} from "../../../shared/api";
import { CiscLogo } from "../components/CiscLogo";
import { HouseRibbon } from "../components/HouseRibbon";

interface LoginPageProps {
  apiStatus: ApiConnectionStatus;
  sessionMessage?: string;
  onLogin: (email: string, password: string) => Promise<DesktopLoginResult>;
}

interface LoginFields {
  email: string;
  password: string;
}

export function validateLoginFields(
  fields: LoginFields,
): Partial<Record<keyof LoginFields, string>> {
  const errors: Partial<Record<keyof LoginFields, string>> = {};
  const email = fields.email.trim();

  if (!email) {
    errors.email = "Enter your administrator email.";
  } else if (
    email.length > 255 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    errors.email = "Enter a valid email address.";
  }

  if (!fields.password) {
    errors.password = "Enter your password.";
  } else if (fields.password.length < 8 || fields.password.length > 4096) {
    errors.password = "Password must be between 8 and 4096 characters.";
  }

  return errors;
}

export function LoginPage({
  apiStatus,
  sessionMessage,
  onLogin,
}: LoginPageProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof LoginFields, string>>
  >({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validateLoginFields({ email, password });
    setFieldErrors(errors);
    setMessage("");
    if (Object.keys(errors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await onLogin(email.trim(), password);
      if (result.status === "error") {
        setMessage(result.message);
        setFieldErrors(result.errors ?? {});
        return;
      }

    } catch {
      setMessage("Sign-in could not be completed. Try again.");
    } finally {
      setPassword("");
      setIsSubmitting(false);
    }
  }

  return (
    <section className="login-card" aria-labelledby="login-title">
      <HouseRibbon />
      <div className="welcome-icon">
        <CiscLogo size={72} />
      </div>
      <p className="eyebrow">COLLEGE HOUSE MANAGEMENT SYSTEM</p>
      <h1 id="login-title">Administrator Portal</h1>
      <p className="subtitle">Sign in with your administrator account</p>

      {sessionMessage && (
        <p className="login-notice" role="status">
          {sessionMessage}
        </p>
      )}
      {apiStatus.status === "disconnected" && (
        <p className="login-notice" role="status">
          {apiStatus.message}
        </p>
      )}

      <form className="login-form" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label htmlFor="admin-email">Email address</label>
          <input
            id="admin-email"
            name="email"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={255}
            value={email}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
            onChange={(event) => {
              setEmail(event.target.value);
              setFieldErrors((current) => ({ ...current, email: undefined }));
            }}
            disabled={isSubmitting}
          />
          {fieldErrors.email && (
            <span className="field-error" id="email-error">
              {fieldErrors.email}
            </span>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="admin-password">Password</label>
          <div className="password-input">
            <input
              id="admin-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              maxLength={4096}
              value={password}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? "password-error" : undefined
              }
              onChange={(event) => {
                setPassword(event.target.value);
                setFieldErrors((current) => ({
                  ...current,
                  password: undefined,
                }));
              }}
              disabled={isSubmitting}
            />
            <button
              className="password-toggle"
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((shown) => !shown)}
              disabled={isSubmitting}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {fieldErrors.password && (
            <span className="field-error" id="password-error">
              {fieldErrors.password}
            </span>
          )}
        </div>

        {message && (
          <p className="login-error" role="alert">
            {message}
          </p>
        )}

        <button className="sign-in-button" type="submit" disabled={isSubmitting}>
          {isSubmitting ? (
            <>
              <span className="button-spinner" aria-hidden="true" />
              Signing in…
            </>
          ) : (
            "Sign in"
          )}
        </button>
      </form>

      <div className="login-api-status" role="status" aria-live="polite">
        <span
          className={`connection-status-indicator connection-status-indicator--${apiStatus.status}`}
        />
        API{" "}
        {apiStatus.status === "checking"
          ? "checking"
          : apiStatus.status === "connected"
            ? "connected"
            : "disconnected"}
      </div>
    </section>
  );
}
