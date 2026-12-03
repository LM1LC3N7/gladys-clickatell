// -----------------------------------------------------------------------------
// The app against the SDK's fake Gladys, a scripted Clickatell One API and a virtual
// clock (each read moves it 1 µs).
// -----------------------------------------------------------------------------

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { App } from '../../src/app.js';
import { ACTIONS, API_BASE, SCENE_ACTION } from '../../src/constants.js';
import { createMemoryStore } from '../../src/store.js';
import { testClock } from './clock.js';

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const NOW = Date.parse('2026-11-14T09:00:00Z');
/** Built at run time: never a string that looks like a real key in the sources. */
export const KEY = ['Test', 'Key', '0123456789abcdef', 'SECRET'].join('-');

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

let seq = 0;
/** A One API answer (202) to a send of one message, accepted. */
export const accepted = (to = '33612345678') =>
  json(
    {
      messages: [
        {
          apiMessageId: `a8b2c3d4e5f60718${String((seq += 1)).padStart(16, '0')}`,
          accepted: true,
          to,
        },
      ],
    },
    202,
  );
/** A One API answer to a send of one message refused with error `code` (message level). */
export const rejected = (code, status = 400, to = '33612345678') =>
  json({ messages: [{ accepted: false, to, error: { code, description: 'x' } }] }, status);
/** A One API answer with a global error `code`. */
export const globalError = (code, status) =>
  json({ error: { code, description: 'Invalid or missing integration API Key' } }, status);

/** A fetch failure like undici's: `code` on the cause, or a timeout. */
export function fetchError(kind) {
  if (kind === 'timeout') {
    const err = new Error('The operation was aborted due to timeout');
    err.name = 'TimeoutError';
    return err;
  }
  const err = new TypeError('fetch failed');
  err.cause = Object.assign(new Error(kind), { code: kind });
  return err;
}

/**
 * Clickatell: `api.handler(request)` returns a Response, or a string naming a
 * failure ('timeout', 'ECONNRESET', 'ENOTFOUND'…); none = accepted.
 */
export function createApi() {
  const api = { requests: [], handler: undefined, inFlight: 0, peak: 0 };
  api.sends = () => api.requests.filter((r) => r.method === 'POST');
  api.fetch = async (url, init = {}) => {
    const u = new URL(String(url));
    const request = {
      url: String(url),
      path: `${u.pathname}${u.search}`,
      method: init.method,
      headers: init.headers ?? {},
      body: init.body ? JSON.parse(init.body) : undefined,
      init,
    };
    api.requests.push(request);
    api.inFlight += 1;
    api.peak = Math.max(api.peak, api.inFlight);
    try {
      if (u.origin !== API_BASE) return new Response('nope', { status: 404 });
      const out = api.handler ? await api.handler(request) : undefined;
      if (typeof out === 'string') throw fetchError(out);
      if (out instanceof Response) return out;
      if (request.method === 'POST') return accepted(request.body?.messages?.[0]?.to);
      return json({ balance: 12.5, currency: 'USD' });
    } finally {
      api.inFlight -= 1;
    }
  };
  return api;
}

export const BASE_CONFIG = {
  api_key: KEY,
  recipients: '+33 6 12 34 56 78, +44 7700 900123',
};
/** The numbers of BASE_CONFIG, as typed (E.164) and as Clickatell receives them. */
export const FR = '+33612345678';
export const UK = '+447700900123';
export const FR_TO = '33612345678';
export const UK_TO = '447700900123';

export async function setup({
  config = BASE_CONFIG,
  store = createMemoryStore(),
  now = NOW,
  start = true,
  handler,
  getConfig,
} = {}) {
  const gladys = createFakeGladys({ selector: 'clickatell', config });
  if (getConfig) gladys.getConfig = getConfig;
  const clock = testClock({ start: now });
  const api = createApi();
  api.handler = handler;
  const lines = [];
  const log = (...args) => lines.push(args.map(String).join(' '));
  let random = 0;
  const app = new App({
    gladys,
    logger: { info: log, warn: log, error: log, debug: log },
    now: clock.now,
    monotonic: clock.monotonic,
    timers: clock.timers,
    store,
    fetchImpl: api.fetch,
    random: (n) => String((random += 1)).padStart(n * 2, 'a'),
  });
  gladys.onSceneAction(SCENE_ACTION, (fields) => app.sceneSend(fields));
  gladys.onAction(ACTIONS.TEST, (fields) => app.testSend(fields));
  gladys.onAction(ACTIONS.CHECK, () => app.checkAccount());
  gladys.onConfigUpdated((c) => app.configUpdated(c));
  gladys.on('connected', () => app.connected());
  const wait = async (ms) => {
    await clock.advance(ms);
    await app.idle();
  };
  if (start) {
    await gladys.connect();
    await wait(0);
  }
  /** The scene action, as Gladys runs it: resolves the ack. */
  const scene = (fields) => gladys.fake.sceneAction(SCENE_ACTION, fields);
  return { app, gladys, clock, store, api, wait, lines, scene };
}

/** Everything the module wrote outside the API: logs, statuses, /data. */
export function leaked({ lines, gladys, store }) {
  return [
    ...lines,
    JSON.stringify(gladys.fake.connectionStatuses),
    JSON.stringify(store.data ?? {}),
  ].join('\n');
}
