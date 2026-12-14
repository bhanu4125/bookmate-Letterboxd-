import { ApiError } from "@/lib/api/responses";
import { GoogleBooksError } from "@/lib/books/googlebooks/client";
import { OpenLibraryError } from "@/lib/books/openlibrary/client";

/**
 * Maps upstream adapter failures onto the standard API envelope.
 *
 * `not-found` and quota exhaustion keep their meaning (404/429); anything
 * else becomes a 500 with a calm message — upstream detail belongs in logs,
 * not in client responses.
 */
export function toApiError(error: unknown, operation: string): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  if (error instanceof OpenLibraryError || error instanceof GoogleBooksError) {
    if (error.failure === "not-found") {
      return new ApiError("NOT_FOUND", error.message);
    }
    if (error.failure === "rate-limited") {
      return new ApiError(
        "RATE_LIMITED",
        "Book data provider is busy — retry shortly",
      );
    }
  }

  console.error(`[books] ${operation} failed:`, error);
  return new ApiError("INTERNAL", "Book data is temporarily unavailable");
}
