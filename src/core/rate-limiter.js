export function parseRetryAfterMs(headerValue, nowMs = Date.now()) {
  if (headerValue == null) return null;
  const raw = String(headerValue).trim();
  if (!raw) return null;

  // Numeric seconds format (e.g. "5" or "12.5")
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const secs = parseFloat(raw);
    return Number.isFinite(secs) && secs >= 0 ? Math.round(secs * 1000) : null;
  }

  // HTTP-date format
  const parsedDate = Date.parse(raw);
  if (!Number.isNaN(parsedDate)) {
    return Math.max(0, parsedDate - nowMs);
  }
  return null;
}

export function computeBackoffMs(attempt, opts = {}) {
  const baseDelayMs = opts.baseDelayMs ?? 1200;
  const maxDelayMs = opts.maxDelayMs ?? 60000;
  const retryAfterMs = opts.retryAfterMs ?? null;
  const jitterRatio = opts.jitterRatio ?? 0.2;
  const rand = opts.randomFn ? opts.randomFn() : Math.random();

  if (retryAfterMs != null && retryAfterMs >= 0) {
    const jitter = Math.round(retryAfterMs * jitterRatio * rand);
    return Math.min(maxDelayMs, retryAfterMs + jitter);
  }

  const exp = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, Math.max(0, attempt)));
  const jitter = Math.round(exp * jitterRatio * rand);
  return Math.min(maxDelayMs, exp + jitter);
}

const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createRateLimitedFetcher(options = {}) {
  const fetchImpl = options.fetchImpl || ((url, init) => fetch(url, init));
  const sleepImpl = options.sleepImpl || defaultSleep;
  let baseDelayMs = options.baseDelayMs ?? 650;
  const minDelayMs = options.minDelayMs ?? 500;
  const maxBaseDelayMs = options.maxBaseDelayMs ?? 6000;
  const maxRetries = options.maxRetries ?? 6;
  const maxDelayMs = options.maxDelayMs ?? 60000;
  const onRetry = options.onRetry || (() => {});
  const onWaitIfPaused = options.onWaitIfPaused || (async () => {});
  const randomFn = options.randomFn;

  let consecutiveOk = 0;

  async function request(url, init = {}, signal = null) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      await onWaitIfPaused();
      if (signal?.aborted) {
        throw new Error("Dibatalkan oleh pengguna");
      }

      let resp;
      try {
        resp = await fetchImpl(url, signal ? { ...init, signal } : init);
      } catch (err) {
        if (signal?.aborted || err?.name === "AbortError") {
          throw new Error("Dibatalkan oleh pengguna");
        }
        if (attempt >= maxRetries) throw err;
        const waitMs = computeBackoffMs(attempt, {
          baseDelayMs,
          maxDelayMs,
          randomFn,
        });
        onRetry({ url, attempt: attempt + 1, maxRetries, status: 0, waitMs, reason: err.message });
        await sleepImpl(waitMs);
        continue;
      }

      if (resp.ok) {
        consecutiveOk++;
        if (consecutiveOk >= 8 && baseDelayMs > minDelayMs) {
          baseDelayMs = Math.max(minDelayMs, Math.round(baseDelayMs * 0.85));
          consecutiveOk = 0;
        }
        return resp;
      }

      const retryable = resp.status === 429 || resp.status === 502 || resp.status === 503 || resp.status === 504;
      if (!retryable || attempt >= maxRetries) {
        return resp;
      }

      consecutiveOk = 0;
      if (resp.status === 429) {
        baseDelayMs = Math.min(maxBaseDelayMs, Math.round(baseDelayMs * 1.6));
      }

      const retryAfterHeader = resp.headers?.get ? resp.headers.get("retry-after") : null;
      const retryAfterMs = parseRetryAfterMs(retryAfterHeader);
      const waitMs = computeBackoffMs(attempt, {
        baseDelayMs,
        maxDelayMs,
        retryAfterMs,
        randomFn,
      });
      onRetry({
        url,
        attempt: attempt + 1,
        maxRetries,
        status: resp.status,
        waitMs,
        reason: resp.status === 429 ? "HTTP 429 (Rate limit)" : `HTTP ${resp.status}`,
      });
      await sleepImpl(waitMs);
    }
    throw new Error("Gagal setelah batas maksimum percobaan ulang");
  }

  return {
    request,
    getCurrentDelayMs: () => baseDelayMs,
  };
}
