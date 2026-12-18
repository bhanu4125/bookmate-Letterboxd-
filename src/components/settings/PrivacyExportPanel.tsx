"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ApiRequestError, patchJson } from "@/lib/api/client";
import type { UserPrivacySettings } from "@/lib/services/settingsService";

export interface PrivacyExportPanelProps {
  initialPrivacy: UserPrivacySettings;
}

const PRIVACY_LABELS: {
  key: keyof UserPrivacySettings;
  label: string;
  description: string;
}[] = [
  {
    key: "isPrivate",
    label: "Private profile",
    description: "Hide your watchlist and restrict visitor access to private surfaces.",
  },
  {
    key: "showDiary",
    label: "Show reading diary",
    description: "Allow visitors to browse your chronological reading diary.",
  },
  {
    key: "showReviews",
    label: "Show written reviews",
    description: "Display your written reviews on your profile and book pages.",
  },
  {
    key: "showStats",
    label: "Show reading analytics",
    description: "Let other members view your year-in-review and reading charts.",
  },
  {
    key: "showNetwork",
    label: "Show followers & following",
    description: "Display your follower and following lists on your network tab.",
  },
];

/**
 * Privacy switches and CSV diary export panel on `/settings`.
 */
export function PrivacyExportPanel({ initialPrivacy }: PrivacyExportPanelProps) {
  const [privacy, setPrivacy] = useState<UserPrivacySettings>(initialPrivacy);
  const [savingKey, setSavingKey] = useState<keyof UserPrivacySettings | null>(null);
  const { toast } = useToast();

  async function toggleSetting(key: keyof UserPrivacySettings) {
    if (savingKey !== null) return;
    const nextVal = !privacy[key];
    setSavingKey(key);
    setPrivacy((cur) => ({ ...cur, [key]: nextVal }));
    try {
      const updated = await patchJson<UserPrivacySettings>(
        "/api/settings/privacy",
        { [key]: nextVal },
      );
      setPrivacy(updated);
      toast({ message: "Privacy preference updated", tone: "success" });
    } catch (err) {
      setPrivacy((cur) => ({ ...cur, [key]: !nextVal }));
      const message =
        err instanceof ApiRequestError
          ? err.message
          : "Could not update privacy setting.";
      toast({ message, tone: "error" });
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <div className="mt-8 space-y-6">
      <section className="space-y-4 rounded border border-hairline bg-surface p-6">
        <h2 className="font-display text-lg font-semibold text-ink">
          Privacy Controls
        </h2>
        <ul className="divide-y divide-hairline">
          {PRIVACY_LABELS.map((item) => {
            const active = privacy[item.key];
            return (
              <li
                key={item.key}
                className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="text-sm font-medium text-ink">{item.label}</p>
                  <p className="text-xs text-ink-muted">{item.description}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={active}
                  aria-label={item.label}
                  disabled={savingKey === item.key}
                  onClick={() => void toggleSetting(item.key)}
                  className={`micro-label shrink-0 rounded border px-3 py-1 transition-colors ${
                    active
                      ? "border-accent-green bg-accent-green/15 text-accent-green"
                      : "border-hairline bg-canvas text-ink-muted hover:text-ink"
                  }`}
                >
                  {active ? "On" : "Off"}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-4 rounded border border-hairline bg-surface p-6">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">
            Export Reading Diary
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Download all logged books, half-star ratings, dates, tags, and reviews as RFC-4180 CSV.
          </p>
        </div>
        <a href="/api/export/csv" download>
          <Button type="button" variant="secondary">
            Download CSV
          </Button>
        </a>
      </section>
    </div>
  );
}
