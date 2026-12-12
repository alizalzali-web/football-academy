# PitchPro – Football Academy & Club Management System

*Advanced Web Application course | Project proposal for approval*

## Executive summary

PitchPro is a proposed full-stack web application for a football academy or small-to-medium club. It brings player registration, team rosters, training and match scheduling, attendance, player development, membership billing, and communication into a shared system. Five user roles receive dashboards tailored to their work. The course project will demonstrate complete workflows with fictional data using React, ASP.NET Core Web API, and Microsoft SQL Server.

## Introduction and problem statement

A player’s registration, guardian contact, attendance, and payment history may be maintained by different staff in spreadsheets, paper files, and chat threads. Staff then have to reconcile conflicting records, detect double bookings by hand, and reconstruct reports at the end of the month. Families have no consistent place to check schedule changes or outstanding fees. Distributing complete spreadsheets also exposes more personal information than many recipients need.

## Business case and proposed solution

PitchPro will give staff a shared record of current rosters, facility availability, and invoice balances. An administrator can register a player, link a guardian, and assign the player to an eligible team. The coach can schedule training, record attendance, and capture evaluations. A finance officer can record a payment against an invoice, while the linked guardian sees the updated balance alongside the child’s schedule and progress. Each workflow applies academy rules before saving changes and retains the records needed for historical reporting.

## Project objectives and expected benefits

- Reduce roster and scheduling errors by enforcing team eligibility, capacity, and booking rules at the point of entry.
- Give coaches and families a timely view of schedules, attendance, and progress, with access limited to the records they are entitled to see.
- Make collections and outstanding balances traceable through invoices, manual payment records, printable receipts, and an audit history.
- Give administrators operational and financial reports calculated from stored records. Demonstrate their accuracy by reconciling selected totals against the underlying records during the presentation.

## Target users and stakeholders

| User | Primary responsibilities or needs |
| --- | --- |
| Administrator | Manage accounts, players, guardians, coaches, teams, facilities, academy settings, announcements, reports, and audit records. |
| Coach | Manage assigned teams’ sessions, attendance, evaluations, development goals, lineups, results, and player statistics. |
| Player | View personal schedules, attendance, evaluations, statistics, and announcements. |
| Parent or guardian | View linked children’s schedules, attendance, development, membership fees, and payment history. |
| Finance officer | Manage membership plans, issue invoices, record payments, produce receipts, and monitor balances and revenue. |

Academy leadership is the business stakeholder for operating policies and reporting. Players and families are stakeholders in access and privacy decisions. The course instructor approves the proposal and evaluates the completed application.

## Main functionality and functional requirements

| Area | Essential capability and acceptance example |
| --- | --- |
| Identity and dashboards | Support sign-in, sign-out, password changes, session expiry, administrator-managed accounts, and five role-specific dashboards. Dashboard totals reconcile with database records. |
| Academy records | Search, filter, sort, and page through player records. Manage guardian links, coaching assignments, age groups, rosters, and transfers. A transfer preserves the player’s former team history. |
| Calendar and facilities | Schedule training and matches and manage facility bookings, availability, and maintenance. The calendar identifies conflicting team, coach, or facility bookings. |
| Attendance and development | Mark attendance individually or in bulk, view trends, and export reports. Record structured evaluations, coach feedback, and goals, and compare ratings over time. |
| Matches | Manage opponents, fixtures, formations, starting lineups, substitutes, results, and player statistics. Completed results update team standings statistics. |
| Membership and finance | Assign monthly, quarterly, or annual plans. Issue invoices and record cash and bank transfers, including discounts and partial payments. Show current and overdue balances and provide printable receipts. |
| Communication and reporting | Publish academy-, team-, or role-targeted announcements and in-app reminders. Offer date and team filters, charts, CSV exports, printable reports, and an administrative audit trail. |

## Business rules

1. Accounts require an authorized role and a unique email. Player registration identifiers are unique. Dates of birth must be valid, and a player under 18 requires a linked guardian.
2. A player has at most one active primary team and must satisfy its age and capacity rules. Active jersey numbers are unique within each team. Administrators authorize transfers, and historical participation remains attached to its original team.
3. An event must end after it starts. Booked teams, coaches, and facilities cannot overlap. Only eligible players can be marked or selected, with one attendance record per player per session and one lineup entry per player per match. Cancelled sessions are excluded from attendance percentages.
4. Coaches manage assigned teams by default. Evaluations use a 1–10 scale and are presented as coach assessments. Match scores, player statistics, and membership fees are nonnegative. Archived players are excluded from new activities.
5. Payments must be positive and within the outstanding balance. Partial payments reduce the balance. Financial records are retained, and important administrative and financial changes record the actor, action, record, and time.
6. Players see their own private records, and guardians see only records made available for their linked children. The API enforces these rules, with database constraints where appropriate.

