import type { AuthUserRecord, UserAuthStore } from "@/lib/services/authService";

/**
 * In-memory `UserAuthStore` so auth services can be exercised without a
 * running MongoDB. Enforces identity uniqueness the way the database's
 * unique indexes would.
 */
export interface InMemoryAuthStore extends UserAuthStore {
  records: AuthUserRecord[];
}

export function makeInMemoryAuthStore(): InMemoryAuthStore {
  const records: AuthUserRecord[] = [];
  let nextId = 1;

  return {
    records,

    async findByEmail(email) {
      return records.find((record) => record.email === email) ?? null;
    },

    async usernameExists(username) {
      return records.some((record) => record.username === username);
    },

    async createUser({ email, username, passwordHash, name }) {
      if (
        records.some(
          (record) => record.email === email || record.username === username,
        )
      ) {
        throw new Error(`Identity already exists: ${email}`);
      }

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
