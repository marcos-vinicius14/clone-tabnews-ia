import { describe, expect, test } from "bun:test";
import {
  type CacheOptions,
  type CacheWrapper,
  createPublishedContentsCountReader,
  PUBLISHED_CONTENTS_CACHE_KEY,
  PUBLISHED_CONTENTS_REVALIDATE_SECONDS,
} from "./published-contents-count";

interface CacheRegistration {
  keyParts?: string[];
  options?: CacheOptions;
}

interface StreamTracker {
  bodyConsumed: boolean;
  bodyCancelled: boolean;
}

interface ObservedRequest {
  url: string;
  options?: RequestInit;
}

function createInMemoryCacheWrapper({
  nowMs = () => 0,
}: { nowMs?: () => number } = {}) {
  const registrations: CacheRegistration[] = [];

  const cacheWrapper: CacheWrapper = (loader, keyParts, options) => {
    registrations.push({ keyParts, options });
    let entry: {
      value: Awaited<ReturnType<typeof loader>>;
      cachedAtMs: number;
    } | null = null;
    const revalidateMs =
      typeof options?.revalidate === "number" ? options.revalidate * 1000 : 0;

    return async function cachedLoader(...args) {
      const currentTimeMs = nowMs();
      if (entry !== null && currentTimeMs - entry.cachedAtMs < revalidateMs) {
        return entry.value;
      }

      try {
        const freshValue = await loader(...args);
        entry = { value: freshValue, cachedAtMs: currentTimeMs };
        return freshValue;
      } catch (error) {
        if (entry !== null) {
          return entry.value;
        }
        throw error;
      }
    };
  };

  return { cacheWrapper, registrations };
}

function createTrackedResponse({
  status = 200,
  totalRowsHeader,
}: {
  status?: number;
  totalRowsHeader?: string;
} = {}): { response: Response; tracker: StreamTracker } {
  const tracker: StreamTracker = {
    bodyConsumed: false,
    bodyCancelled: false,
  };

  const headers = new Headers();
  if (totalRowsHeader !== undefined) {
    headers.set("x-pagination-total-rows", totalRowsHeader);
  }

  const stream =
    status === 204
      ? null
      : new ReadableStream<Uint8Array>(
          {
            pull(controller) {
              tracker.bodyConsumed = true;
              controller.enqueue(new TextEncoder().encode('[{"id":"post-1"}]'));
              controller.close();
            },
            cancel() {
              tracker.bodyCancelled = true;
            },
          },
          { highWaterMark: 0 },
        );

  return {
    response: new Response(stream, { status, headers }),
    tracker,
  };
}

