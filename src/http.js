// -----------------------------------------------------------------------------
// The only network code: one HTTPS request to Clickatell (One API), with a
// timeout, the module's User-Agent, `Accept: application/json`, the API key in
// the Authorization header, no redirect followed, and an answer read up to a
// bound.
//
// Every failure says whether the message may have left (`sent`):
//   - 'no'    : nothing was taken (a 400, 401, 402 or 404, the answers the
//               One API documents for a refused request, an error code of
//               the "Errors Table" documented as a refusal, a redirect, a
//               name or connection refused before the request left);
//   - 'maybe' : the request may have reached Clickatell (a timeout, a
//               connection cut, a 5xx, any other 4xx (403, 408, 409, 413,
//               422, a relay's 499...), a 2xx that does not read or does not
//               say `accepted`). Such a send is never tried again: a second
//               try could be a second paid message.
// The key travels in the Authorization header only; no message here ever
// contains it, nor a phone number, nor what Clickatell answered word for word
// (only its numeric error code).
// -----------------------------------------------------------------------------

import { API_BASE, HTTP_TIMEOUT, MAX_ANSWER_BYTES, USER_AGENT } from './constants.js';

export class SendError extends Error {
  /**
   * `code`: 'refused' (401 or error 1), 'ip' (error 7), 'credit' (402 or 20),
   * 'account', 'integration', 'channel', 'invalid', 'recipient', 'opted_out',
   * 'sender', 'usa', 'two_way', 'parts', 'rate_limited' (429 or 43), 'server'
   * (5xx, 18, 19), 'http' (other status), 'redirect', 'timeout', 'network',
   * 'too_large', 'unreadable', 'unknown_status'.
   */
  constructor(code, { status, sent = 'no', retryAfter, detail } = {}) {
    super(
      status ? `Clickatell answered ${status} (${code})` : `Clickatell request failed (${code})`,
    );
    this.name = 'SendError';
    this.code = code;
    this.status = status;
    this.sent = sent;
    this.retryAfter = retryAfter;
    this.detail = detail;
  }
}

/**
 * Error codes of the One API "Errors Table" for a request or a message that
 * Clickatell did not take (no charge). Error 18 and 19 (internal errors, 500
 * and 503) are left out on purpose: the message may have left.
 */
export const REFUSED_CODES = {
  1: 'refused',
  2: 'account',
  3: 'integration',
  7: 'ip',
  20: 'credit',
  21: 'invalid',
  22: 'invalid',
  23: 'invalid',
  24: 'invalid',
  25: 'recipient',
  26: 'opted_out',
  27: 'recipient',
  28: 'recipient',
  30: 'invalid',
  38: 'channel',
  39: 'channel',
  40: 'invalid',
  41: 'invalid',
  42: 'invalid',
  43: 'rate_limited',
  44: 'sender',
  45: 'sender',
  46: 'account',
  100: 'parts',
  101: 'two_way',
  110: 'usa',
  111: 'usa',
};
/** Error codes of an internal error of Clickatell: the message may have left. */
const SERVER_CODES = new Set([18, 19]);

/** Connection failures that happen before the request is written: nothing left. */
const BEFORE_SENDING =
  /^(ENOTFOUND|EAI_AGAIN|ECONNREFUSED|EHOSTUNREACH|ENETUNREACH|EADDRNOTAVAIL|UND_ERR_CONNECT_TIMEOUT|ERR_TLS_|CERT_|DEPTH_ZERO|SELF_SIGNED|UNABLE_TO_)/;

/** Retry-After (seconds or an HTTP date) -> milliseconds, undefined when absent or invalid. */
export function retryAfterMs(value, now) {
  if (typeof value !== 'string' || value.length > 64) return undefined;
  if (/^\d+$/.test(value.trim())) return Number(value) * 1000;
  if (!/^[A-Za-z]{3}, /.test(value)) return undefined;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - now) : undefined;
}

