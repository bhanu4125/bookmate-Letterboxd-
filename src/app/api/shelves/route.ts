import { created, handleApi, ok, parseOrThrow } from "@/lib/api";
import { requireApiUser } from "@/lib/auth/guards";
import {
  assertWithinLimit,
  booksApiRateLimiter,
  clientKey,
  logsRateLimiter,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import {
  createCustomShelf,
  createShelfSchema,
  listUserCustomShelves,
} from "@/lib/services/customShelfService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const limit = await assertWithinLimit(
    booksApiRateLimiter,
    rateLimitKey("shelves:read", `${user.id}:${clientKey(request)}`)
  );
  const shelves = await listUserCustomShelves(user.id);
  return ok({ shelves }, { headers: rateLimitHeaders(limit) });
});

export const POST = handleApi(async (request: Request) => {
  const user = await requireApiUser();
  const limit = await assertWithinLimit(
    logsRateLimiter,
    rateLimitKey("shelves:create", `${user.id}:${clientKey(request)}`)
  );
  const body = await request.json();
  const parsed = parseOrThrow(createShelfSchema, body);
  const shelf = await createCustomShelf(user.id, parsed);
  return created({ shelf }, { headers: rateLimitHeaders(limit) });
});
