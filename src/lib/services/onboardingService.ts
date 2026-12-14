import { Types } from "mongoose";

import { normalizeUsername } from "@/lib/services/authService";
import { RESERVED_USERNAMES } from "@/lib/validators/auth";
import { User } from "@/lib/db/models/user";
import type { FavoriteBook } from "@/lib/db/models/user";

/**
 * Onboarding service: username availability and profile completion.
 *
 * Persistence goes through an `OnboardingStore` so the decision logic is
 * unit-testable without MongoDB; the Mongoose-backed store is the default.
 */

/** Why a username cannot be claimed. */
export type UsernameBlocker = "reserved" | "invalid" | "taken";

export interface UsernameAvailability {
  available: boolean;
  /** `null` when available; otherwise why it is blocked. */
  blocker: UsernameBlocker | null;
}

/** Profile the wizard submits in one shot. */
export interface OnboardingProfile {
  username: string;
  name: string;
  favoriteGenres: string[];
  favoriteBooks: FavoriteBook[];
}

/** Outcome of a completed onboarding run. */
export interface OnboardingResult {
  username: string;
  onboardingCompletedAt: Date;
}

/** Reasons the service refuses to complete onboarding. */
export type OnboardingFailure = "ACCOUNT_NOT_FOUND" | "USERNAME_TAKEN";

/** Raised when onboarding cannot be completed; the route maps it to a status. */
export class OnboardingError extends Error {
  readonly failure: OnboardingFailure;

  constructor(failure: OnboardingFailure, message: string) {
    super(message);
    this.name = "OnboardingError";
    this.failure = failure;
  }
}

export interface OnboardingStore {
  isUsernameTaken(
    username: string,
    excludeUserId?: string,
  ): Promise<boolean>;
  applyProfile(
    userId: string,
    profile: OnboardingProfile,
  ): Promise<OnboardingResult>;
}

/** Lowercases and trims an identity the way storage does. */
function normalizeIdentity(value: string): string {
  return normalizeUsername(value);
}

/**
 * Reports whether a handle can be claimed.
 *
 * Format is validated before this runs (the route parses `usernameQuerySchema`
 * first), so `invalid` only appears when the caller bypassed validation.
 */
export async function checkUsernameAvailability(
  username: string,
  store: OnboardingStore,
  excludeUserId?: string,
): Promise<UsernameAvailability> {
  const normalized = normalizeIdentity(username);

  if (RESERVED_USERNAMES.has(normalized)) {
    return { available: false, blocker: "reserved" };
  }

  if (await store.isUsernameTaken(normalized, excludeUserId)) {
    return { available: false, blocker: "taken" };
  }

  return { available: true, blocker: null };
}

/**
 * Applies the wizard payload and stamps `onboardingCompletedAt`.
 *
 * The username is re-checked against the store (and the unique index is the
 * race-safe backstop) so two members can't claim the same handle while the
 * wizard is open.
 */
export async function completeOnboarding(
  userId: string,
  profile: OnboardingProfile,
  store: OnboardingStore,
): Promise<OnboardingResult> {
  const username = normalizeIdentity(profile.username);

  if (await store.isUsernameTaken(username, userId)) {
    throw new OnboardingError("USERNAME_TAKEN", "That username is taken");
  }

  try {
    return await store.applyProfile(userId, {
      ...profile,
      username,
      name: profile.name.trim(),
    });
  } catch (error) {
    if (isDuplicateKey(error)) {
      throw new OnboardingError("USERNAME_TAKEN", "That username is taken");
    }
    throw error;
  }
}

function isDuplicateKey(error: unknown): boolean {
  return (error as { code?: number } | null)?.code === 11000;
}

/** MongoDB-backed store used in production. */
export const mongoOnboardingStore: OnboardingStore = {
  async isUsernameTaken(username, excludeUserId) {
    const filter: Record<string, unknown> = { username: normalizeIdentity(username) };
    if (excludeUserId !== undefined) {
      filter._id = { $ne: toObjectId(excludeUserId) };
    }
    return (await User.countDocuments(filter)) > 0;
  },

  async applyProfile(userId, profile) {
    const updated = await User.findByIdAndUpdate(
      toObjectId(userId),
      {
        $set: {
          username: profile.username,
          name: profile.name,
          favoriteGenres: profile.favoriteGenres,
          favoriteBooks: profile.favoriteBooks,
          onboardingCompletedAt: new Date(),
        },
      },
      { new: true, runValidators: true },
    );

    if (updated === null) {
      throw new OnboardingError("ACCOUNT_NOT_FOUND", "Sign in again to continue");
    }

    return {
      username: updated.username,
      onboardingCompletedAt:
        updated.onboardingCompletedAt ?? new Date(0),
    };
  },
};

/** Throws a caller-mapped error instead of Mongoose's CastError. */
function toObjectId(id: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(id)) {
    throw new OnboardingError("ACCOUNT_NOT_FOUND", "Sign in again to continue");
  }
  return new Types.ObjectId(id);
}

/**
 * True when the member already finished the wizard.
 *
 * A malformed id reads as "not onboarded" rather than throwing, so a stale
 * session degrades into showing the wizard instead of an error page.
 */
export async function hasCompletedOnboarding(
  userId: string,
): Promise<boolean> {
  if (!Types.ObjectId.isValid(userId)) {
    return false;
  }
  const match = await User.exists({
    _id: new Types.ObjectId(userId),
    onboardingCompletedAt: { $ne: null },
  });
  return match !== null;
}