## Non-functional requirements

- **Security and privacy** Protect sessions, restrict access to minors’ records, validate requests server-side, and keep secrets out of source control. Use fictional demonstration data.
- **Usability and accessibility** Provide responsive layouts, accessible forms, keyboard navigation, clear error feedback, and light and dark themes with accessible contrast.
- **Integrity and maintainability** Use database transactions for multi-record changes, preserve historical records, and document the API, tests, and setup steps. Verify the finished system from a fresh clone.

## Proposed technology and preliminary architecture

React and TypeScript will provide the browser interface using Vite, Tailwind CSS, and shadcn/ui. The client will call an ASP.NET Core Web API over HTTPS using REST and JSON. The backend will use .NET 10 LTS, subject to the instructor’s SDK requirement, ASP.NET Core Identity with JWT-based sessions, and EF Core Code First with SQL Server. Git and GitHub will track delivery, with xUnit, Vitest, Playwright, and GitHub Actions supporting verification. [Microsoft .NET support policy](https://dotnet.microsoft.com/en-us/platform/support/policy)

The browser handles navigation, forms, and charts. API endpoints enforce permissions and call application services. These services apply academy rules and use EF Core to read or update the database through defined transactions. A normalized schema links players to guardians and preserves dated player and coach assignments to teams. Scheduled events connect teams, coaches, and facilities. Separate records capture attendance, evaluations, match participation, invoices, payments, announcements, notifications, and audit events. The companion plan provides the preliminary entity-relationship diagram and API design. [Technical implementation plan](TECHNICAL_IMPLEMENTATION_PLAN.md)

## Project scope and out-of-scope features

The essential release covers one academy with multiple teams and all workflows in the functional requirements table. It includes manual cash and bank transfer recording, in-app notifications, a conventional lineup editor, and browser-printable invoices, receipts, and reports. Live payment processing and public deployment are outside the proposed course scope.

Optional enhancements after core acceptance include real-time and email notifications, a drag-and-drop pitch lineup, QR attendance, server-generated PDF invoices, advanced player comparisons, custom branding, Arabic and English localization with RTL support, a progressive web app, and multi-academy support.

## Development methodology and proposed timeline

Work will proceed in the order below after instructor approval. Each milestone ends with a workflow demonstration, relevant build and test checks, a progress update, and an incremental Git commit. The ten-week estimate is relative to approval and can be aligned with the course calendar.

| When | Milestone |
| --- | --- |
| Before week 1 | Phase 1 · Submit proposal and obtain approval |
| Week 1 | Phase 2 · Set up the React client, API solution, SQL Server, Git, and tooling |
| Weeks 2–3 | Phase 3 · Design database migrations and seed data, implement identity and scoped access |
| Week 4 | Phase 4 · Deliver role dashboards and player, guardian, coach, and team management |
| Weeks 5–6 | Phase 5 · Deliver calendar, facilities, attendance, development, and matches |
| Weeks 7–8 | Phase 6 · Deliver membership, payments, notifications, reports, and auditing |
| Week 9 | Phases 7–8 · Refine the interface, test workflows, and review security and integrity |
| Week 10 | Phase 9 · Verify fresh-clone setup, complete documentation, and rehearse the demonstration |

## Risks and mitigation

| Risk | Mitigation |
| --- | --- |
| Schedule pressure across many modules | Build complete workflows in dependency order and reserve optional features for after core acceptance. |
| Unintended access to minors’ records | Limit fields by role and verify that changing a record ID or export filter cannot reveal another player’s data. |
| Concurrent edits create double bookings or incorrect balances | Use transactions and constraints, and test competing requests against SQL Server. |
| SDK or database setup blocks the demonstration | Confirm the course-supported SDK and SQL Server setup early. Document and rehearse installation on a clean checkout. |

## Expected deliverables

The approval submission includes this proposal and its technical implementation plan. The completed project will include React and ASP.NET Core source, a SQL Server schema with migrations and fictional data, demonstration accounts for all roles, automated tests and continuous integration, installation and user guides, diagrams, and a presentation script. Git history will reflect actual milestones. Upload to GitHub will follow repository authorization.

## Conclusion

PitchPro gives the course a practical scenario for demonstrating relational modeling, REST APIs, resource-level authorization, and reporting. The final demonstration will show how registration, coaching, and finance use the same records while each role sees only the information it needs. Instructor approval is requested for the proposed single-academy scope and development sequence.
