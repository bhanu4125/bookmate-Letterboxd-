import Credentials from "next-auth/providers/credentials";

import { loginSchema } from "@/lib/validators";
import { authenticateCredentials } from "@/lib/services/authService";

/**
 * NextAuth Credentials provider.
 *
 * Validates the submitted shape against the shared login schema,
 * authenticates against the store, and maps the record onto NextAuth's
 * `User` (whose `username` is required by the session augmentation in
 * `src/types/next-auth.d.ts`).
 */
export const credentialsProvider = Credentials({
  id: "credentials",
  name: "Email and Password",
  credentials: {
    email: { label: "Email", type: "email" },
    password: { label: "Password", type: "password" },
  },
  async authorize(credentials) {
    const parsed = loginSchema.safeParse(credentials);
    if (!parsed.success) {
      return null;
    }

    const user = await authenticateCredentials(
      parsed.data.email,
      parsed.data.password,
    );
    if (user === null) {
      return null;
    }

    return {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      image: user.image,
    };
  },
});
