# Frontend API contract

The frontend has two explicit data sources. `demo` operates on fictional local records. `api` uses Axios and expects an ASP.NET Core service. Configure `VITE_DATA_MODE=api` and set `VITE_API_BASE_URL` to the API prefix, `/api/v1` by default. Connection and API errors surface in the UI in API mode.

## Connection and session

The sign-in routes below are implemented in milestone 2 for same-origin HTTPS. The workspace and notifications routes describe the planned application API. [Authentication and sessions](AUTHENTICATION.md)

- `GET /auth/antiforgery` returns `{ requestToken }` and sets the matching cookie. The client sends the token as `X-CSRF-TOKEN` on authentication writes.
- `POST /auth/login` accepts `{ email, password }`. Login and `POST /auth/refresh` return `{ accessToken }` and set or rotate the refresh cookie. `POST /auth/logout` clears the session.
- `GET /me` returns the `Session` DTO. Workspace requests send the access token as a bearer token. The client holds it in memory and can retry a `401` once after refreshing.
- `GET /workspace` is the scoped projection the current frontend uses. Its response matches `Workspace` in `client/src/data/types.ts`. The server must filter records and fields before returning them. This initial loader can move to paginated feature endpoints as the API grows.
- `GET /notifications` returns `Notice[]`. `PUT /notifications/{id}/read-status` accepts `{ read: true }`.

## Writes and validation

`client/src/data/remote.ts` maps typed `Command` payloads to resource endpoints. The adapter uses `POST` for creates and explicit actions and `PUT` for replacements. Dates use ISO 8601. Workspace monetary values use integer minor units. Invoice and payment writes send decimal strings. Each payment write includes a stable `requestId` for identical retries.

Use Problem Details with a safe `detail` and optional field-level `errors`. The client invalidates the workspace and notification queries after a successful change. The service must recheck resource permissions independently of visible routes and enforce historical eligibility, booking conflicts, balance constraints, and idempotency. The exact HTTP contracts will be verified during the API milestone.
