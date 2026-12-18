import type { Metadata } from "next";

import { SettingsClient } from "@/components/settings/SettingsClient";
import { requireSession } from "@/lib/auth/guards";
import { toSessionUser } from "@/lib/auth/sessionUser";
import {
  getSettingsForUser,
  type SettingsSnapshot,
} from "@/lib/services/settingsService";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your Bookmate profile, bio, genres, and Four Favorites.",
};

export default async function SettingsPage() {
  const session = await requireSession("/settings");
  const user = toSessionUser(session);
  const loaded = user ? await getSettingsForUser(user.id) : null;

  const initialSettings: SettingsSnapshot = loaded ?? {
    id: user?.id ?? "",
    username: user?.username ?? "reader",
    name: user?.name ?? "",
    bio: "",
    image: user?.image ?? null,
    favoriteGenres: [],
    favoriteBooks: [],
    privacy: {
      isPrivate: false,
      showDiary: true,
      showStats: true,
      showReviews: true,
      showNetwork: true,
    },
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8">
      <header className="border-b border-hairline pb-4">
        <p className="micro-label text-ink-muted">Account</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
          Profile Settings
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Update your display name, bio, favourite genres, and pinned Four Favorites.
        </p>
      </header>

      <SettingsClient initialSettings={initialSettings} />
    </main>
  );
}
