import { ApiError, formatZodError, handleApi, ok } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  checkUsernameAvailability,
  mongoOnboardingStore,
} from "@/lib/services/onboardingService";
import { usernameQuerySchema } from "@/lib/validators";

/**
 * `GET /api/onboarding/username-available?username=bhanu4125`
 *
 * Live handle feedback for the first wizard step. Auth is required so the
 * caller's own id can be excluded from the uniqueness check.
 *
 * Node runtime: Mongoose is not edge-compatible.
 */

export const runtime = "nodejs";

/** Session-bound — never prerendered. */
export const dynamic = "force-dynamic";

export const GET = handleApi(async (request: Request) => {
  const user = await requireApiUser();

  const username = new URL(request.url).searchParams.get("username");
  const parsed = usernameQuerySchema.safeParse({ username });
  if (!parsed.success) {
    throw new ApiError(
      "BAD_REQUEST",
      "Enter a valid username",
      formatZodError(parsed.error),
    );
  }

  const availability = await checkUsernameAvailability(
    parsed.data.username,
    mongoOnboardingStore,
    user.id,
  );

  return ok(availability);
});
