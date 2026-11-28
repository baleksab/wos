import type { ProviderResult } from "./types";

export interface FetchJsonOptions {
  headers?: Record<string, string>;
  timeoutMs?: number;
  /** Retries for 429 and 5xx, with exponential backoff. */
  retries?: number;
  baseDelayMs?: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function retryAfter(response: Response): number | undefined {
  const header = response.headers.get("retry-after");
  const seconds = header ? Number(header) : Number.NaN;

  return Number.isFinite(seconds) ? seconds * 1000 : undefined;
}

/**
 * GET a JSON document. Timeouts, a small retry with backoff for 429 and 5xx, and the expected
 * HTTP failures turned into a ProviderResult. It never throws.
 */
export async function fetchJson(
  url: string,
  options: FetchJsonOptions = {},
): Promise<ProviderResult<unknown>> {
  const { headers = {}, timeoutMs = 10_000, retries = 2, baseDelayMs = 500 } = options;

  for (let attempt = 0; ; attempt += 1) {
    const last = attempt >= retries;

    try {
      const response = await fetch(url, {
        headers: { accept: "application/json", ...headers },
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });

      if (response.ok) {
        return { status: "ok", data: await response.json() };
      }

      if (response.status === 404) {
        return { status: "not-found" };
      }

      if (response.status === 401 || response.status === 403) {
        return { status: "error", message: `Rejected by the provider (HTTP ${response.status})` };
      }

      const retryable = response.status === 429 || response.status >= 500;

      if (!retryable || last) {
        return response.status === 429
          ? { status: "rate-limited", retryAfterMs: retryAfter(response) }
          : { status: "error", message: `HTTP ${response.status}` };
      }

      await sleep(retryAfter(response) ?? baseDelayMs * 2 ** attempt);
    } catch (error) {
      if (last) {
        return {
          status: "error",
          message: error instanceof Error ? error.message : "Request failed",
        };
      }

      await sleep(baseDelayMs * 2 ** attempt);
    }
  }
}

/** Runs async tasks with at most `limit` in flight, keeping the order of the results. */
export async function mapWithLimit<T, R>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = Array.from<R>({ length: items.length });
  let next = 0;

  async function worker() {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await task(items[index]!);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));

  return results;
}