describe("Published Contents Count reader", () => {
  test("extracts valid non-negative integers from Official TabNews header with no-store, timeout signal, and cancelled response body", async () => {
    const observedRequests: ObservedRequest[] = [];
    const observedStreams: StreamTracker[] = [];
    const headerSamples = ["32498", "0", " 32498 "];

    for (const sample of headerSamples) {
      const { response, tracker } = createTrackedResponse({
        status: 200,
        totalRowsHeader: sample,
      });
      observedStreams.push(tracker);

      const getPublishedContentsCount = createPublishedContentsCountReader({
        cacheWrapper: (fn) => fn,
        fetchImpl: async (url, options) => {
          observedRequests.push({ url, options });
          return response;
        },
      });

      const count = await getPublishedContentsCount();
      expect(count).toBe(sample === "0" ? 0 : 32498);
    }

    expect(observedRequests).toHaveLength(3);
    for (const request of observedRequests) {
      expect(request.url).toBe(
        "https://www.tabnews.com.br/api/v1/contents?strategy=new&per_page=1",
      );
      expect(request.options?.cache).toBe("no-store");
      expect(request.options?.signal).toBeInstanceOf(AbortSignal);
    }

    for (const stream of observedStreams) {
      expect(stream.bodyConsumed).toBe(false);
      expect(stream.bodyCancelled).toBe(true);
    }
  });

  test("reuses cached Published Contents Count within the 900-second window with a single Official TabNews fetch", async () => {
    let clockMs = 1_000_000;
    let upstreamCalls = 0;
    const { cacheWrapper, registrations } = createInMemoryCacheWrapper({
      nowMs: () => clockMs,
    });

    const getPublishedContentsCount = createPublishedContentsCountReader({
      cacheWrapper,
      fetchImpl: async () => {
        upstreamCalls += 1;
        return createTrackedResponse({
          status: 200,
          totalRowsHeader: String(32400 + upstreamCalls),
        }).response;
      },
    });

    expect(PUBLISHED_CONTENTS_REVALIDATE_SECONDS).toBe(900);
    expect(PUBLISHED_CONTENTS_CACHE_KEY).toEqual([
      "official-tabnews-published-contents-count",
    ]);
    expect(registrations).toEqual([
      {
        keyParts: ["official-tabnews-published-contents-count"],
        options: { revalidate: 900 },
      },
    ]);

    expect(await getPublishedContentsCount()).toBe(32401);

    clockMs += 450_000;
    expect(await getPublishedContentsCount()).toBe(32401);

    clockMs += 449_999;
    expect(await getPublishedContentsCount()).toBe(32401);

    expect(upstreamCalls).toBe(1);
  });

  test("revalidates Published Contents Count from Official TabNews after 900 seconds have elapsed", async () => {
    let clockMs = 1_000_000;
    const upstreamHeaders = ["32498", "32510"];
    let upstreamCalls = 0;
    const { cacheWrapper } = createInMemoryCacheWrapper({
      nowMs: () => clockMs,
    });

    const getPublishedContentsCount = createPublishedContentsCountReader({
      cacheWrapper,
      fetchImpl: async () => {
        const headerValue = upstreamHeaders[upstreamCalls];
        upstreamCalls += 1;
        return createTrackedResponse({
          status: 200,
          totalRowsHeader: headerValue,
        }).response;
      },
    });

    expect(await getPublishedContentsCount()).toBe(32498);
    expect(upstreamCalls).toBe(1);

    clockMs += 900_001;
    expect(await getPublishedContentsCount()).toBe(32510);
    expect(upstreamCalls).toBe(2);

    clockMs += 300_000;
    expect(await getPublishedContentsCount()).toBe(32510);
    expect(upstreamCalls).toBe(2);
  });

  test("preserves the last valid Published Contents Count when revalidation after 900 seconds fails", async () => {
    const responseTrackersWithBody: StreamTracker[] = [];
    const failureScenarios: Array<{
      name: string;
      runFetch: () => Promise<Response>;
    }> = [
      {
        name: "network rejection",
        runFetch: async () => {
          throw new TypeError("Network error while reaching Official TabNews");
        },
      },
      {
        name: "AbortSignal timeout",
        runFetch: async () => {
          throw new DOMException("The operation timed out.", "TimeoutError");
        },
      },
      ...[500, 429, 204].map((status) => ({
        name: `HTTP ${status}`,
        runFetch: async () => {
          const { response, tracker } = createTrackedResponse({
            status,
            totalRowsHeader: "99999",
          });
          if (status !== 204) {
            responseTrackersWithBody.push(tracker);
          }
          return response;
        },
      })),
      {
        name: "missing x-pagination-total-rows header",
        runFetch: async () => {
          const { response, tracker } = createTrackedResponse({
            status: 200,
          });
          responseTrackersWithBody.push(tracker);
          return response;
        },
      },
      ...["abc", "12abc", "-5", "", "9007199254740992"].map((malformed) => ({
        name: `malformed header "${malformed}"`,
        runFetch: async () => {
          const { response, tracker } = createTrackedResponse({
            status: 200,
            totalRowsHeader: malformed,
          });
          responseTrackersWithBody.push(tracker);
          return response;
        },
      })),
    ];

    for (const scenario of failureScenarios) {
      let clockMs = 1_000_000;
      let callCount = 0;
      const { cacheWrapper } = createInMemoryCacheWrapper({
        nowMs: () => clockMs,
      });

      const getPublishedContentsCount = createPublishedContentsCountReader({
        cacheWrapper,
        fetchImpl: async () => {
          callCount += 1;
          if (callCount === 1) {
            return createTrackedResponse({
              status: 200,
              totalRowsHeader: "32498",
            }).response;
          }
          return scenario.runFetch();
        },
      });

      expect(await getPublishedContentsCount()).toBe(32498);

      clockMs += 900_001;
      expect(await getPublishedContentsCount()).toBe(32498);
      expect(callCount).toBe(2);
    }

    expect(responseTrackersWithBody).toHaveLength(8);
    for (const tracker of responseTrackersWithBody) {
      expect(tracker.bodyConsumed).toBe(false);
      expect(tracker.bodyCancelled).toBe(true);
    }
  });

  test("returns null on cold miss failure without caching null and recovers immediately on the next call", async () => {
    let clockMs = 1_000_000;
    let upstreamCalls = 0;
    const { cacheWrapper } = createInMemoryCacheWrapper({
      nowMs: () => clockMs,
    });

    const getPublishedContentsCount = createPublishedContentsCountReader({
      cacheWrapper,
      fetchImpl: async () => {
        upstreamCalls += 1;
        if (upstreamCalls === 1) {
          throw new TypeError("Official TabNews temporarily unreachable");
        }
        if (upstreamCalls === 2) {
          return createTrackedResponse({ status: 503 }).response;
        }
        return createTrackedResponse({
          status: 200,
          totalRowsHeader: "32498",
        }).response;
      },
    });

    expect(await getPublishedContentsCount()).toBeNull();
    expect(upstreamCalls).toBe(1);

    clockMs += 1_000;
    expect(await getPublishedContentsCount()).toBeNull();
    expect(upstreamCalls).toBe(2);

    clockMs += 1_000;
    expect(await getPublishedContentsCount()).toBe(32498);
    expect(upstreamCalls).toBe(3);

    clockMs += 60_000;
    expect(await getPublishedContentsCount()).toBe(32498);
    expect(upstreamCalls).toBe(3);
  });

  test("coalesces concurrent cold-miss calls that succeed into a single Official TabNews fetch", async () => {
    let upstreamCalls = 0;
    let resolveFetch: ((value: Response) => void) | undefined;
    const { response, tracker } = createTrackedResponse({
      status: 200,
      totalRowsHeader: "32498",
    });
    const { cacheWrapper } = createInMemoryCacheWrapper({
      nowMs: () => 1_000_000,
    });

    const getPublishedContentsCount = createPublishedContentsCountReader({
      cacheWrapper,
      fetchImpl: () => {
        upstreamCalls += 1;
        return new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        });
      },
    });

    const pendingCalls = [
      getPublishedContentsCount(),
      getPublishedContentsCount(),
      getPublishedContentsCount(),
    ];

    expect(upstreamCalls).toBe(1);

    resolveFetch?.(response);
    const results = await Promise.all(pendingCalls);

    expect(results).toEqual([32498, 32498, 32498]);
    expect(upstreamCalls).toBe(1);
    expect(tracker.bodyConsumed).toBe(false);
    expect(tracker.bodyCancelled).toBe(true);
  });

  test("coalesces concurrent cold-miss calls that fail into a single Official TabNews fetch and recovers on a subsequent call", async () => {
    let upstreamCalls = 0;
    let rejectFirstFetch: ((reason?: unknown) => void) | undefined;
    const { response: recoveryResponse, tracker: recoveryTracker } =
      createTrackedResponse({
        status: 200,
        totalRowsHeader: "32498",
      });
    const { cacheWrapper } = createInMemoryCacheWrapper({
      nowMs: () => 1_000_000,
    });

    const getPublishedContentsCount = createPublishedContentsCountReader({
      cacheWrapper,
      fetchImpl: () => {
        upstreamCalls += 1;
        if (upstreamCalls === 1) {
          return new Promise<Response>((_, reject) => {
            rejectFirstFetch = reject;
          });
        }
        return Promise.resolve(recoveryResponse);
      },
    });

    const pendingCalls = [
      getPublishedContentsCount(),
      getPublishedContentsCount(),
      getPublishedContentsCount(),
    ];

    expect(upstreamCalls).toBe(1);

    rejectFirstFetch?.(
      new TypeError("Official TabNews temporarily unreachable"),
    );
    const failedResults = await Promise.all(pendingCalls);

    expect(failedResults).toEqual([null, null, null]);
    expect(upstreamCalls).toBe(1);

    const recoveredCount = await getPublishedContentsCount();

    expect(recoveredCount).toBe(32498);
    expect(upstreamCalls).toBe(2);
    expect(recoveryTracker.bodyConsumed).toBe(false);
    expect(recoveryTracker.bodyCancelled).toBe(true);
  });
});
