# Authentication and sessions

PitchPro uses ASP.NET Core Identity to verify passwords for the five academy roles. The API issues tokens for its own frontend. Users receive one database-backed role. The API checks the current role, enabled account and session state on each authenticated request.

| Request | Authentication and result |
| --- | --- |
| `GET /api/v1/auth/antiforgery` | Over HTTPS, returns `{ "requestToken": "..." }` and sets an antiforgery cookie. |
| `POST /api/v1/auth/login` | Requires the antiforgery cookie, matching `X-CSRF-TOKEN` header, and `{ "email": "...", "password": "..." }`. Returns `{ "accessToken": "..." }` and a refresh cookie. Invalid credentials return `401`. |
| `POST /api/v1/auth/refresh` | Requires the antiforgery pair and a valid refresh cookie. Consumes the old credential and returns a new access token and refresh cookie. |
| `GET /api/v1/me` | Requires `Authorization: Bearer <access-token>`. Returns the signed-in account's ID, name, email and role, plus linked player or coach IDs when applicable. An invalid or missing session returns `401`. |
| `POST /api/v1/auth/logout` | Requires the antiforgery pair. Revokes the session, clears the refresh cookie, and returns `204`. |

The access token lasts five minutes. The browser holds it in memory. The refresh cookie lasts up to seven days from sign-in and is `Secure`, `HttpOnly`, `SameSite=Strict`, and scoped to `/api/v1/auth`. Refreshing keeps the original session expiry. SQL Server stores hashes of the refresh credentials. A replay revokes that session and invalidates the bearer tokens it issued. Invalid antiforgery tokens return `400`. Login uses per-IP rate limiting and Identity account lockout.

`Authentication:SigningKey` must contain a Base64-encoded 32-byte key supplied only through local user secrets or secure deployment configuration. Configure `Authentication:Issuer` and `Authentication:Audience` for each deployment. Deployment instances that serve the same origin must share the configured signing key, SQL Server database and protected ASP.NET Core Data Protection key ring. This phase uses same-origin HTTPS for browser requests.

Milestone 3 covers record-level permissions and connecting React to protected workspace data. [Frontend contract](FRONTEND_API_CONTRACT.md) · [Local setup and fictional accounts](INSTALLATION.md)