/** The body as text, refused past `limit` bytes (read in chunks, never whole). */
export async function readBounded(response, limit) {
  const tooLarge = () => new SendError('too_large', { status: response.status });
  const declared = Number(response.headers?.get?.('content-length'));
  if (Number.isFinite(declared) && declared > limit) {
    await response.body?.cancel?.().catch(() => {});
    throw tooLarge();
  }
  if (!response.body?.getReader) {
    const text = await response.text();
    if (Buffer.byteLength(text) > limit) throw tooLarge();
    return text;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      throw tooLarge();
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** A numeric error code of the One API (1 to 999), never free text. */
export const appCode = (value) =>
  Number.isInteger(value) && value >= 1 && value <= 999 ? value : undefined;

/** The error code of an answer: the global one, else the one of its first message. */
export const errorCodeOf = (json) =>
  appCode(json?.error?.code) ??
  appCode(Array.isArray(json?.messages) ? json.messages[0]?.error?.code : undefined);

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function failure(err, sentIfUnknown) {
  if (err instanceof SendError) return err;
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
    return new SendError('timeout', { sent: sentIfUnknown });
  }
  const code = String(err?.cause?.code ?? err?.code ?? '');
  return new SendError('network', { sent: BEFORE_SENDING.test(code) ? 'no' : sentIfUnknown });
}

/**
 * One request. Resolves `{ status, json }` (json undefined when a 2xx body does
 * not read); throws a SendError otherwise. `body` marks a send: a failure
 * whose outcome is unknown is then `sent: 'maybe'`.
 */
export async function request(
  path,
  {
    apiKey,
    body,
    fetchImpl = globalThis.fetch,
    now = Date.now,
    timeout = HTTP_TIMEOUT,
    limit = MAX_ANSWER_BYTES,
  },
) {
  const post = body !== undefined;
  const unknown = post ? 'maybe' : 'no';
  const headers = {
    'User-Agent': USER_AGENT,
    Accept: 'application/json',
    Authorization: apiKey,
  };
  if (post) headers['Content-Type'] = 'application/json';
  const signal = AbortSignal.timeout(Math.max(1, timeout));
  let response;
  try {
    response = await fetchImpl(`${API_BASE}${path}`, {
      method: post ? 'POST' : 'GET',
      headers,
      body: post ? JSON.stringify(body) : undefined,
      signal,
      redirect: 'manual',
    });
  } catch (err) {
    throw failure(err, unknown);
  }
  const { status } = response;
  if (status >= 200 && status < 300) {
    // Taken: an answer that does not read never turns it into "not sent".
    let json;
    try {
      json = parse(await readBounded(response, limit));
    } catch (err) {
      if (!(err instanceof SendError)) throw failure(err, unknown);
      json = undefined;
    }
    return { status, json };
  }
  let text = '';
  try {
    if (status >= 400 && status < 500) text = await readBounded(response, 4096);
    else await response.body?.cancel?.().catch(() => {});
  } catch {
    text = '';
  }
  const code = errorCodeOf(parse(text));
  if (status >= 300 && status < 400) throw new SendError('redirect', { status });
  const rateLimited = () => {
    const served = Date.parse(response.headers?.get?.('date') ?? '');
    return new SendError('rate_limited', {
      status,
      detail: code,
      retryAfter: retryAfterMs(
        response.headers?.get?.('retry-after'),
        Number.isFinite(served) ? served : now(),
      ),
    });
  };
  // A refusal status whose body says the message was accepted contradicts
  // itself: the message may have left.
  if (parse(text)?.messages?.[0]?.accepted === true) {
    throw new SendError('http', { status, detail: code, sent: unknown });
  }
  if (status === 429) throw rateLimited();
  // A 5xx to a send: Clickatell may have taken it before failing.
  if (status >= 500) throw new SendError('server', { status, sent: unknown, detail: code });
  // The 4xx the One API documents for a request it refused: 400, 401, 402, 404.
  if (status === 400 || status === 401 || status === 402 || status === 404) {
    if (code === 43) throw rateLimited();
    if (code && REFUSED_CODES[code]) {
      throw new SendError(REFUSED_CODES[code], { status, detail: code });
    }
    if (status === 401) throw new SendError('refused', { status, detail: code });
    if (status === 402) throw new SendError('credit', { status, detail: code });
    if (status === 400) throw new SendError('invalid', { status, detail: code });
    throw new SendError('http', { status, detail: code });
  }
  // Any other 4xx (403, 408, 409, 413, 422, a relay's 499...) is not
  // documented by the One API: the message may have left.
  throw new SendError('http', { status, detail: code, sent: unknown });
}

/**
 * The outcome of a 2xx answer (202, or 207) to a send of ONE message:
 * `{ id }` when Clickatell took it (`accepted: true`), else a SendError
 * (`sent: 'no'` only for an error code it documents as a refusal; anything
 * unknown or unreadable is `sent: 'maybe'`).
 */
export function readSendAnswer(json, status) {
  const message = Array.isArray(json?.messages) ? json.messages[0] : undefined;
  if (message?.accepted === true && !json?.error) {
    const id =
      typeof message.apiMessageId === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(message.apiMessageId)
        ? message.apiMessageId
        : undefined;
    return { id };
  }
  const code = errorCodeOf(json);
  if (code && REFUSED_CODES[code] && !SERVER_CODES.has(code)) {
    throw new SendError(REFUSED_CODES[code], { status, detail: code });
  }
  throw new SendError(json === undefined ? 'unreadable' : 'unknown_status', {
    status,
    sent: 'maybe',
    detail: code,
  });
}
