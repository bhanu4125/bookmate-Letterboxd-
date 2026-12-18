"use client";

import { useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ApiRequestError, patchJson } from "@/lib/api/client";
import { GENRES, MAX_GENRES } from "@/lib/catalog/genres";
import type {
  FavoriteBookEntry,
  SettingsSnapshot,
} from "@/lib/services/settingsService";
import { AvatarUploader } from "./AvatarUploader";
import { FavoriteFourPicker } from "./FavoriteFourPicker";
import { PrivacyExportPanel } from "./PrivacyExportPanel";

export interface SettingsClientProps {
  initialSettings: SettingsSnapshot;
}

/**
 * Interactive profile & Favorite 4 settings client (`/settings`).
 */
export function SettingsClient({ initialSettings }: SettingsClientProps) {
  const [name, setName] = useState(initialSettings.name);
  const [bio, setBio] = useState(initialSettings.bio);
  const [favoriteGenres, setFavoriteGenres] = useState<string[]>(
    initialSettings.favoriteGenres,
  );
  const [favoriteBooks, setFavoriteBooks] = useState<FavoriteBookEntry[]>(
    initialSettings.favoriteBooks,
  );
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  function toggleGenre(slug: string) {
    setFavoriteGenres((current) => {
      if (current.includes(slug)) {
        return current.filter((g) => g !== slug);
      }
      if (current.length >= MAX_GENRES) {
        toast({
          message: `You can choose up to ${MAX_GENRES} favourite genres`,
          tone: "error",
        });
        return current;
      }
      return [...current, slug];
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const updated = await patchJson<SettingsSnapshot>(
        "/api/settings/profile",
        {
          name,
          bio,
          favoriteGenres,
          favoriteBooks,
        },
      );
      setName(updated.name);
      setBio(updated.bio);
      setFavoriteGenres(updated.favoriteGenres);
      setFavoriteBooks(updated.favoriteBooks);
      toast({ message: "Profile settings saved", tone: "success" });
    } catch (err) {
      const message =
        err instanceof ApiRequestError
          ? err.message
          : "Could not save profile settings.";
      toast({ message, tone: "error" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="mt-6">
        <AvatarUploader
          username={initialSettings.username}
          initialImage={initialSettings.image}
        />
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-8">
        <section className="space-y-4 rounded border border-hairline bg-surface p-6">
          <h2 className="font-display text-lg font-semibold text-ink">
            Identity &amp; Bio
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="settings-username" className="micro-label block text-ink-muted">
                Username
              </label>
              <input
                id="settings-username"
                type="text"
                value={`@${initialSettings.username}`}
                disabled
                className="mt-1 w-full rounded border border-hairline bg-canvas px-3 py-2 text-sm text-ink-faint"
              />
            </div>
            <div>
              <label htmlFor="settings-name" className="micro-label block text-ink-muted">
                Display name
              </label>
              <input
                id="settings-name"
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="mt-1 w-full rounded border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-accent-blue focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="settings-bio" className="micro-label block text-ink-muted">
                Bio
              </label>
              <span className="micro-label tabular-nums text-ink-faint">
                {bio.length} / 500
              </span>
            </div>
            <textarea
              id="settings-bio"
              rows={4}
              maxLength={500}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell fellow readers what you love..."
              className="mt-1 w-full rounded border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-accent-blue focus:outline-none"
            />
          </div>
        </section>

        <section className="rounded border border-hairline bg-surface p-6">
          <FavoriteFourPicker value={favoriteBooks} onChange={setFavoriteBooks} />
        </section>

        <section className="space-y-3 rounded border border-hairline bg-surface p-6">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-lg font-semibold text-ink">
              Favourite Genres
            </h2>
            <span className="micro-label tabular-nums text-ink-muted">
              {favoriteGenres.length} / {MAX_GENRES}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {GENRES.map((genre) => {
              const active = favoriteGenres.includes(genre.slug);
              return (
                <button
                  key={genre.slug}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleGenre(genre.slug)}
                  className={`rounded border px-2.5 py-1 text-xs transition-colors ${
                    active
                      ? "border-accent-green bg-accent-green/10 text-accent-green"
                      : "border-hairline text-ink-muted hover:text-ink"
                  }`}
                >
                  {genre.label}
                </button>
              );
            })}
          </div>
        </section>

        <div className="flex items-center justify-between border-t border-hairline pt-4">
          <Link
            href={`/${initialSettings.username}`}
            className="micro-label text-ink-muted hover:text-accent-blue"
          >
            View public profile →
          </Link>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>

      <PrivacyExportPanel initialPrivacy={initialSettings.privacy} />
    </>
  );
}
