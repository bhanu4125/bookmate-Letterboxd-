import { describe, expect, it } from "vitest";

import { verifyPassword } from "@/lib/auth/password";
import {
  authenticateCredentials,
  createUserWithPassword,
  normalizeEmail,
  normalizeUsername,
  type AuthUserRecord,
  type UserAuthStore,
} from "@/lib/services/authService";

/** In-memory store so the service can be tested without MongoDB. */
function makeStore(): UserAuthStore & { records: AuthUserRecord[] } {
  const records: AuthUserRecord[] = [];
  let nextId = 1;

  return {
    records,
    async findByEmail(email) {
      return records.find((record) => record.email === email) ?? null;
    },
    async createUser({ email, username, passwordHash, name }) {
      const record: AuthUserRecord = {
        id: `id-${nextId++}`,
        email,
        username,
        name: name === "" ? null : name,
        image: null,
        passwordHash,
      };
      records.push(record);
      return record;
    },
  };
}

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
