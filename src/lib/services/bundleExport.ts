import { listLogsForUser } from "@/lib/services/readingLogService";
import { mongoReviewStore } from "@/lib/services/reviewService";

export type BundleFormat = "json" | "markdown";

export interface BundleProfile {
  id: string;
  username: string;
  displayName?: string;
  bio?: string;
  passwordHash?: string;
  resetToken?: string;
  apiKey?: string;
  [key: string]: unknown;
}

export interface BundleLogEntry {
  id: string;
  bookTitle: string;
  bookAuthors?: string[];
  rating?: number | null;
  status?: string;
  finishedAt?: string | null;
  notes?: string;
}

export interface BundleReviewEntry {
  id: string;
  bookTitle?: string;
  workId?: string;
  rating?: number | null;
  body: string;
  createdAt?: string;
}

export interface ExportBundleInput {
  profile: BundleProfile;
  logs: BundleLogEntry[];
  reviews: BundleReviewEntry[];
  exportedAt?: string;
}

export interface SanitizedExportBundle {
  schemaVersion: "1.0";
  exportedAt: string;
  profile: {
    id: string;
    username: string;
    displayName: string;
    bio: string;
  };
  stats: {
    logCount: number;
    reviewCount: number;
  };
  logs: BundleLogEntry[];
  reviews: BundleReviewEntry[];
}

const SECRET_KEYS = new Set([
  "passwordHash",
  "password",
  "resetToken",
  "verificationToken",
  "apiKey",
  "secret",
]);

export function stripSecretFields<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (!SECRET_KEYS.has(key)) {
      clean[key] = value;
    }
  }
  return clean as Partial<T>;
}

export function buildExportBundle(input: ExportBundleInput): SanitizedExportBundle {
  const safeProfile = stripSecretFields(input.profile);
  return {
    schemaVersion: "1.0",
    exportedAt: input.exportedAt ?? new Date().toISOString(),
    profile: {
      id: String(safeProfile.id ?? input.profile.id),
      username: String(safeProfile.username ?? input.profile.username),
      displayName: String(safeProfile.displayName ?? safeProfile.username ?? ""),
      bio: String(safeProfile.bio ?? ""),
    },
    stats: {
      logCount: input.logs.length,
      reviewCount: input.reviews.length,
    },
    logs: input.logs.map((log) => ({ ...log })),
    reviews: input.reviews.map((review) => ({ ...review })),
  };
}

export function formatExportBundleAsMarkdown(bundle: SanitizedExportBundle): string {
  const lines: string[] = [
    `# Bookmate Archive — @${bundle.profile.username}`,
    "",
    `- Exported: ${bundle.exportedAt}`,
    `- Logs: ${bundle.stats.logCount}`,
    `- Reviews: ${bundle.stats.reviewCount}`,
    "",
    "## Reading Logs",
    "",
  ];

  if (bundle.logs.length === 0) {
    lines.push("_No reading logs recorded._");
  } else {
    for (const log of bundle.logs) {
      const ratingText =
        typeof log.rating === "number" ? ` (${log.rating.toFixed(1)}★)` : "";
      lines.push(`- **${log.bookTitle}**${ratingText} — ${log.status ?? "logged"}`);
    }
  }

  lines.push("", "## Reviews", "");
  if (bundle.reviews.length === 0) {
    lines.push("_No reviews written._");
  } else {
    for (const review of bundle.reviews) {
      const title = review.bookTitle ?? review.workId ?? "Untitled";
      lines.push(`### ${title}`);
      lines.push("", review.body, "");
    }
  }

  return lines.join("\n");
}

export interface BundleDataSource {
  getLogs(userId: string): Promise<BundleLogEntry[]>;
  getReviews(userId: string): Promise<BundleReviewEntry[]>;
}

const defaultBundleDataSource: BundleDataSource = {
  async getLogs(userId) {
    const logs = await listLogsForUser(userId, { limit: 2000 });
    return logs.map((log) => ({
      id: log.id,
      bookTitle: log.title,
      bookAuthors: log.authors,
      rating: log.rating,
      status: log.source,
      finishedAt: log.readDate,
      notes: "",
    }));
  },
  async getReviews(userId) {
    const reviews = await mongoReviewStore.listByUser(userId, 2000);
    return reviews.map((review) => ({
      id: review.id,
      workId: review.workId,
      rating: review.rating,
      body: review.body,
      createdAt: review.createdAt,
    }));
  },
};

export async function exportUserArchiveBundle(
  profile: BundleProfile,
  source: BundleDataSource = defaultBundleDataSource
): Promise<SanitizedExportBundle> {
  const [logs, reviews] = await Promise.all([
    source.getLogs(profile.id),
    source.getReviews(profile.id),
  ]);
  return buildExportBundle({ profile, logs, reviews });
}
