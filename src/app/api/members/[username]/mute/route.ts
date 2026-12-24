import { handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  clientKey,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import {
  muteBlockActionSchema,
  setMemberMuteOrBlock,
} from "@/lib/services/blockMuteService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = handleApi(
  async (request: Request, context: { params: { username: string } }) => {
    const user = await requireApiUser();
    const limit = await assertWithinLimit(
      logsRateLimiter,
      rateLimitKey("members:mute", `${user.id}:${clientKey(request)}`)
    );
    const body = await request.json().catch(() => ({}));
    const parsed = parseOrThrow(muteBlockActionSchema, body);
    const result = await setMemberMuteOrBlock(user.id, context.params.username, parsed);
    return ok(result, { headers: rateLimitHeaders(limit) });
  }
);

export const DELETE = handleApi(
  async (request: Request, context: { params: { username: string } }) => {
    const user = await requireApiUser();
    const limit = await assertWithinLimit(
      logsRateLimiter,
      rateLimitKey("members:unmute", `${user.id}:${clientKey(request)}`)
    );
    const result = await setMemberMuteOrBlock(user.id, context.params.username, {
      kind: "mute",
      active: false,
    });
    return ok(result, { headers: rateLimitHeaders(limit) });
  }
);
