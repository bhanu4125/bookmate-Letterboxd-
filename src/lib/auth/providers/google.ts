import Google from "next-auth/providers/google";

import { slugifyHandle } from "@/lib/utils/slug";

/**
 * Google OAuth provider.
 *
 * `profile` normalises Google's payload into NextAuth's `User` shape so the
 * JWT enrichment in `src/lib/auth/session.ts` always receives a `username`.
 * The final username is claimed/validated during onboarding (PR #018); here
 * we derive a stable, slug-safe provisional handle from the account.
 */
export const googleProvider = Google({
  clientId: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  allowDangerousEmailAccountLinking: true,
  profile(profile) {
    const baseHandle =
      typeof profile.email === "string"
        ? profile.email.split("@")[0]
        : profile.name;

    return {
      id: String(profile.sub),
      username: slugifyHandle(baseHandle),
      name: profile.name ?? null,
      email: profile.email ?? null,
      image: profile.picture ?? null,
    };
  },
});
