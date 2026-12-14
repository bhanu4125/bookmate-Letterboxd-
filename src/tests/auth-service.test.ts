import { describe, expect, it } from "vitest";

import { verifyPassword } from "@/lib/auth/password";
import {
  authenticateCredentials,
  createUserWithPassword,
  normalizeEmail,
  normalizeUsername,
  type UserAuthStore,
} from "@/lib/services/authService";
import { makeInMemoryAuthStore } from "./helpers/inMemoryAuthStore";

/** In-memory store so the service can be tested without MongoDB. */
const makeStore = makeInMemoryAuthStore;

describe("normalizers", () => {
  it("lowercases and trims emails", () => {
    expect(normalizeEmail("  Bhanu@Example.COM ")).toBe("bhanu@example.com");
  });

  it("lowercases and trims usernames", () => {
    expect(normalizeUsername("  Bhanu4125 ")).toBe("bhanu4125");
  });
});

describe("createUserWithPassword", () => {
  it("stores a bcrypt hash rather than the plaintext", async () => {
    const store = makeStore();

    const user = await createUserWithPassword(
      {
        email: "Bhanu@Example.com",
        username: "Bhanu4125",
        password: "hunter2hunter2",
        name: "Bhanu",
      },
      store,
    );

    expect(user.email).toBe("bhanu@example.com");
    expect(user.username).toBe("bhanu4125");
    expect(user.name).toBe("Bhanu");
    expect(user.passwordHash).not.toBe("hunter2hunter2");
    await expect(
      verifyPassword("hunter2hunter2", user.passwordHash),
    ).resolves.toBe(true);
    await expect(verifyPassword("wrong", user.passwordHash)).resolves.toBe(
      false,
    );
  });

  it("defaults a blank display name to null", async () => {
    const store = makeStore();

    const user = await createUserWithPassword(
      { email: "a@b.co", username: "reader", password: "pw" },
      store,
    );

    expect(user.name).toBeNull();
  });
});

describe("authenticateCredentials", () => {
  async function seed(store: UserAuthStore): Promise<void> {
    await createUserWithPassword(
      {
        email: "bhanu@example.com",
        username: "bhanu4125",
        password: "correct-password",
      },
      store,
    );
  }

  it("returns the record for valid credentials", async () => {
    const store = makeStore();
    await seed(store);

    const user = await authenticateCredentials(
      "  BHANU@example.com ",
      "correct-password",
      store,
    );

    expect(user?.username).toBe("bhanu4125");
  });

  it("rejects a wrong password", async () => {
    const store = makeStore();
    await seed(store);

    await expect(
      authenticateCredentials("bhanu@example.com", "nope", store),
    ).resolves.toBeNull();
  });

  it("rejects an unknown email", async () => {
    const store = makeStore();
    await seed(store);

    await expect(
      authenticateCredentials("ghost@example.com", "correct-password", store),
    ).resolves.toBeNull();
  });

  it("does not leak whether the email exists", async () => {
    const store = makeStore();
    await seed(store);

    const known = await authenticateCredentials(
      "bhanu@example.com",
      "wrong",
      store,
    );
    const unknown = await authenticateCredentials(
      "ghost@example.com",
      "wrong",
      store,
    );

    expect(known).toBeNull();
    expect(unknown).toBeNull();
  });
});
