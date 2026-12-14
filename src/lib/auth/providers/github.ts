import GitHub from "next-auth/providers/github";

import { slugifyHandle } from "@/lib/utils/slug";

/**
 * GitHub OAuth provider.
 *
 * Reuses the same handle-slug logic as Google so a member who signs up with
 * either provider gets a consistent provisional username.
 */
export const githubProvider = GitHub({
  clientId: process.env.GITHUB_CLIENT_ID,
  clientSecret: process.env.GITHUB_CLIENT_SECRET,
  allowDangerousEmailAccountLinking: true,
  profile(profile) {
    return {
      id: String(profile.id),
      username: slugifyHandle(profile.login),
      name: profile.name ?? profile.login ?? null,
      email: profile.email ?? null,
      image: profile.avatar_url ?? null,
    };
  },
});
