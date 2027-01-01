/**
 * BriefReady — Safe Retry with Exponential Backoff for Transient Gemini Errors
 *
 * Retries ONLY transient upstream errors (HTTP 429, 500, 502, 503, 504,
 * or transient network resets). Never retries auth (401/403), bad requests (400),
 * missing models (404), validation failures, or client-side timeouts (AbortError).
 */

const TRANSIENT_STATUS_CODES = new Set([429, 500, 502, 503, 504]);
const NON_RETRYABLE_STATUS_CODES = new Set([400, 401, 403, 404]);

export function redactSecret(text, secret = '') {
  let output = String(text ?? '');
  if (secret && secret.length > 4) {
    output = output.replaceAll(secret, '[REDACTED]');
  }
  output = output
    .replace(/AQ\.[A-Za-z0-9._-]{10,}/g, '[REDACTED]')
    .replace(/AIza[A-Za-z0-9_-]{16,}/g, '[REDACTED]')
    .replace(/([?&]key=)[^&\s"']+/gi, '$1[REDACTED]');
  return output.slice(0, 300);
}

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseStatus(error) {
  const status = error?.status ?? error?.statusCode ?? error?.code;
  const num = Number(status);
  return Number.isInteger(num) ? num : null;
}

/**
 * Extracts Retry-After delay in milliseconds when provided by:
 * - Standard HTTP `Retry-After` header (seconds or HTTP-date)
 * - Google `RetryInfo` details (`retryDelay: "2.5s"`)
 * - Embedded Gemini error text (`"Please retry in 3.2s"` / `"retryDelay":"3s"`)
 */
export function extractRetryAfterMs(error) {
  // 1. Standard headers object or Fetch Headers
  const headers = error?.headers ?? error?.response?.headers;
  let headerValue = null;
  if (headers) {
    if (typeof headers.get === 'function') {
      headerValue = headers.get('retry-after') ?? headers.get('Retry-After');
    } else if (typeof headers === 'object') {
      headerValue = headers['retry-after'] ?? headers['Retry-After'];
    }
  }

  if (headerValue != null && String(headerValue).trim() !== '') {
    const raw = String(headerValue).trim();
    const asSeconds = Number(raw);
    if (Number.isFinite(asSeconds) && asSeconds >= 0) {
      return Math.round(asSeconds * 1000);
    }
    const asDate = Date.parse(raw);
    if (Number.isFinite(asDate)) {
      return Math.max(0, asDate - Date.now());
    }
  }

  // 2. Structured Google error details
  const details = error?.details ?? error?.errorDetails;
  if (Array.isArray(details)) {
    for (const item of details) {
      if (typeof item?.retryDelay === 'string') {
        const match = item.retryDelay.match(/^(\d+(?:\.\d+)?)s$/i);
        if (match) {
          return Math.round(Number(match[1]) * 1000);
        }
      }
    }
  }

  // 3. Embedded retry hint in error message text
  const message = String(error?.message ?? '');
  const jsonDelayMatch = message.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/i);
  if (jsonDelayMatch) {
    return Math.round(Number(jsonDelayMatch[1]) * 1000);
  }
  const textDelayMatch = message.match(/retry\s+in\s+(\d+(?:\.\d+)?)\s*(ms|s|sec|seconds)/i);
  if (textDelayMatch) {
    const value = Number(textDelayMatch[1]);
    const unit = textDelayMatch[2].toLowerCase();
    return unit === 'ms' ? Math.round(value) : Math.round(value * 1000);
  }

  return null;
}

/**
 * Determines whether an upstream error is safe and worthwhile to retry.
 */
export function isTransientGeminiError(error) {
  if (!error) return false;

  // Never retry explicit timeouts/aborts
  if (error.name === 'AbortError' || error.name === 'TimeoutError') return false;

  const status = parseStatus(error);
  const message = String(error.message ?? '').toLowerCase();
  const code = String(error.code ?? '').toUpperCase();

  if (
    status === null &&
    (message.includes('request timed out') || message.includes('operation was aborted'))
  ) {
    return false;
  }

  // Never retry auth, invalid request, or missing model errors
  if (status !== null && NON_RETRYABLE_STATUS_CODES.has(status)) {
    return false;
  }
  if (
    message.includes('api_key_invalid') ||
    message.includes('api key not valid') ||
    message.includes('invalid api key') ||
    message.includes('permission denied') ||
    message.includes('unauthenticated') ||
    message.includes('not_found') ||
    message.includes('no longer available') ||
    message.includes('invalid argument')
  ) {
    return false;
  }

  // Retry known transient HTTP statuses
  if (status !== null && TRANSIENT_STATUS_CODES.has(status)) {
    return true;
  }

  // Retry known transient error text
  if (
    message.includes('high demand') ||
    message.includes('overloaded') ||
    message.includes('unavailable') ||
    message.includes('temporarily') ||
    message.includes('resource_exhausted') ||
    message.includes('rate limit') ||
    message.includes('try again later')
  ) {
    return true;
  }

  // Retry transient network failures
  if (
    code === 'ECONNRESET' ||
    code === 'ETIMEDOUT' ||
    code === 'ECONNREFUSED' ||
    code === 'ENOTFOUND' ||
    code === 'EAI_AGAIN' ||
    code === 'UND_ERR_SOCKET' ||
    message.includes('fetch failed') ||
    message.includes('network error') ||
    message.includes('socket hang up')
  ) {
    return true;
  }

  return false;
}

/**
 * Executes an async Gemini call with safe exponential backoff for transient errors.
 *
 * Options:
 * - maxRetries (default 2 -> up to 3 total attempts)
 * - baseDelayMs (default 800)
 * - maxDelayMs (default 10000)
 * - maxRetryAfterMs (default 10000 -> if server asks to wait longer, fail fast with hint)
 * - apiKey (for secret redaction in logs)
 * - operation (label for logs)
 * - sleepFn (injectable for fast deterministic unit tests)
 * - randomFn (injectable for deterministic jitter in tests)
 */
export async function executeWithRetry(fn, options = {}) {
  const maxRetries = options.maxRetries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 800;
  const maxDelayMs = options.maxDelayMs ?? 10000;
  const maxRetryAfterMs = options.maxRetryAfterMs ?? 10000;
  const apiKey = options.apiKey ?? '';
  const operation = options.operation ?? 'Gemini request';
  const sleep = options.sleepFn ?? defaultSleep;
  const random = options.randomFn ?? Math.random;

  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;

      const transient = isTransientGeminiError(error);
      const hasMoreAttempts = attempt < maxRetries;

      if (!transient || !hasMoreAttempts) {
        throw error;
      }

      const retryAfterMs = extractRetryAfterMs(error);

      // If upstream asks to wait longer than our safe interactive cap, fail fast
      // so we don't stall the user's browser and surface the retry hint instead.
      if (retryAfterMs !== null && retryAfterMs > maxRetryAfterMs) {
        error.retryAfterSeconds = Math.ceil(retryAfterMs / 1000);
        throw error;
      }

      const exponentialDelay = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
      const jitter = Math.round(random() * 250);
      const delayMs =
        retryAfterMs !== null
          ? Math.min(maxDelayMs, Math.max(retryAfterMs, 250))
          : Math.min(maxDelayMs, exponentialDelay + jitter);

      const status = parseStatus(error) ?? error?.name ?? 'network';
      console.warn(
        `[BriefReady Gemini Retry] op="${operation}" attempt=${attempt + 1}/${maxRetries} status=${status} delayMs=${delayMs} reason=${redactSecret(error?.message, apiKey)}`,
      );

      await sleep(delayMs);
    }
  }

  throw lastError;
}
