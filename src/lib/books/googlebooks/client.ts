import { normalizeVolume, normalizeVolumeList } from "./normalize";
import type {
  GoogleBook,
  GoogleBookPage,
  RawVolume,
  RawVolumeList,
  VolumeSearchOptions,
} from "./types";

/**
 * Typed HTTP client for the Google Books volumes API.
 *
 * Mirrors the Open Library client contract: `fetch` is injectable, every
 * failure maps onto a `GoogleBooksFailure`, and payloads are normalized
 * before they leave the module. An API key (`GOOGLE_BOOKS_API_KEY`) lifts
 * the strict keyless quota; keyless calls still work at low volume.
 */

/** Why a call failed. */
export type GoogleBooksFailure =
  /** No volume matches (404 or an empty ISBN lookup). */
  | "not-found"
  /** Google answered, but not with a usable payload. */
  | "invalid-response"
  /** Non-2xx status that is not a 404/429. */
  | "http"
  /** Quota exhausted (HTTP 429). */
  | "rate-limited"
  /** Transport-level trouble: DNS, reset, timeout. */
  | "network";

/** Raised by every adapter call; `failure` drives the caller's response. */
export class GoogleBooksError extends Error {
  readonly failure: GoogleBooksFailure;
  /** HTTP status when one was received. */
  readonly status: number | null;

  constructor(
    failure: GoogleBooksFailure,
    message: string,
    status: number | null = null,
  ) {
    super(message);
    this.name = "GoogleBooksError";
    this.failure = failure;
    this.status = status;
  }
}

export interface GoogleBooksClientOptions {
  /** Defaults to `https://www.googleapis.com/books/v1`. */
  baseUrl?: string;
  /** Injected for tests; defaults to the global `fetch`. */
  fetchImpl?: typeof fetch;
  /** API key; falls back to `GOOGLE_BOOKS_API_KEY` in the environment. */
  apiKey?: string;
  /** Per-request timeout in milliseconds. Defaults to 10 seconds. */
  timeoutMs?: number;
}

const DEFAULT_BASE_URL = "https://www.googleapis.com/books/v1";
const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_RESULTS_CAP = 40;

export class GoogleBooksClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly apiKey: string | undefined;
  private readonly timeoutMs: number;

  constructor(options: GoogleBooksClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.apiKey = options.apiKey ?? process.env.GOOGLE_BOOKS_API_KEY;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  /** `GET /volumes/{id}` — a single volume by Google id. */
  async getVolume(googleId: string): Promise<GoogleBook> {
    const id = googleId.trim();
    if (id === "") {
      throw new GoogleBooksError("invalid-response", "A Google volume id is required");
    }

    const raw = await this.getJson<RawVolume>(
      `/volumes/${encodeURIComponent(id)}`,
      id,
    );

    try {
      return normalizeVolume(raw);
    } catch (error) {
      throw new GoogleBooksError(
        "invalid-response",
        error instanceof Error ? error.message : "Unusable volume payload",
      );
    }
  }

  /** `GET /volumes?q=isbn:{isbn}` — best volume for an ISBN, if any. */
  async getByIsbn(isbn: string): Promise<GoogleBook | null> {
    const cleaned = isbn.replace(/[^0-9Xx]/g, "");
    if (cleaned === "") {
      return null;
    }

    const page = await this.searchVolumes(`isbn:${cleaned}`, {
      maxResults: 1,
    });
    return page.books[0] ?? null;
  }

  /** `GET /volumes?q=…` — free-text search, one normalized page. */
  async searchVolumes(
    query: string,
    options: VolumeSearchOptions = {},
  ): Promise<GoogleBookPage> {
    const q = query.trim();
    if (q === "") {
      throw new GoogleBooksError("invalid-response", "A search query is required");
    }

    const maxResults = clamp(options.maxResults ?? 10, 1, MAX_RESULTS_CAP);
    const startIndex = Math.max(0, Math.trunc(options.startIndex ?? 0));
    const params = new URLSearchParams({
      q,
      maxResults: String(maxResults),
      startIndex: String(startIndex),
    });

    const raw = await this.getJson<RawVolumeList>(
      `/volumes?${params.toString()}`,
      q,
    );

    const books = normalizeVolumeList(raw);
    const totalItems =
      typeof raw.totalItems === "number" &&
      Number.isFinite(raw.totalItems) &&
      raw.totalItems >= 0
        ? Math.trunc(raw.totalItems)
        : books.length;

    return { totalItems, books };
  }

  /** Fetches and parses JSON, mapping every failure onto `GoogleBooksError`. */
  private async getJson<T>(path: string, subject: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    const separator = path.includes("?") ? "&" : "?";
    const keyedPath =
      this.apiKey !== undefined && this.apiKey !== ""
        ? `${path}${separator}key=${encodeURIComponent(this.apiKey)}`
        : path;

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${keyedPath}`, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
    } catch (error) {
      const timedOut =
        error instanceof Error &&
        (error.name === "AbortError" || error.name === "TimeoutError");
      throw new GoogleBooksError(
        "network",
        timedOut
          ? `Google Books timed out fetching ${subject}`
          : `Google Books is unreachable (${subject})`,
      );
    } finally {
      clearTimeout(timer);
    }

    if (response.status === 404) {
      throw new GoogleBooksError(
        "not-found",
        `Google Books has no volume for ${subject}`,
        404,
      );
    }

    if (response.status === 429) {
      throw new GoogleBooksError(
        "rate-limited",
        `Google Books quota exhausted (${subject})`,
        429,
      );
    }

    if (!response.ok) {
      throw new GoogleBooksError(
        "http",
        `Google Books responded ${response.status} for ${subject}`,
        response.status,
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new GoogleBooksError(
        "invalid-response",
        `Google Books returned malformed JSON for ${subject}`,
        response.status,
      );
    }
  }
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

/** Shared adapter instance wired to the real network. */
export const googleBooks = new GoogleBooksClient();
