import { ApiError, handleApi, ok } from "@/lib/api";
import {
  assertWithinLimit,
  booksApiRateLimiter,
  clientKey,
  rateLimitHeaders,
  rateLimitKey,
} from "@/lib/rate-limit";
import {
  getTagBrowseData,
  isValidTagSlug,
  normalizeTagSlug,
} from "@/lib/services/tagService";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handleApi(
  async (request: Request, context: { params: { tag: string } }) => {
    const decision = await assertWithinLimit(
      booksApiRateLimiter,
      rateLimitKey("tags:read", clientKey(request)),
    );
    const tag = normalizeTagSlug(context.params.tag);
    if (!isValidTagSlug(tag)) {
      throw new ApiError("BAD_REQUEST", "Invalid tag format");
    }
    const data = await getTagBrowseData(tag);
    return ok(
      {
        tag: data.tag,
        booksCount: data.books.length,
        logsCount: data.logs.length,
        reviewsCount: data.reviews.length,
        books: data.books,
      },
      {
        headers: {
          "Cache-Control": "public, max-age=120",
          ...rateLimitHeaders(decision),
        },
      },
    );
  },
);
