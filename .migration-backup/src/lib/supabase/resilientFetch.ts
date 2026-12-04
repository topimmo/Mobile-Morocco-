/**
 * Resilient transport for Supabase reads.
 * Retries only idempotent GET requests after transient network/server failures.
 * Writes are never retried automatically to avoid duplicate mutations.
 */
function createRequestCorrelationId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

function waitBeforeRetry(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export function createResilientFetch(
  baseFetch: typeof fetch = fetch,
  maxRetries = 2,
): typeof fetch {
  return async (input, init) => {
    const request = input instanceof Request ? input : undefined;
    const method = (init?.method || request?.method || 'GET').toUpperCase();
    const signal = init?.signal || request?.signal;
    const headers = new Headers(request?.headers);
    new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
    const correlationId = createRequestCorrelationId();
    headers.set('x-client-info', `${headers.get('x-client-info') || 'mobile-morocco'}; correlation-id/${correlationId}`);

    const canRetry = method === 'GET' && !signal?.aborted;
    let attempt = 0;

    while (true) {
      try {
        const response = await baseFetch(input, { ...init, headers });
        const transient = response.status === 502 || response.status === 503 || response.status === 504;
        if (!canRetry || !transient || attempt >= maxRetries) return response;
        await response.body?.cancel();
      } catch (error) {
        if (!canRetry || attempt >= maxRetries || signal?.aborted) throw error;
      }

      const delay = Math.min(1000, 250 * (2 ** attempt)) + Math.floor(Math.random() * 150);
      await waitBeforeRetry(delay, signal);
      attempt += 1;
    }
  };
}
