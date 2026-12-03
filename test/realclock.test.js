// -----------------------------------------------------------------------------
// The real clock (performance.now, setTimeout) sped up, and a real local HTTP
// server standing for Clickatell: the pause after a 5xx lasts 60 s, the daily
// cap frees a slot 24 hours after the send, never sooner; nothing leaves
// after stop. Wide margins: a timer is late under load, never early.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { App } from '../src/app.js';
import { API_BASE } from '../src/constants.js';
import { createMemoryStore } from '../src/store.js';
import { realClock } from './helpers/clock.js';

async function bench(t, { speed, status = () => 202, config }) {
  const clock = realClock({ speed });
  const requests = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      requests.push({ at: clock.monotonic(), ua: req.headers['user-agent'], body });
      const code = status(requests.length);
      res.writeHead(code, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify(
          code === 202 ? { messages: [{ apiMessageId: 'abcdef0123456789', accepted: true }] } : {},
        ),
      );
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const gladys = createFakeGladys({ selector: 'clickatell', config });
  const app = new App({
    gladys,
    logger: { info() {}, warn() {}, error() {}, debug() {} },
    now: clock.now,
    monotonic: clock.monotonic,
    timers: clock.timers,
    store: createMemoryStore(),
    fetchImpl: (url, init) => fetch(String(url).replace(API_BASE, base), init),
  });
  gladys.on('connected', () => app.connected());
  t.after(async () => {
    await app.stop();
    clock.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  await gladys.connect();
  await app.idle();
  return { app, clock, requests };
}

/** Tries a send every `step` simulated ms until one is accepted; resolves its time. */
async function firstAccepted({ app, clock }, step, limit) {
  const start = clock.monotonic();
  while (clock.monotonic() - start < limit) {
    const at = clock.monotonic();
    const out = await app.send({ text: 'x', budget: 55_000 * clock.speed }).catch(() => undefined);
    if (out?.accepted) return at;
    await clock.sleep(step);
  }
  throw new Error('never accepted');
}

test('real clock: the pause after a 5xx lasts 60 s, never less', async (t) => {
  const b = await bench(t, {
    speed: 100,
    status: (n) => (n === 1 ? 503 : 202),
    config: { api_key: ['Test', 'Key', '0123456789'].join('-'), recipients: '+33612345678' },
  });
  await b.app.send({ text: 'x', budget: 55_000 * b.clock.speed });
  assert.equal(b.requests.length, 1, 'the first send went');
  const failedAt = b.requests[0].at;
  const at = await firstAccepted(b, 2_000, 200_000);
  const gap = at - failedAt;
  assert.ok(gap >= 60_000 && gap <= 90_000, `pause of ${Math.round(gap)} ms`);
  assert.equal(b.requests.length, 2, 'no request during the pause');
  assert.match(b.requests[0].ua, /^gladys-clickatell\//);
});

test('real clock: the daily cap frees a slot 24 hours after the send; nothing after stop', async (t) => {
  const b = await bench(t, {
    speed: 9600,
    config: {
      api_key: ['Test', 'Key', '0123456789'].join('-'),
      recipients: '+33612345678',
      max_sms_per_day: 1,
    },
  });
  // A budget of 55 REAL seconds (the clock is sped up 9600 times): a smaller
  // one would refuse the send for "time" when the machine is busy.
  const budget = 55_000 * b.clock.speed;
  const first = await b.app.send({ text: 'x', budget });
  assert.equal(first.accepted, 1, `the first send went (${[...first.reasons]})`);
  assert.equal(b.requests.length, 1);
  // The cap counts a send from its reservation, before its request leaves: the
  // gap is measured between the two reservations, never from the server's
  // receipt times (they carry the request latencies, sped up 9600 times).
  const reserved = b.app.sends[0].mono;
  const tries = [];
  const start = b.clock.monotonic();
  while (b.clock.monotonic() - start < 3 * 24 * 60 * 60_000) {
    const out = await b.app.send({ text: 'x', budget });
    tries.push({ accepted: out.accepted, reasons: [...out.reasons] });
    if (out.accepted) break;
    await b.clock.sleep(24 * 60_000);
  }
  const last = tries.at(-1);
  assert.equal(last.accepted, 1, 'a slot was freed');
  assert.equal(b.requests.length, 2);
  for (const refused of tries.slice(0, -1)) {
    assert.deepEqual(refused.reasons, ['cap'], 'refused by the cap, not for another reason');
  }
  const gap = b.app.sends.at(-1).mono - reserved;
  assert.ok(gap >= 24 * 60 * 60_000, `slot freed after ${Math.round(gap / 60_000)} min`);
  // Upper bound: the attempts are 24 simulated minutes apart, and a late timer
  // (a busy machine) adds to each; 48 h leaves 150 ms of lateness per step.
  assert.ok(gap <= 48 * 60 * 60_000, `slot freed after ${Math.round(gap / 60_000)} min`);
  await b.app.stop();
  const timers = b.clock.timersSet;
  await b.clock.sleep(2 * 24 * 60 * 60_000);
  assert.equal(b.requests.length, 2, 'no request after stop');
  assert.equal(b.clock.timersSet, timers, 'no timer after stop');
});
