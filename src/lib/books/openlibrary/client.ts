import { coverUrl, type CoverSize } from "@/lib/utils/coverUrl";

import {
  normalizeEdition,
  normalizeEditionPage,
  normalizeWork,
} from "./normalize";
import type {
  BookEdition,
  BookWork,
  EditionPage,
  EditionPageOptions,
  RawEdition,
  RawEditionPage,
  RawWork,
} from "./types";

/**
 * Typed HTTP client for the Open Library read API.
 *
 * `fetch` is injectable so tests never touch the network, every failure
 * maps onto a `OpenLibraryFailure` the caller can branch on, and successful
 * payloads are normalized before they leave this module.
 */

/** Why a call failed. */
export type OpenLibraryFailure =
  /** The work/edition does not exist. */
  | "not-found"
  /** Open Library answered, but not with a usable payload. */
  | "invalid-response"
  /** Non-2xx status that is not a 404. */
  | "http"
  /** Transport-level trouble: DNS, reset, timeout. */
  | "network";

/** Raised by every adapter call; `failure` drives the caller's response. */
export class OpenLibraryError extends Error {
  readonly failure: OpenLibraryFailure;
  /** HTTP status when one was received. */
  readonly status: number | null;

  constructor(
    failure: OpenLibraryFailure,
    message: string,
    status: number | null = null,
  ) {
    super(message);
    this.name = "OpenLibraryError";
    this.failure = failure;
    this.status = status;
  }
}

export interface OpenLibraryClientOptions {
  /** Defaults to `https://openlibrary.org`. */
  baseUrl?: string;
  /** Injected for tests; defaults to the global `fetch`. */
  fetchImpl?: typeof fetch;
  /** Per-request timeout in milliseconds. Defaults to 10 seconds. */
  timeoutMs?: number;
}

const DEFAULT_BASE_URL = "https://openlibrary.org";
const DEFAULT_TIMEOUT_MS = 10_000;

const WORK_ID_RE = /^OL\d+W$/;
const EDITION_ID_RE = /^OL\d+M$/;

export class OpenLibraryClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: OpenLibraryClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  /** `GET /works/{workId}.json`, normalized. */
  async getWork(workId: string): Promise<BookWork> {
    if (!WORK_ID_RE.test(workId)) {
      throw new OpenLibraryError(
        "invalid-response",
        `Not an Open Library work id: ${workId}`,
      );
    }

    const raw = await this.getJson<Record<string, unknown>>(
      `/works/${workId}.json`,
      workId,
    );

    try {
      return normalizeWork(raw as RawWork, workId);
    } catch (error) {
      throw new OpenLibraryError(
        "invalid-response",
        error instanceof Error ? error.message : "Unusable work payload",
      );
    }
  }

  /** `GET /works/{workId}/editions.json`, one normalized page. */
  async getEditions(
    workId: string,
    options: EditionPageOptions = {},
  ): Promise<EditionPage> {
    if (!WORK_ID_RE.test(workId)) {
      throw new OpenLibraryError(
        "invalid-response",
        `Not an Open Library work id: ${workId}`,
      );
    }

    const limit = clamp(options.limit ?? 20, 1, 500);
    const offset = Math.max(0, Math.trunc(options.offset ?? 0));
    const query = `?limit=${limit}&offset=${offset}`;

    const raw = await this.getJson<Record<string, unknown>>(
      `/works/${workId}/editions.json${query}`,
      workId,
    );

    try {
      return normalizeEditionPage(raw as RawEditionPage, workId, offset);
    } catch (error) {
      throw new OpenLibraryError(
        "invalid-response",
        error instanceof Error ? error.message : "Unusable editions payload",
      );
    }
  }

  /** `GET /books/{editionId}.json`, normalized. */
  async getEdition(editionId: string): Promise<BookEdition> {
    if (!EDITION_ID_RE.test(editionId)) {
      throw new OpenLibraryError(
        "invalid-response",
        `Not an Open Library edition id: ${editionId}`,
      );
    }

    const raw = await this.getJson<Record<string, unknown>>(
      `/books/${editionId}.json`,
      editionId,
    );

    try {
      return normalizeEdition(raw as RawEdition, editionId);
    } catch (error) {
      throw new OpenLibraryError(
        "invalid-response",
        error instanceof Error ? error.message : "Unusable edition payload",
      );
    }
  }

  /**
   * Cover URL for a cover id, or `null` when there is nothing to show.
   * The URL itself is built by the shared `coverUrl` helper so every
   * surface (adapter, cards, fallbacks) agrees on the shape.
   */
  cover(coverId: number | null | undefined, size: CoverSize = "M"): string | null {
    return coverUrl(coverId, size);
  }

  /** Fetches and parses JSON, mapping every failure onto `OpenLibraryError`. */
  private async getJson<T>(path: string, subject: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let response: Response;
    try {
      response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        signal: controller.signal,
        // Open Library asks clients to identify themselves.
        headers: {
          Accept: "application/json",
          "User-Agent": "Bookmate/1.0",
        },
      });
    } catch (error) {
      const timedOut =
        error instanceof Error &&
        (error.name === "AbortError" || error.name === "TimeoutError");
      throw new OpenLibraryError(
        "network",
        timedOut
          ? `Open Library timed out fetching ${subject}`
          : `Open Library is unreachable (${subject})`,
      );
    } finally {
      clearTimeout(timer);
    }

    if (response.status === 404) {
      throw new OpenLibraryError(
        "not-found",
        `Open Library has no record for ${subject}`,
        404,
      );
    }

    if (!response.ok) {
      throw new OpenLibraryError(
        "http",
        `Open Library responded ${response.status} for ${subject}`,
        response.status,
      );
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new OpenLibraryError(
        "invalid-response",
        `Open Library returned malformed JSON for ${subject}`,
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
export const openLibrary = new OpenLibraryClient();
