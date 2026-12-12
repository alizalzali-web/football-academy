# PitchPro

**Advanced Web Application · Frontend submission**

PitchPro is a web application for managing a football academy. A staff member can register a player, assign them to a squad, and schedule a training session. The coach then records attendance, and a guardian can review the linked player’s progress from their own view. Finance staff can record membership payments and see what is still owed.

![PitchPro administrator dashboard showing enrollment, attendance, and upcoming events](docs/screenshots/dashboard.png)

## Run the demo

Install Node.js 22.12 or later. From the repository root, run:

```sh
cd client
npm ci
npm run dev
```

Open [http://localhost:5173](http://localhost:5173). On a fresh visit, the demo opens as **Administrator** with sample records already loaded. Use the account menu to switch roles. Changes are saved in the current browser. To start with the original records again, open the demo in a fresh browser profile or clear its site data.

## Suggested walkthrough

1. **Administrator** — Open **Players** and register a player. Try registering a minor without a guardian to see the validation, then link a guardian and assign an age-appropriate team. In **Calendar**, try an overlapping booking for the same facility to see how the conflict is reported.
2. **Coach** — Open a completed session in **Attendance** and review its roster. In **Player development**, open a player evaluation and compare the ratings with the progress chart.
3. **Parent / Guardian** — Open **My profile** to view the linked players. Switch between them to see how the information changes. The **Player** role has its own view of schedules and progress.
4. **Finance Officer** — Open an outstanding invoice in **Finance**. Record a partial demo payment and check that the balance updates and a receipt is available.

## What this submission covers

This milestone covers the React and TypeScript frontend. Vite runs and builds the app. React Router handles navigation, TanStack Query refreshes data after changes, and Tailwind CSS styles the workspace. The route shell lives in `client/src/app/`, the screens in `client/src/features/`, and the demo data and API client in `client/src/data/`.

The demo uses fictional records stored in the browser. The next phase connects the frontend to ASP.NET Core and SQL Server for shared storage, authentication, and server-side permission checks. [Frontend API contract](docs/FRONTEND_API_CONTRACT.md)

## Checks and project documents

Run these commands from `client/`:

```sh
npm run build
npm run lint
npm run test
npx playwright install chromium
npm run test:e2e
```

The tests cover booking conflicts, player registration, attendance, partial payments, and navigation for different roles. [Frontend CI](https://github.com/alizalzali-web/football-academy/actions/workflows/frontend.yml)

[Project proposal](docs/PROJECT_PROPOSAL.md) · [Technical plan](docs/TECHNICAL_IMPLEMENTATION_PLAN.md) · [Progress and test results](docs/PROJECT_PROGRESS.md)
