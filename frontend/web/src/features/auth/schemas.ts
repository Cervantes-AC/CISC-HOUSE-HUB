import { z } from "zod";

/**
 * Client-side validation mirrors the Laravel Form Requests
 * (backend/app/Http/Requests/Api/V1). Laravel still validates every request —
 * these rules exist for immediate, inline feedback.
 */

const email = z
  .string()
  .trim()
  .min(1, "Email is required.")
  .email("Enter a valid email address.")
  .max(255, "Email is too long.");

const password = z
  .string()
  .min(8, "Use at least 8 characters.")
  .regex(/[A-Za-z]/, "Include at least one letter.")
  .regex(/\d/, "Include at least one number.");

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required."),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, "Enter your full name.").max(150, "Name is too long."),
    email,
    password,
    password_confirmation: z.string().min(1, "Confirm your password."),
    accept_terms: z.boolean().refine((value) => value === true, {
      message: "Accept the privacy notice and terms to continue.",
    }),
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match.",
  });
export type RegisterValues = z.infer<typeof registerSchema>;

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name.").max(150, "Name is too long."),
});
export type ProfileValues = z.infer<typeof profileSchema>;

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Enter your current password."),
    password,
    password_confirmation: z.string().min(1, "Confirm your new password."),
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match.",
  })
  .refine((values) => values.password !== values.current_password, {
    path: ["password"],
    message: "Choose a password you have not used just now.",
  });
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password,
    password_confirmation: z.string().min(1, "Confirm your password."),
  })
  .refine((values) => values.password === values.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match.",
  });
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
