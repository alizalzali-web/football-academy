# PitchPro backend milestones

Development started December 25, 2026. Each delivery is scheduled five days after the previous one, using Beirut dates. Each milestone gets its own pull request to [GitHub](https://github.com/alizalzali-web/football-academy) and is published after its checks pass.

| Level | GitHub delivery | Scope | Acceptance evidence |
| --- | --- | --- | --- |
| 1 · Database foundation | December 25, 2026 | ASP.NET Core and EF Core on .NET 10, SQL Server development setup, the first migration, five role definitions, and the academy tables needed to scope access. | Apply the migration to a fresh SQL Server database. Verify the five roles, unique identities, roster constraints, and health endpoints. |
| 2 · Login and sessions | December 30, 2026 | ASP.NET Core Identity sign-in, sign-out, a short-lived JWT, refresh-cookie rotation and revocation, antiforgery, and the current-user endpoint. Provision five fictional development accounts through local configuration. | Sign in as each role. Verify invalid credentials, expired sessions, refresh rotation, logout, and rejection of unauthenticated requests. |
| 3 · Permissions and integration | January 4, 2027 | Role and record-level permissions for administrator, coach, player, guardian, and finance. Connect the React sign-in to the API and exercise the first protected database reads. | Verify coach access to assigned teams, player access to self, guardian access to linked children, and finance access to billing views. Verify that forbidden routes, unrelated records, and private fields stay protected. |

[Installation](INSTALLATION.md) · [Database design](DATABASE_DESIGN.md) · [Authentication](AUTHENTICATION.md) · [Frontend API contract](FRONTEND_API_CONTRACT.md)

Scheduling, attendance, performance, matches, finance transactions, and reporting still need their full backend workflows in subsequent course milestones. The existing browser demo remains available during this rollout.
