# PitchPro Technical Implementation Plan

*Phase 1 | Proposed design | Implementation begins after explicit proposal approval*

**Goal** Deliver a demonstrable single-academy management system covering registration, coaching, scheduling, family access, and manual membership billing.

**Architecture** A React client calls one ASP.NET Core REST API. Application services coordinate authorization and business rules, and EF Core persists the results in SQL Server. Player assignments and event rosters provide the historical context for reports.

**Specifications** The course brief defines the feature and business-rule requirements. The [project proposal](PROJECT_PROPOSAL.md) gives the submission scope and milestones.

## 1. Design assumptions and constraints

| Decision | Proposed baseline |
| --- | --- |
| Academy settings | One academy. Configure its name, IANA time zone, currency, and an age-eligibility reference date for each team’s season. Confirm the calendar and currency with the instructor or academy representative before finalizing seed data. |
| Age and eligibility | Calculate displayed age on the current date in the academy’s time zone. For eligibility, use full years on the team’s configured reference date and inclusive minimum and maximum ages. For example, an U12 team can accept ages 10–11 on its cutoff date. Store the date and rule with the team season. Use current age for the under-18 guardian rule. |
| Accounts and roles | An administrator provisions accounts and assigns one of five roles per account for the course release. A player or guardian profile may exist before account provisioning. One guardian profile can link to multiple players. Additional coaching authority would be an explicit backend policy with an audit event. |
| Participation history | Model primary roster membership as a dated interval. An administrator transfers or archives players effective at the transaction time. Preserve earlier attendance and match eligibility. New participation ends when the roster assignment ends. |
| Dates and money | Store instants in UTC and civil dates such as DOB, cutoff, invoice due date, and billing period separately. Convert at the UI and reporting boundaries. Use SQL `decimal(18,2)`, C# `decimal`, and decimal strings in financial write DTOs. Use a single academy currency with two decimal places in the course release. |
| Course scope | Use React, ASP.NET Core Web API, and a relational database over REST. Implement all essential modules before optional enhancements. Record real local Git milestones after approval. A remote push requires the repository URL and explicit authorization. |

## 2. Architecture and permission model

```mermaid
flowchart LR
    U[Academy users] --> W[React and TypeScript browser client]
    W -->|HTTPS REST and JSON| A[ASP.NET Core Web API]
    A --> I[Identity and resource authorization]
    A --> S[Application services and DTO validation]
    S --> D[Domain rules]
    S --> E[EF Core and SQL Server provider]
    I --> E
    E --> DB[(SQL Server)]
    A --> L[Structured operational logs]
    S --> F[Private image storage]
```

### Project layout after approval

| Location | Responsibility |
| --- | --- |
| `src/PitchPro.Api/` | Controllers, composition root, Identity and JWT configuration, authorization handlers, Problem Details, rate limits, OpenAPI, and middleware. |
| `src/PitchPro.Application/` | Feature services, DTOs, validators, scoped queries, report projections, and transaction coordination. |
| `src/PitchPro.Domain/` | Domain entities, statuses, and calculations for eligibility, attendance, results, and balances. |
| `src/PitchPro.Infrastructure/` | EF Core `DbContext`, entity mappings, SQL Server migrations and locking, Identity stores, development seed routines, and private file storage. |
| `tests/PitchPro.Tests/` | xUnit domain tests and API integration tests against an isolated SQL Server database. |
| `client/src/` and `client/e2e/` | `app/` for providers, layout, and routing. `features/` for screens, API calls, form schemas, and feature tests. `components/` for shared UI. `lib/` for the HTTP client and shared utilities. `e2e/` for Playwright workflows. |

`Domain` has no project dependencies. `Application` depends on `Domain`. `Infrastructure` supplies the application’s persistence and storage interfaces, and `Api` wires the projects together. Prefer feature services and composed EF queries over a generic repository layer. Use asynchronous I/O, cancellation tokens, projected DTOs, and centralized exceptions and structured logging. Keep audit records separate from operational logs.

### Use cases

```mermaid
flowchart LR
    Admin[Administrator] --> R([Register player and assign team])
    Admin --> A([Manage academy and review audits])
    Coach[Coach] --> T([Schedule training and record attendance])
    Coach --> M([Evaluate players and manage match participation])
    Player[Player] --> P([View own calendar and progress])
    Guardian[Parent or guardian] --> G([View linked child and fees])
    Finance[Finance officer] --> F([Issue invoice and record payment])
    Finance --> Q([Review revenue and balances])
```

| Role | Data access and actions |
| --- | --- |
| Administrator | Academy-wide management, protected profile fields, audit access, academy settings, all reports, and authorized finance corrections. |
| Coach | Manage events and sporting records for currently assigned teams. View approved sporting history for current players and historical team-level reports for assigned teams. Limit personal fields to coaching needs. Gate emergency contact access separately and audit it. |
| Player | Read personal schedules, attendance, evaluations, appearances, and permitted announcements. Edit permitted account profile fields and change own password. |
| Guardian | Read approved fields, schedules, sporting progress, invoices, and payments for linked children. Recheck active links on every query, including print and export. |
| Finance officer | Manage plans, memberships, invoices, and payments. Read the identifying fields necessary for billing and academy-level finance metrics. |

