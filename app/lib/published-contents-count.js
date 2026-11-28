import { unstable_cache } from "next/cache";

export const OFFICIAL_TABNEWS_CONTENTS_ENDPOINT =
  "https://www.tabnews.com.br/api/v1/contents?strategy=new&per_page=1";
export const PUBLISHED_CONTENTS_REVALIDATE_SECONDS = 900;
export const OFFICIAL_TABNEWS_TIMEOUT_MS = 4000;
export const PUBLISHED_CONTENTS_CACHE_KEY = [
  "official-tabnews-published-contents-count",
];

function parseTotalRowsHeader(rawValue) {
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
} = {}) {
  let inFlightRequest = null;

  async function fetchPublishedContentsCountFromUpstream() {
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
    async function loadSingleFlightPublishedContentsCount() {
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

  return async function getPublishedContentsCount() {
    try {
      return await loadPublishedContentsCount();
    } catch {
      return null;
    }
  };
}

export const getPublishedContentsCount = createPublishedContentsCountReader();
