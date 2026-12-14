import { describe, expect, it } from "vitest";

import { User, toPublicUser, type UserDocument } from "@/lib/db/models/user";

/** In-memory document with the Mongoose methods the tests drive directly. */
type TestUser = UserDocument & {
  validate(): Promise<void>;
};

/** Builds an in-memory document — no MongoDB connection required. */
function makeUser(overrides: Partial<Record<string, unknown>> = {}): TestUser {
  return new User({
    email: "Bhanu@Example.com",
    username: "Bhanu4125",
    passwordHash: "$2b$12$abcdefghijklmnopqrstuu",
    ...overrides,
  }) as unknown as TestUser;
}

describe("user schema", () => {
  it("declares the strict schema with timestamps", () => {
    expect(User.schema.get("strict")).toBe(true);
    expect(User.schema.get("timestamps")).toBe(true);
  });

  it("never selects the password hash implicitly", () => {
    const path = User.schema.path("passwordHash");
    expect(path?.options.select).toBe(false);
  });

  it("marks email and username as unique", () => {
    expect(User.schema.path("email")?.options.unique).toBe(true);
    expect(User.schema.path("username")?.options.unique).toBe(true);
  });

  it("registers every compound index the queries rely on", () => {
    const patterns = User.schema.indexes().map(([keys]) => Object.keys(keys));

    expect(patterns).toEqual(
      expect.arrayContaining([
        ["email"],
        ["username"],
        ["createdAt"],
        ["stats.booksRead", "username"],
        ["favoriteGenres"],
        ["onboardingCompletedAt"],
        ["role", "createdAt"],
      ]),
    );
  });

  it("partially indexes only members who have not onboarded", () => {
    const onboardingIndex = User.schema
      .indexes()
      .find(([keys]) => "onboardingCompletedAt" in keys);

    expect(onboardingIndex?.[1]).toMatchObject({
      partialFilterExpression: { onboardingCompletedAt: null },
    });
  });
});

describe("validation hooks", () => {
  it("lowercases identity fields and trims profile text", async () => {
    const doc = makeUser({
      email: "  BHANU@Example.COM ",
      username: "  Bhanu4125 ",
      name: "  Bhanu Reddy  ",
      bio: "  Reads sci-fi.  ",
    });

    await doc.validate();

    expect(doc.username).toBe("bhanu4125");
    expect(doc.email).toBe("bhanu@example.com");
    expect(doc.name).toBe("Bhanu Reddy");
    expect(doc.bio).toBe("Reads sci-fi.");
  });

  it("rejects an email without a domain", async () => {
    const doc = makeUser({ email: "not-an-email" });

    await expect(doc.validate()).rejects.toThrow(/valid email/i);
  });

  it("rejects a username shorter than three characters", async () => {
    const doc = makeUser({ username: "ab" });

    await expect(doc.validate()).rejects.toThrow(/at least 3 characters/i);
  });

  it("rejects more than four favourite books", async () => {
    const doc = makeUser({
      favoriteBooks: Array.from({ length: 5 }, (_, index) => ({
        workId: `OL${index}W`,
        title: `Book ${index}`,
      })),
    });

    await expect(doc.validate()).rejects.toThrow(/at most 4 favourite books/i);
  });

  it("rejects more than ten favourite genres", async () => {
    const doc = makeUser({
      favoriteGenres: Array.from({ length: 11 }, (_, index) => `genre-${index}`),
    });

    await expect(doc.validate()).rejects.toThrow(/at most 10 favourite genres/i);
  });
});

describe("save hooks", () => {
  /** Runs the schema's registered `pre('save')` stack against a document. */
  async function runPreSave(doc: UserDocument): Promise<void> {
    const hooks = (
      User.schema as unknown as {
        s: {
          hooks: {
            execPre: (name: string, context: unknown, args: unknown[]) => Promise<unknown[]>;
          };
        };
      }
    ).s.hooks;

    await hooks.execPre("save", doc, [{}]);
  }

  it("clamps negative counters to zero", async () => {
    const doc = makeUser({ stats: { booksRead: -5, pagesRead: 120 } });

    await runPreSave(doc);

    expect(doc.stats.booksRead).toBe(0);
    expect(doc.stats.pagesRead).toBe(120);
  });

  it("leaves non-negative counters untouched", async () => {
    const doc = makeUser({ stats: { booksRead: 42 } });

    await runPreSave(doc);

    expect(doc.stats.booksRead).toBe(42);
  });
});

describe("virtuals", () => {
  it("builds the profile URL from the username", () => {
    expect(makeUser({ username: "bhanu4125" }).profileUrl).toBe("/bhanu4125");
  });

  it("derives initials from the display name", () => {
    expect(makeUser({ name: "Bhanu Reddy" }).initials).toBe("BR");
  });

  it("falls back to the username for initials", () => {
    expect(makeUser({ name: "", username: "bhanu4125" }).initials).toBe("B");
  });

  it("reports onboarding state", () => {
    expect(makeUser().isOnboarded).toBe(false);
    expect(makeUser({ onboardingCompletedAt: new Date() }).isOnboarded).toBe(
      true,
    );
  });
});

describe("toPublicUser", () => {
  it("strips the password hash and every private field", () => {
    const doc = makeUser({
      name: "Bhanu Reddy",
      favoriteGenres: ["science-fiction", "history"],
      favoriteBooks: [
        { workId: "OL45804W", title: "Dune", author: "Frank Herbert" },
      ],
      onboardingCompletedAt: new Date("2026-01-01"),
    });

    const publicUser = toPublicUser(doc);

    expect(publicUser).not.toHaveProperty("passwordHash");
    expect(publicUser).not.toHaveProperty("email");
    expect(publicUser).not.toHaveProperty("emailVerified");
    expect(Object.keys(publicUser)).not.toContain("passwordHash");
  });

  it("projects identity, taste, and computed fields", () => {
    const doc = makeUser({
      name: "Bhanu Reddy",
      favoriteGenres: ["science-fiction"],
      favoriteBooks: [
        { workId: "OL45804W", title: "Dune", author: "Frank Herbert", coverId: 99 },
      ],
    });

    const publicUser = toPublicUser(doc);

    expect(publicUser.id).toBe(doc._id.toString());
    expect(publicUser.username).toBe("bhanu4125");
    expect(publicUser.name).toBe("Bhanu Reddy");
    expect(publicUser.role).toBe("member");
    expect(publicUser.favoriteGenres).toEqual(["science-fiction"]);
    expect(publicUser.favoriteBooks[0]).toEqual({
      workId: "OL45804W",
      title: "Dune",
      author: "Frank Herbert",
      coverId: 99,
    });
    expect(publicUser.profileUrl).toBe("/bhanu4125");
    expect(publicUser.initials).toBe("BR");
    expect(publicUser.isOnboarded).toBe(false);
    expect(publicUser.stats.booksRead).toBe(0);
    expect(publicUser.privacy.isPrivate).toBe(false);
  });

  it("defaults a blank display name to null", () => {
    expect(toPublicUser(makeUser({ name: "" })).name).toBeNull();
  });

  it("copies counters so callers cannot mutate the document", () => {
    const doc = makeUser({ stats: { booksRead: 12 } });
    const publicUser = toPublicUser(doc);

    publicUser.stats.booksRead = 999;

    expect(doc.stats.booksRead).toBe(12);
  });
});
