import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";
import type { Session } from "next-auth";

import {
  AUTH_PAGES,
  PROTECTED_PREFIXES,
  authMatcherPatterns,
  decideRoute,
  isAuthPage,
  isProtectedPath,
} from "@/lib/auth/routes";
import { toSessionUser } from "@/lib/auth/sessionUser";

describe("isProtectedPath", () => {
  it.each(PROTECTED_PREFIXES)("protects %s and its children", (prefix) => {
    expect(isProtectedPath(prefix)).toBe(true);
    expect(isProtectedPath(`${prefix}/nested/deep`)).toBe(true);
  });

  it("does not match a longer sibling path", () => {
    expect(isProtectedPath("/settings-api")).toBe(false);
    expect(isProtectedPath("/onboarding-checklist")).toBe(false);
  });

  it("leaves public surfaces alone", () => {
    for (const path of ["/", "/books", "/login", "/register", "/api/auth/session"]) {
      expect(isProtectedPath(path)).toBe(false);
    }
  });
});

describe("isAuthPage", () => {
  it.each(AUTH_PAGES)("recognises %s", (page) => {
    expect(isAuthPage(page)).toBe(true);
  });

  it("rejects nested and unrelated paths", () => {
    expect(isAuthPage("/login/extra")).toBe(false);
    expect(isAuthPage("/onboarding")).toBe(false);
    expect(isAuthPage("/")).toBe(false);
  });
});

describe("decideRoute", () => {
  it("lets anonymous visitors browse public pages", () => {
    expect(decideRoute("/", false)).toBe("allow");
    expect(decideRoute("/books", false)).toBe("allow");
    expect(decideRoute("/api/auth/session", false)).toBe("allow");
  });

  it("sends anonymous visitors to sign in for protected pages", () => {
    expect(decideRoute("/settings", false)).toBe("sign-in");
    expect(decideRoute("/onboarding", false)).toBe("sign-in");
    expect(decideRoute("/challenges/2026", false)).toBe("sign-in");
  });

  it("lets signed-in members into protected pages", () => {
    expect(decideRoute("/settings", true)).toBe("allow");
    expect(decideRoute("/import", true)).toBe("allow");
  });

  it("lets anonymous visitors see the auth pages", () => {
    expect(decideRoute("/login", false)).toBe("allow");
    expect(decideRoute("/register", false)).toBe("allow");
  });

  it("bounces signed-in members off the auth pages", () => {
    expect(decideRoute("/login", true)).toBe("home");
    expect(decideRoute("/register", true)).toBe("home");
  });
});

describe("middleware matcher", () => {
  /** Extracts the literal `config.matcher` array from the middleware source. */
  function declaredMatcher(): string[] {
    const source = readFileSync(
      join(process.cwd(), "src", "middleware.ts"),
      "utf8",
    );
    const block = source.match(/matcher:\s*\[([\s\S]*?)\]/);
    expect(block, "middleware must declare a literal config.matcher").not.toBeNull();
    return [...(block?.[1] ?? "").matchAll(/"([^"]+)"/g)].map(
      (found) => found[1] ?? "",
    );
  }

  it("stays in step with the route rules", () => {
    expect(declaredMatcher()).toEqual(authMatcherPatterns());
  });

  it("covers both auth pages and every protected surface", () => {
    const patterns = authMatcherPatterns();
    expect(patterns).toEqual(
      expect.arrayContaining([
        "/login",
        "/register",
        // `:path*` matches zero segments, so these also cover the bare roots.
        ...PROTECTED_PREFIXES.map((prefix) => `${prefix}/:path*`),
      ]),
    );
  });

  it("uses only Next.js matcher strings", () => {
    for (const pattern of authMatcherPatterns()) {
      expect(pattern.startsWith("/")).toBe(true);
    }
    const patterns = authMatcherPatterns();
    expect(new Set(patterns).size).toBe(patterns.length);
  });
});

describe("toSessionUser", () => {
  const session: Session = {
    user: {
      id: "665f1c2e8a4b2f0012345678",
      username: "bhanu4125",
      name: "Bhanu Reddy",
      email: "bhanu@example.com",
      image: null,
    },
    expires: "2099-01-01T00:00:00.000Z",
  };

  it("projects the identity onto a plain object", () => {
    expect(toSessionUser(session)).toEqual({
      id: "665f1c2e8a4b2f0012345678",
      username: "bhanu4125",
      name: "Bhanu Reddy",
      email: "bhanu@example.com",
      image: null,
    });
  });

  it("normalises absent optional fields to null", () => {
    const bare = {
      user: { id: "id-1", username: "reader" },
      expires: session.expires,
    } as Session;

    expect(toSessionUser(bare)).toEqual({
      id: "id-1",
      username: "reader",
      name: null,
      email: null,
      image: null,
    });
  });

  it("returns null without a usable session", () => {
    expect(toSessionUser(null)).toBeNull();
    expect(toSessionUser(undefined)).toBeNull();
    expect(toSessionUser({ expires: session.expires } as Session)).toBeNull();
  });
});
