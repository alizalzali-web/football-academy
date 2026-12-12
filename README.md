# PitchPro

PitchPro is a football academy management workspace for the Advanced Web Application course. This milestone delivers the React frontend: an administrator workspace, coach tools, player and guardian views, and a finance workspace. The approved full-stack proposal remains in [docs](docs/PROJECT_PROPOSAL.md).

![Administrator dashboard with registration metrics and upcoming events](docs/screenshots/dashboard.png)

## Run the frontend

Use Node.js 22.12 or later and npm. From the `PitchPro` directory run:

```sh
cd client
npm ci
npm run dev
```

Open `http://localhost:5173`. The default **Demo workspace** starts as administrator. Use the account menu to switch among the five roles. Signing out opens the role picker. The demo contains fictional records and saves changes in local browser storage. Clear site data or use a new browser profile to return to the seeded records. The UI should be used with fictional information during this phase.

### Preview a workflow

1. Open **Players** and register a player. For a minor, link a guardian and select a team with a matching age category.
2. Open **Calendar** to schedule training or a match. Select a completed training in **Attendance** to mark or correct the club’s session records.
3. Use **Player development** for the evaluation form and progress charts. Use **Matches** to save a lineup and match statistics.
4. In **Finance**, open a demo invoice with a balance, record a partial cash payment, and open its receipt. This records a fictional payment locally.
5. Switch to **Parent / Guardian** and open **My profile** to inspect linked children. Use **Reports** as administrator to filter, download CSV, or print a report.

## Data and integration

`client/src/app/` contains routes, navigation, and the workspace shell. `client/src/features/` contains feature screens. Shared controls are in `client/src/components/`, including shadcn-style Button and Dialog primitives. `client/src/data/` contains typed records, calculations, the isolated browser demo, and the Axios REST adapter. The shell uses TanStack Query for refresh and invalidation.

Set `VITE_DATA_MODE=api` and configure `VITE_API_BASE_URL` when a compatible server is available. For same-origin development, copy `client/.env.example` to `client/.env.local` and set `PITCHPRO_API_PROXY`. See [frontend API contract](docs/FRONTEND_API_CONTRACT.md) for request and response assumptions. ASP.NET Core, SQL Server, server authorization, and end-to-end API integration remain future work. Frontend restrictions in demo mode are presentation behavior. User account administration and authoritative business rules belong to the backend milestone.

## Verification

Run from `client/`:

```sh
npm run build
npm run lint
npm run test
npx playwright install chromium
npm run test:e2e
```

Unit tests cover calculations and demo resource scope. Playwright checks user workflows and responsive navigation. See [project progress](docs/PROJECT_PROGRESS.md) for the current results and [technical implementation plan](docs/TECHNICAL_IMPLEMENTATION_PLAN.md) for later milestones.
