import { ApiError, handleApi, ok, parseOrThrow } from "@/lib/api";
import { toApiError } from "@/lib/api/upstream";
import {
  assertWithinLimit,
  clientKey,
  rateLimitHeaders,
  rateLimitKey,
  searchRateLimiter,
} from "@/lib/rate-limit";
import { bookSearchService } from "@/lib/services/bookSearchService";
import { bookSearchQuerySchema } from "@/lib/validators";

/**
 * `GET /api/books/search?q=dune&limit=20&offset=0&genre=fantasy&yearFrom=1960`
 *
 * Public catalog search (rate-limited per caller). Responses run the full
 * service pipeline: normalize → cache → rank → filter.
 *
 * Node runtime: the aggregator and cache are not edge-compatible.
 */

export const runtime = "nodejs";

/** Query-driven and possibly rate-limited — never prerendered. */
export const dynamic = "force-dynamic";

export const GET = handleApi(async (request: Request) => {
  const decision = await assertWithinLimit(
    searchRateLimiter,
    rateLimitKey("books:search", clientKey(request)),
  );

  const query = parseOrThrow(
    bookSearchQuerySchema,
    Object.fromEntries(new URL(request.url).searchParams),
  );

  try {
    const result = await bookSearchService.search(query.q, {
      limit: query.limit,
      offset: query.offset,
      ...(query.genre !== undefined ? { genre: query.genre } : {}),
      ...(query.yearFrom !== undefined ? { yearFrom: query.yearFrom } : {}),
      ...(query.yearTo !== undefined ? { yearTo: query.yearTo } : {}),
    });
    return ok(result, { headers: rateLimitHeaders(decision) });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw toApiError(error, "search");
  }
});
