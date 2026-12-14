import { ApiError, handleApi, ok, parseOrThrow } from "@/lib/api";
import { toApiError } from "@/lib/api/upstream";
import { bookAggregator } from "@/lib/books/aggregator";
import {
  BOOK_TTL_MS,
  bookCache,
  editionsKey,
  withCache,
} from "@/lib/cache/bookCache";
import {
  assertWithinLimit,
  booksApiRateLimiter,
  clientKey,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { editionsQuerySchema, workIdSchema } from "@/lib/validators";

/**
 * `GET /api/books/{workId}/editions?limit=20&offset=0`
 *
 * One paginated page of canonical Open Library editions for a work,
 * cached per (workId, limit, offset).
 *
 * Node runtime: the aggregator/cache pair is not edge-compatible.
 */

export const runtime = "nodejs";

/** Always fresh from cache/upstream — never prerendered. */
export const dynamic = "force-dynamic";

interface EditionsRouteContext {
  params: { workId: string };
}

export const GET = handleApi(
  async (request: Request, { params }: EditionsRouteContext) => {
    const decision = await assertWithinLimit(
      booksApiRateLimiter,
      rateLimitKey("books:editions", clientKey(request)),
    );

    const parsed = workIdSchema.safeParse(params.workId);
    if (!parsed.success) {
      throw new ApiError(
        "BAD_REQUEST",
        "Must be an Open Library work id like OL27482W",
      );
    }
    const workId = parsed.data;

    const query = parseOrThrow(
      editionsQuerySchema,
      Object.fromEntries(new URL(request.url).searchParams),
    );

    try {
      const page = await withCache(
        bookCache,
        editionsKey(workId, query.limit, query.offset),
        BOOK_TTL_MS,
        () => bookAggregator.getEditions(workId, query),
      );

      return ok(page, { headers: rateLimitHeaders(decision) });
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw toApiError(error, `getEditions(${workId})`);
    }
  },
);
