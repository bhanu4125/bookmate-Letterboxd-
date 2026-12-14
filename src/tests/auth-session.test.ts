import { describe, expect, it } from "vitest";
import type { Session, User } from "next-auth";

import {
  applyTokenToSession,
  enrichTokenFromUser,
  identityFromToken,
} from "@/lib/auth/session";

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: "665f1c2e8a4b2f0012345678",
    username: "bhanu4125",
    name: "Bhanu Reddy",
    email: "bhanu@example.com",
    image: "https://example.com/avatar.png",
    ...overrides,
  };
}

function makeSession(): Session {
  return {
    user: { id: "", username: "", name: null, email: null, image: null },
    expires: "2099-01-01T00:00:00.000Z",
  };
}

describe("enrichTokenFromUser", () => {
  it("copies identity fields from the user onto the token", () => {
    const token = enrichTokenFromUser({ sub: "665f1c2e8a4b2f0012345678" }, makeUser());

    expect(token.id).toBe("665f1c2e8a4b2f0012345678");
    expect(token.username).toBe("bhanu4125");
    expect(token.name).toBe("Bhanu Reddy");
    expect(token.email).toBe("bhanu@example.com");
    expect(token.picture).toBe("https://example.com/avatar.png");
  });

  it("normalises missing optional fields to null", () => {
    const token = enrichTokenFromUser(
      { sub: "abc" },
      makeUser({ name: null, email: null, image: null }),
    );

    expect(token.name).toBeNull();
    expect(token.email).toBeNull();
    expect(token.picture).toBeNull();
  });
});

describe("identityFromToken", () => {
  it("falls back to the subject claim when no id was stored", () => {
    const identity = identityFromToken({ sub: "sub-42", username: "reader" });

    expect(identity.id).toBe("sub-42");
    expect(identity.username).toBe("reader");
    expect(identity.name).toBeNull();
  });

  it("returns empty identity for a bare token", () => {
    const identity = identityFromToken({});

    expect(identity).toEqual({
      id: "",
      username: "",
      name: null,
      email: null,
      image: null,
    });
  });
});

describe("applyTokenToSession", () => {
  it("projects token identity onto the session", () => {
    const session = applyTokenToSession(
      makeSession(),
      enrichTokenFromUser({ sub: "665f1c2e8a4b2f0012345678" }, makeUser()),
    );

    expect(session.user.id).toBe("665f1c2e8a4b2f0012345678");
    expect(session.user.username).toBe("bhanu4125");
    expect(session.user.name).toBe("Bhanu Reddy");
    expect(session.user.email).toBe("bhanu@example.com");
    expect(session.user.image).toBe("https://example.com/avatar.png");
  });

  it("round-trips through enrich → identity → session", () => {
    const token = enrichTokenFromUser({ sub: "id-1" }, makeUser({ image: null }));
    const session = applyTokenToSession(makeSession(), token);

    expect(session.user.id).toBe(identityFromToken(token).id);
    expect(session.user.username).toBe(identityFromToken(token).username);
    expect(session.user.image).toBeNull();
  });

  it("keeps the session expiry untouched", () => {
    const original = makeSession();
    const session = applyTokenToSession(original, { sub: "x" });

    expect(session.expires).toBe(original.expires);
  });
});
