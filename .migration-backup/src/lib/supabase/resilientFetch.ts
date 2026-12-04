/**
 * Resilient transport for Supabase reads.
 * Retries only idempotent GET requests after transient network/server failures.
 * Writes are never retried automatically to avoid duplicate mutations.
 */
function createRequestCorrelationId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export function createResilientFetch(
  baseFetch: typeof fetch = fetch,
  maxRetries = 2,
): typeof fetch {
  return async (input, init) => {
    const request = input instanceof Request ? input : undefined;
    const method = (init?.method || request?.method || 'GET').toUpperCase();
    const headers = new Headers(request?.headers);
    new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
    headers.set('x-correlation-id', createRequestCorrelationId());

    const canRetry = method === 'GET' && !init?.signal?.aborted && !request?.signal.aborted;
    let attempt = 0;

    while (true) {
      try {
        const response = await baseFetch(input, { ...init, headers });
        const transient = response.status === 502 || response.status === 503 || response.status === 504;
        if (!canRetry || !transient || attempt >= maxRetries) return response;
      } catch (error) {
        if (!canRetry || attempt >= maxRetries || init?.signal?.aborted || request?.signal.aborted) {
          throw error;
        }
      }

      const delay = Math.min(1000, 250 * (2 ** attempt)) + Math.floor(Math.random() * 150);
      await new Promise(resolve => setTimeout(resolve, delay));
      attempt += 1;
    }
  };
}
