# Clickatell for Gladys Assistant

**Unofficial**, not affiliated with Clickatell. Never tested with a real Clickatell account yet: the API
format comes from the official OpenAPI description of the Clickatell "One API" and its table of status
codes and errors (read on 2026-12-03); the tests run against a fake server built from them.

A Gladys Assistant external integration that sends SMS from your scenes through your own
[Clickatell](https://www.clickatell.com/) account (One API), paid from your Clickatell balance. Send
only: nothing is received.

- A scene action, "Send an SMS (Clickatell)": a text, some of the allowed numbers (or all), and the
  outputs `sent`, `not_sent`, `message_ids`, `truncated`.
- Two buttons: "Check the account" (no message) and "Send a test SMS".
- Messages only to the numbers listed in the configuration (international format, 10 at most), read
  again before each request.
- No message at any other time. A cap per rolling 24 hours of billed SMS (1 to 200), kept across a
  restart while `/data` reads and writes (otherwise 2 SMS per 24 hours at most); never a second try of
  a message that may have left; one request at a time; a pause after a rate limit or a 5xx; a key
  refused for sending not used again by a scene.
- One-way SMS is not allowed in some countries (the USA among them): there, Clickatell needs a two-way
  integration with its own number (optional "Sender number" setting).
- Numbers masked in the logs; GSM 7-bit or Unicode chosen per text, with an optional "simplify accents"
  mode and a maximum number of parts per message.

API: `https://platform.clickatell.com/v1/message` and `/v1/balance` (the API key in the
`Authorization` header), documented on
[help.clickatell.com](https://help.clickatell.com/developers-api-reference/reference/one-api).

Guides: [English](docs/en.md) · [Français](docs/fr.md).

## Development

```bash
npm install
npm test                 # node --test, virtual clock and a scripted API
npm run lint && npm run format:check
node scripts/mutants.mjs # mutation check of the guards (use memcap)
```

Requires Gladys 5.1.0 or later. Licence: Apache-2.0 (`LICENSE`); notices in `THIRD_PARTY_NOTICES.md`.

Clickatell and its logo are trademarks of their respective owner. This integration is unofficial and is not affiliated with, endorsed or sponsored by their respective owner.
