import { describe, expect, it } from "vitest";

import { describeAuthError } from "@/lib/auth/errors";

describe("describeAuthError", () => {
  it("explains failed credentials", () => {
    expect(describeAuthError("CredentialsSignin")).toBe(
      "That email and password don't match an account.",
    );
  });

  it("explains a linked-account collision", () => {
    expect(describeAuthError("OAuthAccountNotLinked")).toContain(
      "different sign-in method",
    );
  });

  it("gives every documented code a specific, actionable message", () => {
    const codes = [
      "AccessDenied",
      "Verification",
      "OAuthSignin",
      "OAuthCallback",
      "OAuthAccountNotLinked",
      "OAuthCreateAccount",
      "EmailCreateAccount",
      "Callback",
      "Configuration",
      "SessionRequired",
    ];
    const fallback = describeAuthError("Default");

    for (const code of codes) {
      const message = describeAuthError(code);
      expect(message).not.toBe("");
      expect(message).not.toBe(fallback);
      expect(message.endsWith(".")).toBe(true);
    }
  });

  it("falls back for unknown codes", () => {
    expect(describeAuthError("SomethingNew")).toBe(
      "Something went wrong. Try again.",
    );
  });

  it("falls back for a missing code", () => {
    expect(describeAuthError(undefined)).toBe(
      "Something went wrong. Try again.",
    );
    expect(describeAuthError(null)).toBe("Something went wrong. Try again.");
    expect(describeAuthError("")).toBe("Something went wrong. Try again.");
  });
});
