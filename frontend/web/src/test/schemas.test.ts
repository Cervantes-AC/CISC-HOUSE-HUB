import { describe, expect, it } from "vitest";
import {
  forgotPasswordSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/features/auth/schemas";

/** The messages users read; guards them across validation-library upgrades. */
function messages(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues.map((issue) => issue.message) ?? [];
}

describe("auth form schemas", () => {
  it("explain a missing and a malformed email", () => {
    expect(messages(forgotPasswordSchema.safeParse({ email: "  " }))).toContain("Email is required.");
    expect(messages(forgotPasswordSchema.safeParse({ email: "nope" }))).toEqual([
      "Enter a valid email address.",
    ]);
    expect(forgotPasswordSchema.parse({ email: " a@school.edu " }).email).toBe("a@school.edu");
  });

  it("explain weak and mismatched passwords", () => {
    expect(
      messages(resetPasswordSchema.safeParse({ password: "short", password_confirmation: "short" })),
    ).toEqual(["Use at least 8 characters.", "Include at least one number."]);
    expect(
      messages(
        resetPasswordSchema.safeParse({ password: "longpass1", password_confirmation: "longpass2" }),
      ),
    ).toEqual(["Passwords do not match."]);
  });

  it("require the privacy notice to be accepted", () => {
    const values = {
      full_name: "Ana Cruz",
      email: "ana@school.edu",
      password: "longpass1",
      password_confirmation: "longpass1",
      accept_terms: false,
    };
    expect(messages(registerSchema.safeParse(values))).toEqual([
      "Accept the privacy notice and terms to continue.",
    ]);
  });
});
