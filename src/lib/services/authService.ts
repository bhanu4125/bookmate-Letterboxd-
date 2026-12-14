import { hashPassword, equalizeTiming, verifyPassword } from "@/lib/auth/password";
import { User } from "@/lib/db/models/user";

/**
 * Authentication service.
 *
 * All persistence flows through a `UserAuthStore` so the domain logic is
 * unit-testable without a running MongoDB; the Mongoose-backed store is the
 * default used by the app.
 */

/** A user record as seen by the auth layer (includes the secret hash). */
export interface AuthUserRecord {
  id: string;
  email: string;
  username: string;
  name: string | null;
  image: string | null;
  passwordHash: string;
}

export interface CreateUserInput {
  email: string;
  username: string;
  password: string;
  name?: string;
}

export interface UserAuthStore {
  findByEmail(email: string): Promise<AuthUserRecord | null>;
  createUser(input: {
    email: string;
    username: string;
    passwordHash: string;
    name: string;
  }): Promise<AuthUserRecord>;
}

/** Normalises an email for storage and lookup. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Normalises a username for storage and lookup. */
export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

/** MongoDB-backed store used in production. */
export const mongoUserAuthStore: UserAuthStore = {
  async findByEmail(email) {
    const doc = await User.findOne({ email: normalizeEmail(email) }).select(
      "+passwordHash",
    );
    if (doc === null) {
      return null;
    }
    return {
      id: doc._id.toString(),
      email: doc.email,
      username: doc.username,
      name: doc.name === "" ? null : doc.name,
      image: doc.image ?? null,
      passwordHash: doc.passwordHash,
    };
  },

  async createUser({ email, username, passwordHash, name }) {
    const doc = await User.create({
      email: normalizeEmail(email),
      username: normalizeUsername(username),
      passwordHash,
      name,
    });
    return {
      id: doc._id.toString(),
      email: doc.email,
      username: doc.username,
      name: doc.name === "" ? null : doc.name,
      image: doc.image ?? null,
      passwordHash: doc.passwordHash,
    };
  },
};

/**
 * Verifies an email/password pair.
 *
 * Returns the matching record or `null`. Unknown emails still pay the cost of
 * a bcrypt comparison so attackers cannot enumerate accounts by timing.
 */
export async function authenticateCredentials(
  email: string,
  password: string,
  store: UserAuthStore = mongoUserAuthStore,
): Promise<AuthUserRecord | null> {
  const record = await store.findByEmail(normalizeEmail(email));
  if (record === null) {
    await equalizeTiming(password);
    return null;
  }

  const valid = await verifyPassword(password, record.passwordHash);
  return valid ? record : null;
}

/**
 * Creates a user with a freshly hashed password.
 *
 * Duplicate `email`/`username` collisions surface as the underlying store's
 * error, which the registration route maps to a 409.
 */
export async function createUserWithPassword(
  input: CreateUserInput,
  store: UserAuthStore = mongoUserAuthStore,
): Promise<AuthUserRecord> {
  const passwordHash = await hashPassword(input.password);
  return store.createUser({
    email: normalizeEmail(input.email),
    username: normalizeUsername(input.username),
    passwordHash,
    name: input.name?.trim() ?? "",
  });
}
