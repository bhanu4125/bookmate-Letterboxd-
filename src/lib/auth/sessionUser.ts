import type { Session } from "next-auth";

/**
 * The identity every consumer of the session works with.
 *
 * Type-only dependency on NextAuth plus a plain mapper, so this module is
 * safe to import from client hooks and server guards alike.
 */
export interface SessionUser {
  /** Surrogate user id (Mongo ObjectId string). */
  id: string;
  /** Unique public handle, e.g. `bhanu4125`. */
  username: string;
  name: string | null;
  email: string | null;
  image: string | null;
}

/** Projects a session onto its user, normalising every optional to `null`. */
export function toSessionUser(session: Session | null | undefined): SessionUser | null {
  const user = session?.user;
  if (user?.id === undefined) {
    return null;
  }

  return {
    id: user.id,
    username: user.username ?? "",
    name: user.name ?? null,
    email: user.email ?? null,
    image: user.image ?? null,
  };
}
