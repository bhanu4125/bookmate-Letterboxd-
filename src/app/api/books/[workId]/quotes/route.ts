import { ApiError, created, handleApi, ok, parseOrThrow } from "@/lib/api";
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
  createBookQuote,
  createQuoteSchema,
  listQuotesForWork,
} from "@/lib/services/quoteService";
import { workIdSchema } from "@/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "Request body must be valid JSON");
  }
}

export const GET = handleApi(
  async (request: Request, context: { params: { workId: string } }) => {
    const decision = await assertWithinLimit(
      booksApiRateLimiter,
      rateLimitKey("quotes:read", clientKey(request)),
    );
    const workId = parseOrThrow(workIdSchema, context.params.workId);
    const quotes = await listQuotesForWork(workId);
    return ok({ workId, quotes }, { headers: rateLimitHeaders(decision) });
  },
);

export const POST = handleApi(
  async (request: Request, context: { params: { workId: string } }) => {
    const user = await requireApiUser();
    const decision = await assertWithinLimit(
      logsRateLimiter,
      rateLimitKey("quotes:write", user.id),
    );
    const workId = parseOrThrow(workIdSchema, context.params.workId);
    const input = parseOrThrow(createQuoteSchema, await parseJsonBody(request));
    const quote = await createBookQuote(user, workId, input);
    return created(quote, { headers: rateLimitHeaders(decision) });
  },
);
