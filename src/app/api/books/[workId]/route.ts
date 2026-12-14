import { ApiError, handleApi, ok } from "@/lib/api";
import { toApiError } from "@/lib/api/upstream";
import { bookAggregator } from "@/lib/books/aggregator";
import { BOOK_TTL_MS, bookCache, bookDetailKey, withCache } from "@/lib/cache/bookCache";
import {
  assertWithinLimit,
  booksApiRateLimiter,
  clientKey,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import { workIdSchema } from "@/lib/validators";

/**
 * `GET /api/books/{workId}`
 *
 * The merged Open Library + Google Books record for one work, served
 * through the shared cache (5-minute TTL) so detail pages and cards don't
 * re-hit upstream quotas on every render.
 *
 * Node runtime: Mongoose-free but the aggregator/cache pair is Node-only.
 */

export const runtime = "nodejs";

/** Always fresh from cache/upstream — never prerendered. */
export const dynamic = "force-dynamic";

interface BookRouteContext {
  params: { workId: string };
}

export const GET = handleApi(
  async (request: Request, { params }: BookRouteContext) => {
    const decision = await assertWithinLimit(
      booksApiRateLimiter,
      rateLimitKey("books:read", clientKey(request)),
    );

    const parsed = workIdSchema.safeParse(params.workId);
    if (!parsed.success) {
      throw new ApiError(
        "BAD_REQUEST",
        "Must be an Open Library work id like OL27482W",
      );
    }
    const workId = parsed.data;

    try {
      const book = await withCache(
        bookCache,
        bookDetailKey(workId),
        BOOK_TTL_MS,
        () => bookAggregator.getBook(workId),
      );

      return ok(book, {
        headers: {
          ...rateLimitHeaders(decision),
          "Cache-Control":
            "public, s-maxage=300, stale-while-revalidate=600",
        },
      });
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw toApiError(error, `getBook(${workId})`);
    }
  },
);
