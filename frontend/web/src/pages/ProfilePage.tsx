import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Banner } from "@/components/ui/Banner";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { Surface } from "@/components/ui/Surface";
import { useAuth } from "@/features/auth/AuthContext";
import {
  changePasswordSchema,
  profileSchema,
  type ChangePasswordValues,
  type ProfileValues,
} from "@/features/auth/schemas";
import { formatDate, formatTime } from "@/lib/format";
import { roleLabel } from "@/lib/roles";

type Notice = { tone: "ok" | "err"; text: string } | null;

/** The signed-in person's own account: name, password and sign-in details. Every role uses it. */
export function ProfilePage() {
  const { user, updateProfile, changePassword } = useAuth();
  const [nameNotice, setNameNotice] = useState<Notice>(null);
  const [passwordNotice, setPasswordNotice] = useState<Notice>(null);

  const nameForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: { full_name: user?.full_name ?? "" },
  });
  const passwordForm = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { current_password: "", password: "", password_confirmation: "" },
  });

  if (!user) return null;

  const saveName = nameForm.handleSubmit(async (values) => {
    setNameNotice(null);
    try {
      await updateProfile(values.full_name);
      setNameNotice({ tone: "ok", text: "Name saved." });
    } catch (error) {
      setNameNotice({ tone: "err", text: error instanceof Error ? error.message : "Your name could not be saved." });
    }
  });

  const savePassword = passwordForm.handleSubmit(async (values) => {
    setPasswordNotice(null);
    try {
      const message = await changePassword(values);
      passwordForm.reset();
      setPasswordNotice({ tone: "ok", text: message });
    } catch (error) {
      setPasswordNotice({ tone: "err", text: error instanceof Error ? error.message : "The password could not be changed." });
    }
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Profile"
        description="Your details, name and password. Your email address and role are set by an administrator."
      />

      <Surface padding="md">
        <h2 className="text-[1.15rem] font-medium">Account</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Email</dt>
            <dd className="font-medium">{user.email}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Role</dt>
            <dd className="font-medium">{roleLabel(user.role)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Status</dt>
            <dd className="font-medium">{user.is_active ? "Active" : "Pending activation"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Last sign-in</dt>
            <dd className="font-medium">
              {user.last_login_at ? `${formatDate(user.last_login_at)}, ${formatTime(user.last_login_at)}` : "Not recorded"}
            </dd>
          </div>
        </dl>
      </Surface>

      <Surface padding="md">
        <h2 className="text-[1.15rem] font-medium">Name</h2>
        <form onSubmit={saveName} noValidate className="mt-4 max-w-md space-y-4">
          <Field
            label="Full name"
            autoComplete="name"
            error={nameForm.formState.errors.full_name?.message}
            {...nameForm.register("full_name")}
          />
          {nameNotice && <Banner tone={nameNotice.tone}>{nameNotice.text}</Banner>}
          <Button type="submit" disabled={nameForm.formState.isSubmitting}>
            {nameForm.formState.isSubmitting ? "Saving…" : "Save name"}
          </Button>
        </form>
      </Surface>

      <Surface padding="md">
        <h2 className="text-[1.15rem] font-medium">Change password</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          You stay signed in on this device. Every other device is signed out.
        </p>
        <form onSubmit={savePassword} noValidate className="mt-4 max-w-md space-y-4">
          <Field
            label="Current password"
            type="password"
            autoComplete="current-password"
            error={passwordForm.formState.errors.current_password?.message}
            {...passwordForm.register("current_password")}
          />
          <Field
            label="New password"
            type="password"
            autoComplete="new-password"
            hint="At least 8 characters, including a letter and a number."
            error={passwordForm.formState.errors.password?.message}
            {...passwordForm.register("password")}
          />
          <Field
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            error={passwordForm.formState.errors.password_confirmation?.message}
            {...passwordForm.register("password_confirmation")}
          />
          {passwordNotice && <Banner tone={passwordNotice.tone}>{passwordNotice.text}</Banner>}
          <Button type="submit" disabled={passwordForm.formState.isSubmitting}>
            {passwordForm.formState.isSubmitting ? "Changing…" : "Change password"}
          </Button>
        </form>
      </Surface>
    </div>
  );
}
