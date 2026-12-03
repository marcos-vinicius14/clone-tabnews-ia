import { unstable_cache } from "next/cache";

export const OFFICIAL_TABNEWS_CONTENTS_ENDPOINT =
  "https://www.tabnews.com.br/api/v1/contents?strategy=new&per_page=1";
export const PUBLISHED_CONTENTS_REVALIDATE_SECONDS = 900;
export const OFFICIAL_TABNEWS_TIMEOUT_MS = 4000;
export const PUBLISHED_CONTENTS_CACHE_KEY = [
  "official-tabnews-published-contents-count",
];

export type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

export interface CacheOptions {
  revalidate?: number | false;
  tags?: string[];
}

export type CacheWrapper = <TArgs extends unknown[], TResult>(
  cb: (...args: TArgs) => Promise<TResult>,
  keyParts?: string[],
  options?: CacheOptions,
) => (...args: TArgs) => Promise<TResult>;

export interface PublishedContentsCountReaderOptions {
  fetchImpl?: FetchLike;
  cacheWrapper?: CacheWrapper;
  endpointUrl?: string;
  timeoutMs?: number;
}

function parseTotalRowsHeader(rawValue: string | null): number | null {
  if (typeof rawValue !== "string") {
    return null;
  }

  const trimmed = rawValue.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }

  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    return null;
  }

  return parsed;
}

export function createPublishedContentsCountReader({
  fetchImpl = fetch,
  cacheWrapper = unstable_cache,
  endpointUrl = OFFICIAL_TABNEWS_CONTENTS_ENDPOINT,
  timeoutMs = OFFICIAL_TABNEWS_TIMEOUT_MS,
}: PublishedContentsCountReaderOptions = {}): () => Promise<number | null> {
  let inFlightRequest: Promise<number> | null = null;

  async function fetchPublishedContentsCountFromUpstream(): Promise<number> {
    const response = await fetchImpl(endpointUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });

    try {
      if (response.status !== 200) {
        throw new Error(
          `Official TabNews responded with HTTP ${response.status}`,
        );
      }

      const parsedCount = parseTotalRowsHeader(
        response.headers.get("x-pagination-total-rows"),
      );

      if (parsedCount === null) {
        throw new Error(
          "Invalid or missing x-pagination-total-rows header from Official TabNews",
        );
      }

      return parsedCount;
    } finally {
      await response.body?.cancel().catch(() => {});
    }
  }

  const loadPublishedContentsCount = cacheWrapper(
    async function loadSingleFlightPublishedContentsCount(): Promise<number> {
      if (inFlightRequest !== null) {
        return inFlightRequest;
      }

      inFlightRequest = fetchPublishedContentsCountFromUpstream();

      try {
        return await inFlightRequest;
      } finally {
        inFlightRequest = null;
      }
    },
    PUBLISHED_CONTENTS_CACHE_KEY,
    { revalidate: PUBLISHED_CONTENTS_REVALIDATE_SECONDS },
  );

  return async function getPublishedContentsCount(): Promise<number | null> {
    try {
      return await loadPublishedContentsCount();
    } catch {
      return null;
    }
  };
}

export const getPublishedContentsCount = createPublishedContentsCountReader();
