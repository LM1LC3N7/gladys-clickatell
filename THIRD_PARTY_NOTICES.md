# Third-party notices

This integration is licensed under the Apache License 2.0 (see `LICENSE`). Its
code is its own: no third-party code is copied or ported.

## Clickatell One API

At run time the integration calls the Clickatell One API:
`https://platform.clickatell.com/v1/message` to send an SMS and
`https://platform.clickatell.com/v1/balance` to read the balance, with the API
key of an integration of the user's own Clickatell account. The request and
answer formats come from the official OpenAPI description of the One API
(`https://help.clickatell.com/developers-api-reference/reference/one-api.md`)
and from its "Status Codes & Errors" page, read on 2026-12-03 to learn the
field names and the error codes only; nothing of either is shipped in this
repository nor in the Docker image. Using the API is subject to the Clickatell
terms of the user's account. "Clickatell" is a name of its owner, used here
only to say which service is called.

## Runtime dependency

- `@gladysassistant/integration-sdk` (Apache-2.0), the Gladys SDK.

Clickatell and its logo are trademarks of their respective owner. This integration is unofficial and is not affiliated with, endorsed or sponsored by their respective owner.
