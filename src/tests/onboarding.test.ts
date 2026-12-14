import { describe, expect, it } from "vitest";

import {
  OnboardingError,
  checkUsernameAvailability,
  completeOnboarding,
  type OnboardingProfile,
  type OnboardingStore,
} from "@/lib/services/onboardingService";
import { onboardingSchema, usernameQuerySchema } from "@/lib/validators";

const VALID_BOOK = { workId: "OL893414W", title: "Dune" };

function validPayload() {
  return {
    username: "bhanu4125",
    name: "Bhanu Reddy",
    favoriteGenres: ["science-fiction", "history"],
    favoriteBooks: [VALID_BOOK],
  };
}

describe("onboardingSchema", () => {
  it("accepts a complete wizard payload", () => {
    const result = onboardingSchema.safeParse(validPayload());

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.favoriteBooks[0]).toEqual({
        workId: "OL893414W",
        title: "Dune",
        author: "",
        coverId: null,
      });
    }
  });

  it("trims the display name", () => {
    const result = onboardingSchema.safeParse({
      ...validPayload(),
      name: "  Bhanu  ",
    });

    expect(result.success && result.data.name).toBe("Bhanu");
  });

  it("accepts an empty name and no pinned books", () => {
    const result = onboardingSchema.safeParse({
      ...validPayload(),
      name: "",
      favoriteBooks: [],
    });

    expect(result.success).toBe(true);
  });

  it("requires at least one genre", () => {
    const result = onboardingSchema.safeParse({
      ...validPayload(),
      favoriteGenres: [],
    });

    expect(result.success).toBe(false);
  });

  it("rejects more than ten genres", () => {
    const result = onboardingSchema.safeParse({
      ...validPayload(),
      favoriteGenres: Array.from({ length: 11 }, (_, index) => `genre-${index}`),
    });

    expect(result.success).toBe(false);
  });

  it("rejects genres outside the vocabulary", () => {
    const result = onboardingSchema.safeParse({
      ...validPayload(),
      favoriteGenres: ["science-fiction", "not-a-genre"],
    });

    expect(result.success).toBe(false);
  });

  it("rejects more than four pinned books", () => {
    const result = onboardingSchema.safeParse({
      ...validPayload(),
      favoriteBooks: Array.from({ length: 5 }, (_, index) => ({
        workId: `OL${index + 1}W`,
        title: `Book ${index}`,
      })),
    });

    expect(result.success).toBe(false);
  });

  it("rejects a malformed work id", () => {
    const result = onboardingSchema.safeParse({
      ...validPayload(),
      favoriteBooks: [{ workId: "1984", title: "1984" }],
    });

    expect(result.success).toBe(false);
  });

  it("rejects reserved usernames", () => {
    const result = onboardingSchema.safeParse({
      ...validPayload(),
      username: "settings",
    });

    expect(result.success).toBe(false);
  });

  it("accepts a well-formed username query", () => {
    expect(
      usernameQuerySchema.safeParse({ username: "bhanu4125" }).success,
    ).toBe(true);
    expect(usernameQuerySchema.safeParse({ username: "ab" }).success).toBe(
      false,
    );
    expect(usernameQuerySchema.safeParse({ username: null }).success).toBe(
      false,
    );
  });
});

/** In-memory store mirroring the unique-index behaviour of MongoDB. */
function makeStore(
  taken: Record<string, string | undefined> = {},
): OnboardingStore & { profiles: Map<string, OnboardingProfile> } {
  const profiles = new Map<string, OnboardingProfile>();
  for (const [id, username] of Object.entries(taken)) {
    profiles.set(id, {
      username: username ?? "",
      name: "",
      favoriteGenres: [],
      favoriteBooks: [],
    });
  }

  return {
    profiles,
    async isUsernameTaken(username, excludeUserId) {
      for (const [id, profile] of profiles) {
        if (id !== excludeUserId && profile.username === username) {
          return true;
        }
      }
      return false;
    },
    async applyProfile(userId, profile) {
      for (const [id, existing] of profiles) {
        if (id !== userId && existing.username === profile.username) {
          throw Object.assign(new Error("E11000 duplicate key"), {
            code: 11000,
          });
        }
      }
      profiles.set(userId, profile);
      return { username: profile.username, onboardingCompletedAt: new Date() };
    },
  };
}

describe("checkUsernameAvailability", () => {
  it("reports a free handle", async () => {
    const availability = await checkUsernameAvailability(
      "bhanu4125",
      makeStore(),
    );

    expect(availability).toEqual({ available: true, blocker: null });
  });

  it("blocks reserved handles", async () => {
    const availability = await checkUsernameAvailability(
      "settings",
      makeStore(),
    );

    expect(availability).toEqual({ available: false, blocker: "reserved" });
  });

  it("blocks a handle another member owns", async () => {
    const store = makeStore({ "member-1": "bhanu4125" });

    const availability = await checkUsernameAvailability(
      "  BHANU4125 ",
      store,
    );

    expect(availability).toEqual({ available: false, blocker: "taken" });
  });

  it("excludes the caller from their own handle", async () => {
    const store = makeStore({ "member-1": "bhanu4125" });

    const availability = await checkUsernameAvailability(
      "bhanu4125",
      store,
      "member-1",
    );

    expect(availability.available).toBe(true);
  });
});

describe("completeOnboarding", () => {
  const profile: OnboardingProfile = {
    username: "  Bhanu4125 ",
    name: "  Bhanu Reddy  ",
    favoriteGenres: ["science-fiction"],
    favoriteBooks: [
      { workId: "OL893414W", title: "Dune", author: "Frank Herbert", coverId: 11481354 },
    ],
  };

  it("normalises identity fields before applying them", async () => {
    const store = makeStore();

    const result = await completeOnboarding("member-1", profile, store);

    expect(result.username).toBe("bhanu4125");
    expect(store.profiles.get("member-1")?.username).toBe("bhanu4125");
    expect(store.profiles.get("member-1")?.name).toBe("Bhanu Reddy");
    expect(result.onboardingCompletedAt).toBeInstanceOf(Date);
  });

  it("refuses a handle owned by someone else", async () => {
    const store = makeStore({ "member-2": "bhanu4125" });

    await expect(
      completeOnboarding("member-1", profile, store),
    ).rejects.toMatchObject({ name: "OnboardingError", failure: "USERNAME_TAKEN" });
  });

  it("maps a unique-index race onto a typed error", async () => {
    const racing: OnboardingStore = {
      isUsernameTaken: async () => false,
      applyProfile: async () => {
        throw Object.assign(new Error("E11000"), { code: 11000 });
      },
    };

    await expect(
      completeOnboarding("member-1", profile, racing),
    ).rejects.toMatchObject({ failure: "USERNAME_TAKEN" });
  });

  it("rethrows failures that are not handle collisions", async () => {
    const broken: OnboardingStore = {
      isUsernameTaken: async () => false,
      applyProfile: async () => {
        throw new Error("connection refused");
      },
    };

    await expect(
      completeOnboarding("member-1", profile, broken),
    ).rejects.toThrow("connection refused");
  });

  it("exposes the failure reason routes map onto HTTP statuses", async () => {
    const store = makeStore({ "member-2": "bhanu4125" });

    const error = await completeOnboarding("member-1", profile, store).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(OnboardingError);
    expect((error as OnboardingError).failure).toBe("USERNAME_TAKEN");
  });
});