Apply role checks at the endpoint and resource checks in commands and read queries. Apply the same scope to pagination counts, aggregates, calendars, notifications, exports, print views, and media. Return `403` for a forbidden operation and `404` for objects outside the caller’s visible scope when existence should remain private. Use explicit field allowlists for DTOs. [ASP.NET Core resource-based authorization](https://learn.microsoft.com/en-us/aspnet/core/security/authorization/resourcebased?view=aspnetcore-10.0)

## 3. Preliminary relational database design

The two views below share `APP_USER`, `PLAYER`, and `TEAM`. Identity also supplies its standard claim and role tables. Table and field names are provisional. Relationships to audit actors and routine creator fields are summarized in the data dictionary to keep the diagrams readable.

### Academy, calendar, and sporting records

```mermaid
erDiagram
    APP_USER ||--|| USER_ROLE : has
    APP_ROLE ||--o{ USER_ROLE : assigns
    APP_USER |o--o| PLAYER : signs_in_as
    APP_USER |o--o| GUARDIAN : signs_in_as
    APP_USER |o--o| COACH : signs_in_as
    PLAYER ||--o{ PLAYER_GUARDIAN : has
    GUARDIAN ||--o{ PLAYER_GUARDIAN : links_to
    TEAM ||--o{ TEAM_PLAYER : enrolls
    PLAYER ||--o{ TEAM_PLAYER : joins
    TEAM ||--o{ TEAM_COACH : assigns
    COACH ||--o{ TEAM_COACH : serves
    TEAM |o--o{ SCHEDULE_EVENT : reserves
    FACILITY |o--o{ SCHEDULE_EVENT : hosts
    FACILITY ||--o{ FACILITY_HOURS : opens
    SCHEDULE_EVENT ||--o{ EVENT_COACH : reserves
    COACH ||--o{ EVENT_COACH : attends
    SCHEDULE_EVENT ||--o| TRAINING_SESSION : describes
    SCHEDULE_EVENT ||--o| MATCH : describes
    OPPONENT ||--o{ MATCH : plays
    SCHEDULE_EVENT ||--o{ EVENT_ROSTER : freezes
    TEAM_PLAYER ||--o{ EVENT_ROSTER : derives_from
    TRAINING_SESSION ||--o{ ATTENDANCE : records
    EVENT_ROSTER ||--o| ATTENDANCE : qualifies
    MATCH ||--o{ DRAFT_MATCH_LINEUP : prepares
    PLAYER ||--o{ DRAFT_MATCH_LINEUP : considered_for
    MATCH ||--o{ MATCH_LINEUP : lists
    EVENT_ROSTER ||--o| MATCH_LINEUP : qualifies
    MATCH_LINEUP ||--o| MATCH_PLAYER_STAT : records
    TEAM_PLAYER ||--o{ PERFORMANCE_EVALUATION : provides_context
    COACH ||--o{ PERFORMANCE_EVALUATION : authors
    PLAYER ||--o{ DEVELOPMENT_GOAL : pursues
    COACH ||--o{ DEVELOPMENT_GOAL : sets
```

### Finance, messaging, and identity operations

```mermaid
erDiagram
    PLAYER ||--o{ PLAYER_MEMBERSHIP : holds
    MEMBERSHIP_PLAN ||--o{ PLAYER_MEMBERSHIP : defines
    PLAYER_MEMBERSHIP ||--o{ INVOICE : bills
    INVOICE ||--o{ PAYMENT : settles
    PAYMENT ||--o| PAYMENT_REVERSAL : reverses
    APP_USER ||--o{ ANNOUNCEMENT : authors
    TEAM |o--o{ ANNOUNCEMENT : targets
    APP_ROLE |o--o{ ANNOUNCEMENT : targets
    ANNOUNCEMENT |o--o{ NOTIFICATION : generates
    APP_USER ||--o{ NOTIFICATION : receives
    APP_USER ||--o{ AUTH_SESSION : opens
    AUTH_SESSION ||--|{ REFRESH_TOKEN : rotates
    APP_USER ||--o{ AUDIT_LOG : acts
```

### Keys, required fields, and constraints

`PK` means primary key, `FK` means foreign key, and `UQ` means unique. Fields listed are required unless marked optional. Unnamed surrogate keys use `Id`. Identity profiles use optional unique account FKs, one per profile type.

| Records | Fields and integrity checks |
| --- | --- |
| `AppUser`, `AppRole`, `UserRole` | Use Identity keys and a unique index on normalized email. `UserRole` uses `UserId` as its PK and FK, with `RoleId` as an FK. Provision the account and role together. `AppUser` records whether the account is active. |
| `Player`, `Guardian`, `PlayerGuardian` | Player `Id` PK, registration number UQ, name, DOB, nationality, registration date, and status. Optional account FK, profile picture key, contact details, preferred position and foot, height and weight, emergency contact, and archive timestamp. Guardian `Id` PK, name, contact information, and optional account FK. Link PK `(PlayerId, GuardianId)`, both FKs, with relationship and optional revocation timestamp. Team, jersey number, and membership status come from their associated records. |
| `Coach`, `Team`, `TeamPlayer`, `TeamCoach` | Coach `Id` PK, name, contact, experience, employment status, optional account FK, qualifications and specializations. Team `Id` PK, season label, name, category, cutoff, age bounds, capacity, status, and optional logo. `TeamPlayer` stores team and player FKs, start time, optional end time, and optional jersey number. Filtered UQ indexes give one open assignment per player and one open assigned number per team. `TeamCoach` stores team and coach FKs, head or assistant designation, start and optional end. Filtered UQ indexes give one open pairing and at most one open head coach per team. Active teams require a head coach in the service. |
| `Facility`, `FacilityHours`, `ScheduleEvent`, `EventCoach` | Facility has type, capacity, and operational status. Opening hours use PK `(FacilityId, Weekday, OpensAt)` and a required local closing time, with split intervals for overnight hours. `ScheduleEvent` owns start, end, status, and type. Team and facility FKs are optional in the base table. Training requires a team, bookable facility, and lead coach. A match requires a team and a facility or an external venue. Standalone facility bookings and maintenance holds require a facility and allow no team or coach. `EventCoach` PK `(EventId, CoachId)` uses FKs with a staff designation. Check `EndUtc > StartUtc`. |
| `TrainingSession`, `EventRoster`, `Attendance` | Training shares the `EventId` PK/FK and stores objectives and optional notes. `EventRoster` uses PK `(EventId, PlayerId)` with event and player FKs and a dated team-assignment reference. A composite FK to `(TeamPlayer.Id, PlayerId)` verifies the assignment belongs to the player. Store the jersey number as an optional snapshot. Attendance uses PK `(SessionId, PlayerId)`, links to the session and corresponding `EventRoster`, and permits Present, Absent, Late, Excused, or Injured. Store marker, time, and optional notes. |
| `PerformanceEvaluation`, `DevelopmentGoal` | Evaluation links to the dated roster assignment and authoring coach. Store the evaluation date and ratings for passing, shooting, dribbling, ball control, speed, stamina, defending, tactical awareness, teamwork, and discipline. Check each score is 1–10 in SQL. Capture feedback, strengths, and improvement areas. Goals link to a player and authoring coach, with target, status, optional linked evaluation, and optional target date. |
| `Opponent`, `Match`, `DraftMatchLineup`, `MatchLineup`, `MatchPlayerStat` | Match uses `EventId` as PK/FK and requires opponent FK, home or away, and friendly or competitive type. Venue text, formation, notes, score, and actual duration are optional before finalization. Both lineup tables use PK `(MatchId, PlayerId)`, a match FK, starter or substitute designation, and an optional position. Draft entries reference players, and final entries reference the match’s `EventRoster`. Each statistics row references one final lineup row and records appearance, goals, assists, yellow cards, red cards, and minutes played. Check nonnegative scores and stats. Finalization checks that minute totals per player fit the actual match duration and that appeared players have valid lineup entries. |
| `MembershipPlan`, `PlayerMembership`, `Invoice` | Plan stores frequency, price, and active status. Membership stores player and plan FKs, effective date and optional end date, with no overlapping periods per player. Invoice references membership and stores period, due date, base charge, discount, currency snapshot, unique invoice number, state, and issue timestamp. UQ `(PlayerMembershipId, PeriodStart)` prevents duplicate billing. Check `0 ≤ Discount ≤ BaseCharge` and period end after start. Lock issued monetary terms. |
| `Payment`, `PaymentReversal` | Payment requires invoice FK, positive amount, receipt number UQ, cash or manual bank transfer, actor, receipt timestamp, and client request ID. Bank reference is optional. UQ `(InvoiceId, ClientRequestId)` supports retries. A reversal uses the original `PaymentId` as PK/FK and stores actor, time, and reason. Paid amounts stay intact for reconciliation. |
| `Announcement`, `Notification` | Announcement requires author, title, body, target kind, and publication state. Team or role FK is populated according to target kind. Notification requires recipient, deduplication key, type, creation time, and safe link metadata. It may reference an announcement and has an optional read time. UQ `(RecipientId, DeduplicationKey)` makes retries safe. |
| `AuthSession`, `RefreshToken`, `AuditLog`, `AcademySettings` | Session stores user FK, expiry, and optional revocation time. Refresh token stores session FK, hash UQ, issue and expiry times, optional consumption and replacement references, and a filtered UQ for at most one unconsumed credential per session. Audit stores actor FK, action, entity kind and identifier, UTC timestamp, correlation ID, and a minimal approved change summary. Settings uses one row with academy name, time zone, and currency. |

**Queries and lifecycle.** Index player search keys and registration dates, reverse guardian links `(GuardianId, PlayerId)`, roster lookups `(TeamId, StartUtc, EndUtc)`, schedule windows `(TeamId, StartUtc)` and `(FacilityId, StartUtc)`, and assignments `(CoachId, EventId)`. Add evaluation history, invoice due-date, payment-date, unread notification, and audit timestamp indexes. Verify query plans with representative data before adding further indexes. Add SQL `rowversion` to edited aggregates where lost updates matter and expose a version in their write DTOs. Retain roster rows, snapshots, and financial records. Use restricted deletion for historical FKs. Archive players, retire facilities and plans, and deactivate users. Limit ordinary deletion to unneeded nonfinancial drafts and staging files. Profile photos and team logos use generated or licensed assets and protected file access where appropriate. Rehearse EF Core Code First migrations from an empty database. [EF Core SQL Server provider](https://learn.microsoft.com/en-us/ef/core/providers/sql-server/)

## 4. Rules and transactional workflows

### Business-rule traceability

| Brief rules | Enforcement and verification |
| --- | --- |
| 1–4 | Identity provisioning, email and registration UQ indexes, DOB validation against academy date. Test invalid dates, duplicate identifiers, and attempted access without a role. |
| 5–6 | Registration and link changes enforce an active guardian for every minor in the same transaction. Test shared guardians and attempted removal of the last link for a minor. |
| 7–11 | Roster service and filtered indexes enforce one active primary assignment, age eligibility, capacity, and jersey uniqueness. An administrator policy protects transfers. Test exact cutoff boundaries, the last seat, duplicate numbers, and non-administrator transfer requests. |
| 12–14 | Scope coach commands to assignments. Validate reservation windows and check conflicts for team, coach, and facility across all event types. Test simultaneous bookings, maintenance, and adjoining time slots. |
| 15–16 | Match training attendance eligibility to the frozen event roster and enforce a unique session/player record. Test a non-roster player and retry an identical bulk submission. |
| 17–18 | Validate all ten scores and the coach’s current authority over the player. Test scores 0, 1, 10, and 11 and an unassigned coach. |
| 19–21 | Constrain lineup entries to eligible players and validate match scores and per-player statistics. Test a duplicate player, an ineligible player, and negative values. |
| 22–26 | Check plan, invoice, and payment values in the API and SQL. Serialize writes to each invoice and use reversal records. Test overpayment, concurrent partial payments, zero-fee plans, request retries, and balance reopening on reversal. |
| 27–29 | Exclude archived players from new participation and scope private reads to the player or active guardian links. Test direct record IDs, media, lists, print views, and exports. |
| 30–32 | Commit audit records with sensitive writes, exclude cancelled sessions from attendance metrics, and compute dashboards from SQL projections. Reconcile representative reports and verify rollback leaves neither the write nor its audit event. |
| 33–35 | Enforce endpoint and object policies before serving data, constrain values and references in SQL, and retain dated assignments and frozen event rosters. Test transfer and archive effects across past and future events. |

### Scheduling, roster, and attendance

- All reserve, reschedule, cancel, and maintenance operations use the same schedule service. Use UTC half-open windows `[start, end)`. An overlap exists when the existing start is earlier than the requested end and the requested start is earlier than the existing end. Qualifying reservations include scheduled and completed events. Cancelled events release their slots. Facility bookings require published opening hours and a bookable facility. Planned maintenance holds pass through the same conflict check. Require rescheduling or cancellation before a change to facility hours invalidates booked future events. For a repeated local hour during a time change, require the user to pick the intended offset. Reject nonexistent local times.
- For scheduling, take transaction-owned SQL Server locks for all affected team, coach, and facility IDs in a consistent order. An edit locks the union of previous and requested resources, re-reads the event, and rejects a stale version. Validate coach assignments and facility status while locked. After checking overlaps, persist and commit together. Other aggregate rules follow the same pattern for player/team capacity, invoice balance, and session rotation. Roll back on lock timeout or deadlock. Return a retryable temporary error for lock contention and `409` for a confirmed conflict. [SQL Server transaction-owned application locks](https://learn.microsoft.com/en-us/sql/relational-databases/system-stored-procedures/sp-getapplock-transact-sql)
- A transfer closes the old assignment and opens the new one under player and affected-team locks. Check capacity, cutoff eligibility, and jersey availability inside the transaction. Archiving ends current assignments and excludes the player from new activities. Removal of a coach assignment or retirement of a facility requires affected future events to be reassigned or cancelled first.
- Use the event start to determine the dated roster. Freeze eligible players and their roster references when opening attendance or finalizing match participation at or after event start. Provisional lineups before kickoff draw from currently eligible assignments for the effective event date and are revalidated at finalization. Keep the draft entries separate until the event roster is frozen, then convert them atomically. If a transfer or archive invalidates a draft entry, surface it for correction before finalization. Completed historical records keep their original team links. For a jersey change, start a new assignment interval so snapshots opened after the event still obtain the number in use at event start. Use the affected team/event locks during finalization and roster changes so concurrent writes cannot disagree about eligibility.
- Bulk attendance takes a session version and atomically upserts one mark per eligible player. Return the existing result when a retry already matches the saved state. Reject a stale version that would change it. Advance the session version when its attendance changes. Finalization requires each eligible player to have a status. Editing an already finalized record uses a version check and an audited correction. Cancelled or unfinished sessions are excluded from published rates.

```mermaid
flowchart TD
    S[Coach submits training slot] --> A{Authorized for team and form valid}
    A -->|No| E[Return scoped validation or access error]
    A -->|Yes| L[Lock affected team coach and facility]
    L --> O{Overlapping booking}
    O -->|Yes| C[Return booking conflict]
    O -->|No| T[Commit session]
    T --> R[Freeze eligible roster at attendance opening]
    R --> M[Save and finalize attendance]
    M --> D[Calculate attendance from completed sessions]
```

### Finance and corrections

- Generate one invoice per billing-period start. Anchor monthly, quarterly, and annual periods to the membership start date and clamp to the last day of shorter months using the original anchor day. Handle first-period discounts explicitly. Copy the price, applied discount, and currency at issuance. Compute `invoice total = base charge − discount` and `balance = invoice total − sum of unreversed payments`. Derive paid, partially paid, or unpaid from the totals. A positive balance past its due date carries an overdue flag based on the academy time zone, including partially paid invoices. A zero-total invoice is settled immediately. Reject excess decimal precision before writing amounts to SQL Server.
- Under an invoice lock, look up the client request ID, compare retry payload semantics, recompute the balance, and validate the proposed payment. Reusing the same ID and amount, method, and reference returns the original receipt. Reusing it with different details returns `409`. A successful write commits the payment, audit event, and receipt number together. Use positive amounts and allow exact settlement and partial payment.
- Correct an erroneous payment by recording a reasoned reversal and, if needed, issuing a new payment. Preserve the original receipt and display its reversed status. Allow authorized invoice voiding only once its unreversed payment total is zero. Include reversals on their own posting dates as negative entries in net cash reporting. Omit voided invoices from outstanding balances.

```mermaid
flowchart TD
    S[Finance officer submits manual payment] --> A[Authorize request and lock invoice]
    A --> K{Request ID already recorded}
    K -->|Same payment| R[Return existing receipt]
    K -->|Different payment| C[Return conflict]
    K -->|New request| B{Positive amount within open balance}
    B -->|No| E[Return amount or balance error]
    B -->|Yes| P[Commit payment and audit event]
    P --> I[Issue receipt and show updated balance]
```

## 5. Authentication and privacy design

Use Identity’s password hashing, validation, and lockout with an API rate limit for sign-in, refresh, and password-change actions. For the course’s first-party session, provision a short-lived signed JWT with subject, role, and session ID. Validate signature, issuer, audience, lifetime, current account status, and session revocation. Keep the access token in memory. Use a high-entropy opaque refresh token in a host-only `Secure`, `HttpOnly`, `SameSite` cookie scoped to the authentication path. Store only its digest, with a proposed 5-minute access lifetime and 7-day absolute session lifetime. Use distinct development secrets from user secrets or environment configuration. Revisit token issuance with a standards-based identity provider if a public release is proposed. [Microsoft JWT bearer guidance](https://learn.microsoft.com/aspnet/core/security/authentication/configure-jwt-bearer-authentication?view=aspnetcore-10.0), [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

Use the same origin for the release and a frontend development proxy where practical. Protect login, refresh, and logout with ASP.NET antiforgery validation and trusted-origin checks. Limit any necessary CORS to configured exact origins. Rotate refresh tokens atomically. Treat reuse of a consumed credential as grounds to revoke the session and require sign-in. Serialize client refreshes within a tab and across supported tabs, and retry an expired access request once after a successful refresh. Make logout, account deactivation, password change, and role changes revoke the affected sessions. Clear application query caches on logout or authorization changes. [OWASP CSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)

```mermaid
sequenceDiagram
    actor User
    participant UI as React client
    participant API as ASP.NET Core API
    participant DB as Identity and session store
    User->>UI: Sign in
    UI->>API: Request antiforgery token
    API-->>UI: Return request token and antiforgery cookie
    UI->>API: Submit credentials and antiforgery token
    API->>DB: Verify account and create session
    API-->>UI: Access JWT and refresh cookie
    UI->>API: Request resource with bearer JWT
    API->>DB: Check session and resource access
    API-->>UI: Return scoped data or an error
    UI->>API: Refresh expired access using cookie and antiforgery
    API->>DB: Lock session and rotate credential
    API-->>UI: Return new access JWT and rotated cookie
    UI->>API: Sign out
    API->>DB: Revoke session
    API-->>UI: Clear refresh cookie
```

Apply parameterized EF queries and allowlisted sort fields. Render announcements and feedback as text, and configure restrictive response and cache headers for private data. Validate uploaded image signature and dimensions, enforce a 5 MiB upload limit, accept JPEG/PNG/WebP only, and re-encode to strip metadata. Use generated file keys and storage outside the public web root. Serve private images through scoped endpoints. Compensate for failed image writes or database updates by removing abandoned staging files. Keep minors’ contact and guardian details out of general lists, logs, notifications, charts, and exports. Use development-only seeded accounts with externally supplied development passwords. Audit user provisioning and deactivation, registration, transfers, payment posting and reversal, cancellations, and important edits without credentials, tokens, or full private-record snapshots. [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)

## 6. REST API and UI contract

Prefer resource paths under `/api/v1`. Use `GET` for reads, `POST` for creation and explicit state transitions, and `PUT` for complete replacements such as an attendance submission. Return `201` with `Location` for created resources, `200` with a representation where applicable, and `204` for successful actions without a response body. Use `400` for malformed or invalid input, `401` for missing or expired authentication, `403` for forbidden operations, `404` for invisible or missing records, `409` for domain conflicts and stale versions, and `429` for throttling. Centralize errors as `application/problem+json` with a stable code, trace ID, and field errors when relevant. Keep operational details in private structured logs. Publish OpenAPI and use Swagger UI for development. [RFC 9457 Problem Details](https://www.rfc-editor.org/rfc/rfc9457.html)

| Family | Representative contracts and corresponding UI |
| --- | --- |
| Account | `GET /auth/antiforgery`, `POST /auth/login`, `/auth/refresh`, `/auth/logout`, and `/auth/change-password`, `GET /me`, `PATCH /me`, `POST /users`, and `POST /users/{id}/deactivate`. Login, redirect by role, profile settings, account administration, and session expiry. |
| Academy | `GET /dashboards/me`, collections for `/players`, `/guardians`, `/coaches`, and `/teams`, `POST /players/{id}/transfers`, `POST /players/{id}/archive`, and `GET /teams/{id}/roster`. Player detail tabs, guardian links, current roster, prior teams, team cards, and coach assignments. |
| Sporting | `GET /calendar?from=&to=&teamId=`, `POST /training-sessions`, `POST /training-sessions/{id}/cancel`, `PUT /training-sessions/{id}/attendance`, `POST /players/{id}/evaluations`, `POST /players/{id}/development-goals`, `/facilities`, `/opponents`, and `/matches`. Calendar, facility maintenance, bulk attendance, player development, fixtures, lineup, results, and statistics. |
| Finance | `/membership-plans`, `/player-memberships`, `POST /invoices`, `POST /invoices/{id}/payments`, `POST /payments/{id}/reversals`, and `GET /payments/{id}/receipt`. Invoice detail, overdue filters, manual payment form, and printable invoice and receipt views. |
| Communication and reports | `POST /announcements`, `GET /notifications`, `PUT /notifications/{id}/read-status`, `GET /reports/{reportKey}`, `GET /reports/{reportKey}/export`, `GET /audit-logs`, and `/academy-settings`. Announcement editor, notification center, filtered analytics and download views, audit log, and academy settings. |

Lists accept `page`, `pageSize` (default 25, maximum 100), scoped filters, and allowlisted sorting with an ID tie-breaker. Return rows and pagination metadata after applying scope. Bound report date ranges and neutralize formula-leading text in CSV exports for the supported spreadsheet viewers. Attachment access follows the same permissions as the parent resource. Use charts and tables for lists and browser print styles for detailed reports and receipts. [OWASP CSV injection guidance](https://community.owasp.org/attacks/CSV_Injection)

### Client and reporting details

- Use React Router for layouts and guarded routes, TanStack Query for server state, Axios for HTTP, React Hook Form and Zod for accessible client validation, Recharts for data visualizations, Lucide React for icons, and FullCalendar for the event calendar. Use Tailwind CSS and shadcn/ui with emerald and deep navy, charcoal dark-mode surfaces, and clear typography. Provide a football-inspired login, collapsible navigation, responsive top bar, breadcrumbs, notification and profile menus, and scoped search where it shortens a workflow.
- Make the accessible starter and substitute list the primary lineup editor. If time permits, show a read-only pitch view driven by the same saved formation and lineup.
- Design loading skeletons, empty states, errors, toast feedback, confirmation dialogs, and responsive tables with focus management. Surface API field errors near inputs and show actionable errors when a roster, booking, or balance changed since the page loaded. Verify keyboard use, accessible labels, contrast, and layouts at 360, 768, and 1440 pixels. Provide tabular data for chart metrics and a list view for calendar events.
- Build role-specific dashboard queries. The administrator sees registered player count, active teams, coaches, upcoming training and matches, current-month net cash receipts, open balances, attendance percentage, enrollment trends, and recent activity. Coaches see assigned-team work and attendance. Players see personal events, progress, and stats. Guardians can switch linked children. Finance sees receipts, overdue balances, and invoice work. Scope quick actions by role.
- Define attendance rate as `(Present + Late) / (Present + Late + Absent)` on finalized records in completed sessions. Display Injured and Excused counts separately, and show “No eligible attendance records” for a zero denominator. Track weekly or monthly enrollment by registration date. Calculate team W/D/L, goals for and against, and difference from completed scored matches. Display evaluation trends and radar charts as coach ratings and provide previous-assessment comparisons.
- Cover registrations, demographics, team enrollment, attendance, development, matches, monthly revenue, balances, membership status, and facility utilization. Date filters use the academy time zone. Finance uses payment and reversal posting dates. Facility utilization divides occupied minutes by bookable minutes within the selected period after maintenance exclusions. For the release, facilities are bookable during academy-configured weekly opening hours. Store those hours as weekday opening and closing times per facility, with multiple intervals allowed and overlaps rejected. Report definitions, filters, and authorization apply equally to the UI, CSV, and print views.
- Generate session, match, and overdue invoice reminders with a small in-app background job. Use unique delivery keys for the recipient, entity, reminder type, and intended reminder window. Refresh audience eligibility on delivery and recheck scope when reading linked details. Cancelled events, archived players, unlinked guardians, paid invoices, and disabled accounts are excluded from future eligible reminders.

## 7. Development milestones after approval

Each checkbox describes a deliverable with a verification gate. Before committing each milestone, run relevant API and client builds, linting, and automated tests, update `docs/PROJECT_PROGRESS.md` with actual outcomes and open issues, and record meaningful Git commits.

| Phase | Build and verify |
| --- | --- |
| 2 · Week 1 | Inspect the environment and confirm the instructor’s SDK and available SQL Server. Initialize Git, the solution, client, `.gitignore`, ESLint, Prettier, HTTPS development proxy, and safe configuration templates. Pin stable versions and commit lockfiles. Smoke-test the API, client, and SQL connection. Record clean setup steps. |
| 3 · Weeks 2–3 | Implement and review entity mappings, constraints, and an initial migration. Add repeatable development seed support and seeded role accounts. Implement login, rotation, revocation, role/resource policies, and uniform errors. Verify empty-database startup, repeatable seeding, active/disabled sessions, and protected read/write routes. |
| 4 · Week 4 | Deliver account and academy management, secure media, guardian links, coach assignments, rosters, and all five dashboard entry points. Demonstrate registration through transfer and a scoped family view. Connect each dashboard’s cards as the corresponding data module lands. |
| 5 · Weeks 5–6 | Deliver facilities and the unified calendar, atomic bulk attendance, evaluations and goals, fixtures, lineups, results, and statistics. Verify cross-event conflicts, post-transfer history, and calculations using completed rows. |
| 6 · Weeks 7–8 | Deliver plans, invoices, payments, printable receipts, announcement targeting, reminders, reports, and audit views. Add audit writes alongside each earlier mutation that needs them. Demonstrate a manual partial payment, receipt, reversal, and report reconciliation. Verify notification visibility and replay safety. |
| 7 · Week 9 | Refine dark and light themes, layout widths, keyboard navigation, forms, chart alternatives, table behavior, and loading and error states. Walk through each role’s landing page and frequent actions. |
| 8 · Week 9 | Run builds, linting, unit, integration, browser, and concurrency tests. Review field exposure, resource scopes, session revocation, SQL integrity, accessibility, and responsiveness. Fix release-blocking defects and repeat the failing checks. |
| 9 · Week 10 | Apply migrations and seed a fresh install following the published guide, run the complete demo, capture screenshots, finish user and installation instructions, document limitations, and prepare course questions and answers. Prepare the local repository for authorized GitHub upload. |

- [ ] **Foundation and identity** Deliver the first clean clone setup and a verified sign-in for all five roles. Each protected route must distinguish unauthenticated access from authenticated access outside the user’s scope.
- [ ] **Registration and roster** Register a minor, link a guardian, assign a primary team, then transfer the player. The old team assignment must remain queryable, and the team’s capacity count must change by one in each direction.
- [ ] **Calendar and attendance** Schedule training, reject a conflicting match or facility hold, and allow an adjacent booking. Mark attendance and confirm the same saved attendance is visible in the scoped guardian view and team report.
- [ ] **Development and matches** Submit all ten evaluation ratings plus feedback, display prior ratings, finalize a lineup and match result, and reconcile the resulting player and team statistics.
- [ ] **Membership and reporting** Generate an invoice, make a partial manual payment, print the receipt, and reconcile the parent balance, administrator dashboard, finance report, and audit event. Verify reminder visibility after settlement or cancellation.
- [ ] **Delivery readiness** Verify a fresh-clone deployment in the intended course environment and sign in with each demo role. Record the exact commands, test results, and presentation walkthrough.

Use .NET 10 LTS and the matching EF Core and SQL Server provider when the course allows it. Select a supported Node LTS version that meets the Vite release’s minimum, then pin the compatible SDK, npm, and package versions in Phase 2. Set up GitHub Actions for locked restores, builds, linting, xUnit and Vitest, and critical Playwright flows against an isolated seeded API and SQL Server. Explore a local Docker Compose option for SQL Server after confirming the course environment. [Microsoft .NET support policy](https://dotnet.microsoft.com/en-us/platform/support/policy), [Vite prerequisites](https://vite.dev/guide/)

## 8. Test plan and demonstration data

| Check | Required evidence |
| --- | --- |
| xUnit unit | Exact U-category cutoff and birthday boundaries, invalid DOB and evaluation ranges, payment and reversal arithmetic, attendance denominator including zero, match stats and finalized match rules. |
| xUnit integration | Login, rotation and replay revocation, CSRF and role checks, invalid guardian links, cross-player `404` on private reads and exports, real SQL unique indexes, concurrency, archived eligibility, and seeded dashboard reconciliation. Use two independent requests and connections for contention cases. |
| Vitest | Required-field and financial precision validation, role navigation, conversion or display of academy-local time, API field error display, and handling of expired sessions and a version conflict. |
| Playwright | Separate identities for administrator, coach, player, guardian, and finance. Exercise login, role navigation, registration, team assignment, session creation, attendance, evaluation, a manual payment and receipt, permission denial, and form validation. Check keyboard navigation and representative viewport sizes. |
| Release checks | Execute `dotnet build`, `dotnet test`, `npm run build`, `npm run lint`, `npm run test`, and `npx playwright test` using the scripts, location, and configuration documented during setup. Apply migrations on a clean SQL Server database and test the demo sequence. |

Give the following edge cases explicit integration scenarios early in their owning phase.

| Phase | Regression scenario |
| --- | --- |
| 3 | A successful refresh followed by reuse of the consumed token revokes that session. Existing JWTs using the revoked session ID fail, while an independent session remains valid. |
| 4 | Two roster writes compete for the last seat, and exactly one succeeds. In a separate case, two attempts to claim the same jersey yield exactly one active assignment with that number. |
| 5 | A simultaneous training and match contend for the same coach or facility. Exactly one reservation commits. A cancelled event frees the slot. |
| 5 | Transfer a player after a session starts and before attendance is recorded. The player remains eligible for that session and is excluded from the old team’s later session. |
| 6 | Two payments of 70 compete against a balance of 100. Exactly one succeeds, the remaining balance is 30, and repeating the successful request returns the same receipt. A reversal restores the balance to 100 and preserves the receipt. |

For a performance check, measure seeded list and dashboard actions over repeated requests with ten concurrent sessions in the intended evaluation environment. Use provisional p95 goals of 500 ms for a paginated list and 1 second for the administrator dashboard, then record environment and results. Inspect slow SQL and projections before changing indexes. Verify report totals against fixture rows and inspect computed dashboards after edits.

Seed roughly 60 fictional players, 8 coaches, 6 teams, 30 guardians, 4 facilities, 40 training sessions, and 15 matches. Use several months of attendance, evaluations, goals, played and upcoming fixtures, multiple plans, paid/partial/overdue invoices, and targeted announcements and notifications. Use fixed, configurable seed dates, a repeatable random seed, and stable registration numbers. Verify youth guardians, category eligibility, roster capacity, event conflicts, and invoice balances against the same business rules used by the application. Keep seeding behind a development-only command or environment check. Provide five demo accounts with secrets supplied through local configuration. Use generated or legally reusable images and fictional contacts.

## 9. Documentation and course handoff

| Document | Milestone and required content |
| --- | --- |
| `docs/PROJECT_PROPOSAL.md`, `docs/TECHNICAL_IMPLEMENTATION_PLAN.md` | Phase 1 submission and approved planning baseline. |
| `README.md` | Start in Phase 2 and finalize in Phase 9 with overview, business case, features, stack, architecture, prerequisites, installation, migrations, startup, demo accounts, screenshots, tests, limits, and future improvements. |
| `docs/REQUIREMENTS.md`, `docs/BUSINESS_RULES.md` | Expand the approved requirements and rule traceability during setup. Update decisions and acceptance examples through the feature phases. |
| `docs/DATABASE_DESIGN.md`, `docs/ARCHITECTURE.md`, `docs/API_DOCUMENTATION.md` | Phase 3 onward. Use Mermaid for ER diagrams, architecture, use cases, authentication, and business workflows. Maintain keys, constraints, authorization model, endpoints, DTOs, and errors. |
| `docs/PROJECT_PROGRESS.md`, `docs/TESTING.md` | Phase 2 onward. Capture each milestone’s implementation, actual commands and results, defects, and outstanding checks. |
| `docs/INSTALLATION.md`, `docs/USER_GUIDE.md`, `docs/DEMO_GUIDE.md` | Build alongside the relevant phases. Finalize clean installation and launch steps, role workflows, fictional data walkthrough, presentation script, and likely instructor questions in Phase 9. |

The demonstration begins with an administrator registering a minor and assigning a team. It follows with a coach scheduling training, recording attendance and an evaluation, a guardian viewing the linked child’s progress, and a finance officer recording a partial payment. It closes by reconciling a dashboard figure and showing a protected route deny an unrelated account. Course delivery requires all essential workflows to use the REST API and database, working role and resource scopes, realistic fictional data, verified builds and automated tests, usable documentation, and authentic Git history.

Phase 1 ends with the two planning documents. Phase 2 starts only after the user explicitly confirms that the proposal was approved.
