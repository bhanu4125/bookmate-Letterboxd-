import { describe, expect, it } from "vitest";

import { verifyPassword } from "@/lib/auth/password";
import {
  registerMember,
  type UserAuthStore,
} from "@/lib/services/authService";
import { registerSchema } from "@/lib/validators";
import { makeInMemoryAuthStore } from "./helpers/inMemoryAuthStore";

describe("registerSchema", () => {
  const valid = {
    email: "bhanu@example.com",
    username: "bhanu4125",
    password: "correct-horse-battery",
    name: "Bhanu Reddy",
  };

  it("accepts a well-formed payload", () => {
    const result = registerSchema.safeParse(valid);

    expect(result.success).toBe(true);
  });

  it("makes the display name optional", () => {
    const { email, username, password } = valid;

    expect(registerSchema.safeParse({ email, username, password }).success).toBe(
      true,
    );
  });

  it("trims the display name", () => {
    const result = registerSchema.safeParse({ ...valid, name: "  Bhanu  " });

    expect(result.success && result.data.name).toBe("Bhanu");
  });

  it("rejects a malformed email", () => {
    const result = registerSchema.safeParse({ ...valid, email: "not-an-email" });

    expect(result.success).toBe(false);
  });

  it("rejects a password shorter than eight characters", () => {
    const result = registerSchema.safeParse({ ...valid, password: "short" });

    expect(result.success).toBe(false);
  });

  it("rejects an oversized password to bound bcrypt input", () => {
    const result = registerSchema.safeParse({
      ...valid,
      password: "x".repeat(129),
    });

    expect(result.success).toBe(false);
  });

  it("rejects usernames with illegal characters", () => {
    const result = registerSchema.safeParse({ ...valid, username: "Bhanu R" });

    expect(result.success).toBe(false);
  });

  it.each(["login", "settings", "api", "admin", "onboarding"])(
    "rejects the reserved username %s",
    (username) => {
      expect(registerSchema.safeParse({ ...valid, username }).success).toBe(
        false,
      );
    },
  );

  it("strips unknown keys instead of failing", () => {
    const result = registerSchema.safeParse({ ...valid, isAdmin: true });

    expect(result.success && "isAdmin" in result.data).toBe(false);
  });
});

describe("registerMember", () => {
  it("creates a member with a bcrypt-hashed password", async () => {
    const store = makeInMemoryAuthStore();

    const user = await registerMember(
      {
        email: "Bhanu@Example.com",
        username: "Bhanu4125",
        password: "correct-horse-battery",
        name: "Bhanu Reddy",
      },
      store,
    );

    expect(user.email).toBe("bhanu@example.com");
    expect(user.username).toBe("bhanu4125");
    expect(user.name).toBe("Bhanu Reddy");
    expect(user.passwordHash).not.toBe("correct-horse-battery");
    await expect(
      verifyPassword("correct-horse-battery", user.passwordHash),
    ).resolves.toBe(true);
  });

  it("rejects a duplicate email with a field-scoped error", async () => {
    const store = makeInMemoryAuthStore();
    await registerMember(
      { email: "bhanu@example.com", username: "first", password: "password1" },
      store,
    );

    await expect(
      registerMember(
        { email: "bhanu@example.com", username: "second", password: "password1" },
        store,
      ),
    ).rejects.toMatchObject({ name: "RegistrationError", field: "email" });
  });

  it("rejects a duplicate username even with a different email", async () => {
    const store = makeInMemoryAuthStore();
    await registerMember(
      { email: "first@example.com", username: "bhanu4125", password: "password1" },
      store,
    );

    await expect(
      registerMember(
        { email: "second@example.com", username: "bhanu4125", password: "password1" },
        store,
      ),
    ).rejects.toMatchObject({ name: "RegistrationError", field: "username" });
  });

  it("normalises identity fields before the uniqueness lookup", async () => {
    const store = makeInMemoryAuthStore();
    await registerMember(
      { email: "bhanu@example.com", username: "bhanu4125", password: "password1" },
      store,
    );

    await expect(
      registerMember(
        {
          email: "  BHANU@EXAMPLE.COM ",
          username: "  Bhanu4125 ",
          password: "password1",
        },
        store,
      ),
    ).rejects.toMatchObject({ field: "email" });
  });

  it("maps a unique-index race onto a field-scoped error", async () => {
    // Pre-checks pass (nothing stored) but the insert loses the race.
    const racingStore: UserAuthStore = {
      findByEmail: async () => null,
      usernameExists: async () => false,
      createUser: async () => {
        throw Object.assign(new Error("E11000 duplicate key"), {
          code: 11000,
          keyPattern: { username: 1 },
        });
      },
    };

    await expect(
      registerMember(
        { email: "race@example.com", username: "racer", password: "password1" },
        racingStore,
      ),
    ).rejects.toMatchObject({ name: "RegistrationError", field: "username" });
  });

  it("rethrows errors that are not identity collisions", async () => {
    const broken: UserAuthStore = {
      findByEmail: async () => null,
      usernameExists: async () => false,
      createUser: async () => {
        throw new Error("connection refused");
      },
    };

    await expect(
      registerMember(
        { email: "a@b.co", username: "reader", password: "password1" },
        broken,
      ),
    ).rejects.toThrow("connection refused");
  });
});
