# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [0.1.2] - 2026-12-08

### Changed

- Cover: the official logo of Clickatell (with its trademark notice)

## [0.1.1] - 2026-12-03

### Added

- The scene action "Send an SMS (Clickatell)": a text to some or all of the
  allowed numbers, through the Clickatell One API; outputs `sent`, `not_sent`,
  `message_ids` and `truncated`.
- The buttons "Check the account" (balance, no message sent) and "Send a test
  SMS".
- Allowed numbers (international format, 10 at most): no message goes
  anywhere else; the list is read again before each request. An optional
  sender number for a two-way integration (needed where one-way SMS is not
  allowed, the USA among them).
- A cap per rolling 24 hours of billed SMS (1 to 200, 20 by default), kept in
  `/data` across a restart, with a spare budget of 2 SMS per 24 hours while
  `/data` cannot keep the count; a maximum number of parts per message (1 to
  10, the text cut beyond); GSM 7-bit or Unicode chosen per text, accents kept
  or simplified.
- No second try of a message that may have left (timeout, cut connection,
  5xx, an undocumented 4xx, an answer that does not read); one request at a
  time; a pause after a rate limit (error 43 or 429, 60 s to 6 h) or a 5xx
  (60 s, doubled, 6 h at most); a key refused for sending (401, error 1) not
  used again by a scene until it changes or a button succeeds; the error codes
  of the One API read per message.
- The "Send a test SMS" button sends to one allowed number only (the first
  one when none is typed), never to all of them, and sends nothing while the
  configuration cannot be read; an answer 4xx whose body says `accepted: true`
  counts as a message that may have left; a TLS record error (`ERR_SSL_`)
  is not taken for a failure before the send.
- Numbers masked in the logs; the key never logged nor kept in `/data`.
- `THIRD_PARTY_NOTICES.md`, shipped in the image with `LICENSE`.

[Unreleased]: https://github.com/LM1LC3N7/gladys-clickatell/compare/v0.1.2...HEAD
[0.1.2]: https://github.com/LM1LC3N7/gladys-clickatell/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/LM1LC3N7/gladys-clickatell/releases/tag/v0.1.1
