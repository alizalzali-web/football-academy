# Project progress

## Approved proposal

The proposal and technical plan were approved. The frontend submission is on GitHub. Backend development follows the three delivery levels below.

## Frontend milestone

- React, TypeScript, Vite, Tailwind CSS, and shadcn-style UI primitives support a responsive workspace, forms, calendar, tables, dialogs, and light and dark themes.
- The browser demo includes five roles and fictional data for players, guardians, teams, coaches, facilities, training, attendance, evaluations, goals, matches, membership, payments, announcements, reports, and audit activity.
- An Axios adapter and typed request shapes support future API integration. The demo and API modes use separate data sources.
- The frontend and project documentation are published in this repository.

## Verification

- `npm run build` and `npm run lint` completed successfully. Rollup reported two annotation-placement warnings inside the Zod dependency.
- `npm run test` passed five Vitest cases. `npm run test:e2e` passed eight Playwright cases, covering role-based navigation, player registration and persistence, overlapping bookings, attendance, evaluations, partial payments, mobile keyboard navigation, and the Barça agenda.
- The built app rendered the administrator dashboard and all thirteen other administrator screens in a browser. The dashboard was reviewed in light and dark mode at desktop and mobile widths.
- `npm audit --omit=dev` reported zero runtime dependency vulnerabilities at verification time.

The frontend demo uses fictional browser records with local persistence.

## Backend level 1

- Created the ASP.NET Core solution and configured EF Core for SQL Server. The first migration defines Identity and the five roles, academy settings, player and staff profiles, team assignments, and roster history.
- Added database readiness checks, a SQL Server development container, setup documentation, and four integration tests for the first migration and its constraints.
- Verified against SQL Server 2022 in WSL. The first migration applied cleanly, a second update found no pending migrations, all four xUnit tests passed, and both API health endpoints returned 200. The Release build reported zero warnings and errors.
- See [Backend milestones](BACKEND_MILESTONES.md) for the delivery dates, login and sessions, and role and record-level permissions.

## Backend level 2

- Added sign-in, sign-out, short-lived access tokens, refresh rotation with replay revocation, antiforgery, and the current-user API. Added a Development command to provision the five fictional accounts.
- Applied the session migration to SQL Server and verified that running the account seed twice succeeds. All 13 SQL Server integration tests passed, including successful sign-in for every role, expired credentials, antiforgery enforcement, concurrent refresh and logout revocation.
- The next milestone adds record-level access checks and connects React to the protected workspace. [Authentication and sessions](AUTHENTICATION.md)
