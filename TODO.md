# TODO

## Before announcing

- [ ] Test with a real Clickatell account (One API SMS integration): "Check the
      account" (balance and currency), a test SMS, a scene with two allowed
      numbers, a two-way sender number, a revoked key (401), an IP
      restriction (error 7), an empty balance (402 / error 20).
- [ ] Test on a real Gladys 5.1+: install, status, the scene action and its
      outputs read by the next action, the two buttons.
- [ ] Turn on "Private vulnerability reporting" (SECURITY.md points there).
- [ ] Add the `gladys-assistant-integration` topic to publish in the store
      (after the first release: the store validator needs the GHCR image).
- [ ] Store field left out of the manifest: `keywords` (SMS, Clickatell, text,
      notification, alert).

## Decisions

- Version 0.1.0 set by hand (package.json, lock, manifest, `docker_image`)
  when leaving the template.
- Built on gladys-clicksend (approved, same author): queue, /data, cap, spare
  budget, pause, refusal, "may have left", allowed numbers fixed in the
  configuration. Differences below.
- API: Clickatell One API only (`platform.clickatell.com`, OpenAPI read on
  2026-12-03 on help.clickatell.com, the docs moved there from
  docs.clickatell.com). The older SMS REST/HTTP APIs are archived by
  Clickatell: not used. WhatsApp (also in the One API) is out of scope.
- The key goes in `Authorization` as it is (the OpenAPI `apiKey` scheme, no
  "Bearer"). Validated as 8 to 200 printable ASCII characters.
- No call (the One API has none): one cap, SMS parts only; /data entries are
  `{ wall, parts }`.
- Sender: an optional number of a two-way integration (`from_number`,
  international format, sent without "+"); empty = one-way, Clickatell picks
  the number. No alpha tag: the One API `from` is a number.
- One-way SMS not allowed in some countries (USA): said in the manifest intro,
  README and both docs (a test checks it). Errors 101, 110, 111 are per
  recipient (the next number is tried).
- One request per recipient (the One API takes up to 100 messages): a timeout
  then leaves one message uncertain, not all of them, and 207 answers never
  happen.
- "Taken" only with `messages[0].accepted === true` and no global `error`. A
  certain refusal ("not sent", the slot given back): HTTP 400, 401, 402, 404
  (the codes the OpenAPI documents for sendMessages), or an error code of the
  "Errors Table" listed in `REFUSED_CODES` (src/http.js). Errors 18 and 19
  (internal, 500/503) and any other 4xx (403, 408, 409, 413, 422…) are "may
  have left": counted, never sent again (fiche §5, lot 26).
- Error 43 (rate limit, a 400) and a 429 pause like ClickSend's 429 (60 s to
  6 h, Retry-After when given); the slot is given back (refused request).
- Error 7 (IP not approved, a 401) is not a refused key: no fingerprint, a
  lasting word in the status.
- Refused key: two 8-bit salted fingerprints (labels a and b, 1 in 65 536
  after a restart); during a run, any change of the key lifts the refusal.
- `/v1/balance` 401 is not a refusal for sending (secondary route).
- Parts: counted by the module (the One API answer does not give them).
- /data unreadable, too slow, or a save that fails: a spare budget counted in
  memory, 2 SMS parts per rolling 24 hours (fiche §5).
- Statuses name UTC times (every country), scene errors are English first.
- No `countries` (worldwide), so `gladys_version: ">=5.1.0"`.
- CI: `timeout-minutes: 30` added to both jobs of `.github/workflows/ci.yml`
  (as in gladys-clicksend).
- 2026-12-08 — Logo: permitted; no logo clause found; logo = inline SVG of the header of https://www.clickatell.com/ ; holder not readable (legal pages 404), so 'their respective owner'.

## To confirm

- [ ] The real HTTP status of a message-level refusal of a single message
      (400 with the `messages` array, as the OpenAPI says, or 202/207).
- [ ] Whether Clickatell answers 429 at all (no rate limit is published for
      the One API); error 43 is handled. A 429 is NOT documented by the One
      API: it is treated as a certain refusal (slot given back, pause), as
      HTTP says (RFC 6585), a deliberate exception to "an undocumented 4xx may
      have left". To check on a real account.
- [ ] The body of a 401: the OpenAPI gives `401 Unauthorized {}` (no body)
      while the errors table puts error 7 (IP not approved) in a 401 too. A
      401 without a readable code is taken for a refused key (as the spec
      documents it): an IP not approved sent without a body would block the
      scenes until the test button or a new key. To check on a real account.
- [ ] The answer of `/v1/balance` with a bad key (401 assumed, only 200 and
      404 are documented).
- [ ] Whether the account's maximum number of parts (error 100) is below 10 by
      default.
- [ ] How Clickatell splits a text with a GSM extended character on the
      boundary of a part (one part more may be billed than `partsOf`
      computes).

## Ideas

- A `communication` channel (send-only, `contact_schema` per user) once the
  core lets a channel refuse the system messages.
- `validityPeriod` setting (an alarm SMS arriving a day late is useless).
- Delivery reports (needs an inbound webhook, Gladys Plus).

## Next patch

- Review r2 minors (`_lots/lot27/reviews/clickatell-r2.md`): the 5xx pause test in `test/realclock.test.js:80` has a 90 s upper bound, too tight under heavy load (93.9 s seen), raise it to ~150 000 ms; `testSend` (`src/app.js:673`) says "configuration not read yet" when no number is allowed (nothing is sent).
