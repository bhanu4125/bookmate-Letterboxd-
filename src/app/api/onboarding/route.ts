import { auth } from "@/lib/auth";
import { ApiError, handleApi, ok, parseOrThrow } from "@/lib/api";
import {
  mongoOnboardingStore,
  completeOnboarding,
  OnboardingError,
} from "@/lib/services/onboardingService";
import { onboardingSchema } from "@/lib/validators";

/**
 * `POST /api/onboarding`
 *
 * Applies the three wizard steps in one request: claim a handle, record
 * taste genres, and pin favourite books — then stamps
 * `onboardingCompletedAt`.
 *
 * Node runtime: Mongoose is not edge-compatible.
 */

export const runtime = "nodejs";

export const POST = handleApi(async (request: Request) => {
  const session = await auth();
  if (session?.user?.id === undefined) {
    throw new ApiError("UNAUTHORIZED", "Sign in to continue");
  }

  const payload: unknown = await request.json().catch(() => null);
  if (payload === null || typeof payload !== "object") {
    throw new ApiError("BAD_REQUEST", "A JSON body is required");
  }

  const input = parseOrThrow(onboardingSchema, payload);

  try {
    const result = await completeOnboarding(
      session.user.id,
      { ...input, name: input.name ?? "" },
      mongoOnboardingStore,
    );
    return ok(result);
  } catch (error) {
    if (error instanceof OnboardingError) {
      if (error.failure === "USERNAME_TAKEN") {
        throw new ApiError("CONFLICT", error.message, { field: "username" });
      }
      throw new ApiError("UNAUTHORIZED", error.message);
    }
    throw error;
  }
});
