import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REFUSED_CODES,
  SendError,
  errorCodeOf,
  readBounded,
  readSendAnswer,
  request,
  retryAfterMs,
} from '../src/http.js';
import { USER_AGENT } from '../src/constants.js';
import { fetchError, json } from './helpers/app.js';

const KEY = ['k', 'k'.repeat(20)].join('');

const call = (out, { get = false, seen } = {}) =>
  request('/v1/message', {
    apiKey: KEY,
    body: get ? undefined : { x: 1 },
    fetchImpl: async (url, init) => {
      seen?.push({ url, init });
      if (typeof out === 'string') throw fetchError(out);
      return out;
    },
    now: () => Date.parse('2026-11-14T09:00:00Z'),
  });

const globalError = (code, status) => json({ error: { code, description: 'x' } }, status);
const messageError = (code, status = 400) =>
  json({ messages: [{ accepted: false, error: { code, description: 'x' } }] }, status);

test('Retry-After: seconds or an HTTP date, nothing else', () => {
  const now = Date.parse('2026-11-14T09:00:00Z');
  assert.equal(retryAfterMs('120', now), 120_000);
  assert.equal(retryAfterMs('Sat, 14 Nov 2026 09:05:00 GMT', now), 300_000);
  assert.equal(retryAfterMs('Sat, 14 Nov 2026 08:00:00 GMT', now), 0);
  for (const bad of [undefined, '', '-5', '1.5', '2026-11-14', 'x'.repeat(100)]) {
    assert.equal(retryAfterMs(bad, now), undefined, String(bad));
  }
});

test('a body larger than the bound is cut before being read whole', async () => {
  const declared = new Response('x', { headers: { 'content-length': '999999' } });
  await assert.rejects(readBounded(declared, 100), { code: 'too_large' });
  let pulled = 0;
  const stream = new ReadableStream({
    pull(controller) {
      pulled += 1;
      controller.enqueue(new Uint8Array(1000));
      if (pulled > 1000) controller.close();
    },
  });
  await assert.rejects(readBounded(new Response(stream), 5000), { code: 'too_large' });
  assert.ok(pulled < 20, `stopped early (${pulled} chunks)`);
  assert.equal(await readBounded(new Response('{"a":1}'), 100), '{"a":1}');
});

test('each status says whether the message may have left', async () => {
  for (const [out, code, sent] of [
    ['timeout', 'timeout', 'maybe'],
    ['ECONNRESET', 'network', 'maybe'],
    ['ENOTFOUND', 'network', 'no'],
    ['ECONNREFUSED', 'network', 'no'],
    ['CERT_HAS_EXPIRED', 'network', 'no'],
    ['ERR_SSL_BAD_RECORD_MAC', 'network', 'maybe'],
    [
      json({ messages: [{ accepted: true, apiMessageId: 'abcdef0123456789' }] }, 400),
      'http',
      'maybe',
    ],
    [json({ messages: [{ accepted: true }] }, 429), 'http', 'maybe'],
    [json({}, 500), 'server', 'maybe'],
    [json({}, 503), 'server', 'maybe'],
    [globalError(19, 503), 'server', 'maybe'],
    [json({}, 401), 'refused', 'no'],
    [globalError(1, 401), 'refused', 'no'],
    [globalError(7, 401), 'ip', 'no'],
    [json({}, 402), 'credit', 'no'],
    [messageError(20, 402), 'credit', 'no'],
    [json({}, 400), 'invalid', 'no'],
    [globalError(2, 400), 'account', 'no'],
    [globalError(3, 400), 'integration', 'no'],
    [messageError(25), 'recipient', 'no'],
    [messageError(26), 'opted_out', 'no'],
    [messageError(44), 'sender', 'no'],
    [messageError(100), 'parts', 'no'],
    [messageError(101), 'two_way', 'no'],
    [messageError(110), 'usa', 'no'],
    [messageError(111), 'usa', 'no'],
    [globalError(43, 400), 'rate_limited', 'no'],
    [json({}, 404), 'http', 'no'],
    [json({}, 429), 'rate_limited', 'no'],
    [json({}, 403), 'http', 'maybe'],
    [json({}, 422), 'http', 'maybe'],
    [json({}, 408), 'http', 'maybe'],
    [globalError(1, 403), 'http', 'maybe'],
    [new Response(null, { status: 301, headers: { location: 'https://x' } }), 'redirect', 'no'],
  ]) {
    await assert.rejects(call(out), (err) => {
      assert.ok(err instanceof SendError);
      assert.equal(err.code, code, String(out?.status ?? out));
      assert.equal(err.sent, sent, String(out?.status ?? out));
      return true;
    });
  }
  // A GET never "may have left".
  await assert.rejects(call('timeout', { get: true }), { code: 'timeout', sent: 'no' });
  await assert.rejects(call(json({}, 502), { get: true }), { code: 'server', sent: 'no' });
  await assert.rejects(call(json({}, 403), { get: true }), { code: 'http', sent: 'no' });
});

test('a 2xx resolves even when its body does not read', async () => {
  assert.deepEqual(await call(json({ a: 1 }, 202)), { status: 202, json: { a: 1 } });
  assert.deepEqual(await call(new Response('{', { status: 202 })), {
    status: 202,
    json: undefined,
  });
  const big = new Response('x'.repeat(100_000), { status: 202 });
  assert.deepEqual(await call(big), { status: 202, json: undefined });
});

test('readSendAnswer: accepted required, documented refusals, anything else may have left', () => {
  const one = (extra) => ({ messages: [{ to: '33612345678', ...extra }] });
  assert.deepEqual(readSendAnswer(one({ accepted: true, apiMessageId: 'abcdef0123456789' }), 202), {
    id: 'abcdef0123456789',
  });
  assert.deepEqual(readSendAnswer(one({ accepted: true, apiMessageId: 'a b<' }), 202), {
    id: undefined,
  });
  for (const [errorCode, code] of [
    [25, 'recipient'],
    [20, 'credit'],
    [44, 'sender'],
    [110, 'usa'],
    [38, 'channel'],
  ]) {
    assert.throws(() => readSendAnswer(one({ accepted: false, error: { code: errorCode } }), 207), {
      code,
      sent: 'no',
      detail: errorCode,
    });
  }
  assert.throws(() => readSendAnswer({ error: { code: 1 } }, 202), { code: 'refused', sent: 'no' });
  for (const body of [
    one({ accepted: 'true' }),
    one({ accepted: false }),
    one({ accepted: false, error: { code: 999 } }),
    one({ accepted: false, error: { code: 18 } }),
    one({ accepted: false, error: { code: 19 } }),
    one({ accepted: false, error: { code: '25' } }),
    { messages: [] },
    { error: { code: 18 } },
    { messages: [{ accepted: true }], error: { code: 18 } },
    {},
  ]) {
    assert.throws(() => readSendAnswer(body, 202), { sent: 'maybe' }, JSON.stringify(body));
  }
  assert.throws(() => readSendAnswer(undefined, 202), { code: 'unreadable', sent: 'maybe' });
});

test('error codes: numbers only, the global one first; 18 and 19 never a refusal', () => {
  assert.equal(errorCodeOf({ error: { code: 7 }, messages: [{ error: { code: 25 } }] }), 7);
  assert.equal(errorCodeOf({ messages: [{ error: { code: 25 } }] }), 25);
  for (const bad of [{ error: { code: '1' } }, { error: { code: 1.5 } }, { error: { code: 0 } }]) {
    assert.equal(errorCodeOf(bad), undefined);
  }
  assert.equal(REFUSED_CODES[18], undefined);
  assert.equal(REFUSED_CODES[19], undefined);
});

test('a 4xx gives its error code only, never its free text', async () => {
  await assert.rejects(
    call(
      json(
        { messages: [{ accepted: false, error: { code: 25, description: 'bad 33612345678' } }] },
        400,
      ),
    ),
    (err) => {
      assert.equal(err.code, 'recipient');
      assert.equal(err.detail, 25);
      assert.doesNotMatch(`${err.message} ${err.detail}`, /3361/);
      return true;
    },
  );
});

test('a 429 carries Retry-After, read against the server date', async () => {
  await assert.rejects(call(json({}, 429, { 'retry-after': '90' })), { retryAfter: 90_000 });
  // Error 43 (rate limit) comes in a 400: its Retry-After is followed too.
  await assert.rejects(call(json({ error: { code: 43 } }, 400, { 'retry-after': '90' })), {
    code: 'rate_limited',
    retryAfter: 90_000,
  });
  await assert.rejects(
    call(
      json({}, 429, {
        'retry-after': 'Sat, 14 Nov 2026 10:02:00 GMT',
        date: 'Sat, 14 Nov 2026 10:00:00 GMT',
      }),
    ),
    { retryAfter: 120_000 },
  );
});

test('headers: the key as it is, JSON both ways, User-Agent; GET without a body', async () => {
  const seen = [];
  await call(json({}, 202), { seen });
  await call(json({}), { seen, get: true });
  const [post, get] = seen;
  assert.equal(post.url, 'https://platform.clickatell.com/v1/message');
  assert.equal(post.init.method, 'POST');
  assert.equal(post.init.headers.Authorization, KEY);
  assert.equal(post.init.headers['User-Agent'], USER_AGENT);
  assert.equal(post.init.headers.Accept, 'application/json');
  assert.equal(post.init.headers['Content-Type'], 'application/json');
  assert.equal(post.init.body, '{"x":1}');
  assert.equal(post.init.redirect, 'manual');
  assert.equal(get.init.method, 'GET');
  assert.equal(get.init.body, undefined);
  assert.equal(get.init.headers['Content-Type'], undefined);
});

test('a 4xx body is read up to 4 KB only', async () => {
  let pulled = 0;
  const stream = new ReadableStream({
    pull(controller) {
      pulled += 1;
      controller.enqueue(new TextEncoder().encode('{"error":{"code":25},' + ' '.repeat(1000)));
      if (pulled > 10_000) controller.close();
    },
  });
  await assert.rejects(call(new Response(stream, { status: 400 })), { code: 'invalid' });
  assert.ok(pulled < 20, `stopped early (${pulled} chunks)`);
});
