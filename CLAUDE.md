# NexusHR

HR system (Zidio internship project). The user is learning: use simple English.

- `NexusHR-React/`: React 19, TypeScript, Vite, Tailwind v4, TanStack Query (port 5173). See its README for the folder map and endpoints.
- `Backend NexusHR/`: api-gateway 8080, auth-service 8081, employee-service 8082 (Spring Boot, Postgres, Redis).

## Working rules

- **Never commit or push.** Do not touch unrelated files.
- **Frontend:** work automatically, no need to ask. Run `npm run build` after each feature and say if it passes. Give a short summary only.
- **Backend:** ask first and wait for "ok". Show file path, before/after code, why, and one interview point. Then update `BACKEND_CHANGES.md`.
- Use only the existing classes and tokens in `src/index.css`. Everything must work in light and dark mode.
- Every API screen needs 4 states: loading (skeleton), error with "Try again", empty, data.
- No fake numbers. If an endpoint does not exist, say so and show "coming soon".
- Never ask for passwords. The user does the tests that need a login.

## Decisions (don't ask again)

- `GET /api/departments` stays public (27 Dec 2026).
- Leave days skip weekends and holidays (27 Dec 2026).

## Project status (27 Dec 2026)

**Git:** everything up to the notification bell is committed (27 Dec, branch `fix/401-403-and-revoked-tokens`). Mark later uncommitted work with (new). Check `git status` for the current state.

**Done**
- All pages use real data: role-based dashboards (HR/Admin, Manager, Employee), My profile, Employees (add, approve), Attendance & leave, Payroll, Performance, AI insights.
- Skeleton loaders on all pages. Sample data removed. README updated.
- Backend fixes: see `BACKEND_CHANGES.md`.
- Null-safe pages, `ErrorBoundary` around each page, real name and highest role in the sidebar.
- Attendance rules, holidays, half-day pay, and leave rules in employee-service. Tested with mocks only: restart employee-service (migration V13) and test for real.
- Payslip PDF download (backend and frontend).
- Notification bell in the page header with live messages (STOMP over `/ws`). Tested in Chrome with a fake server only.
- (new) Opening the bell or the new `/notifications` page marks all as read; new ones stay highlighted. A click opens a page by type (`src/lib/notificationLinks.ts`). The dashboard Notifications card is gone; employees have an "Upcoming" leave card. Tested in Chrome with a fake server only.
- Frontend build passes. Pages were checked in Chrome with a fake server only.

**In progress: test checklist with the real backend**
- Part 1, no login: passed (register and all protected calls give 401).
- Part 2, Rohit (EMPLOYEE): waiting for the user's results. Then Priya (MANAGER), HR, Admin.
  - Rohit: menu has no Employees/Payroll/AI insights; `/payroll` redirects; check in/out in India time; apply, duplicate and cancel leave; goal to 100% = Done; self review; with his token `/api/employees/1` and `/api/payroll/runs` give 403.
  - Priya: sees only direct reports; approves Rohit's leave; adds a goal and review for him; an employee outside her team gives 403.
  - HR: add and approve an employee (sends a real invitation email); set salary, create draft; no Process/Pay buttons; cannot approve own leave.
  - Admin: process and pay a run; Rohit then sees the payslip; same month again gives an "already exists" error.
  - Everyone: light/dark, "Try again" after stopping employee-service, old token gives 401 after logout.

**Next**
1. Finish the checklist and fix what fails.
2. Missing endpoint: employee export.
3. Missing screens: edit/offboard/exit employee, edit skills, documents.

**Open bugs and limits**
- No failed tests known. employee-service: `AttendanceRulesTests` and `LeaveRulesTests` pass. `EmployeeServiceApplicationTests` was not run: it needs the real database.
- An empty database has no way to create the first admin. Old self-registered accounts should be reviewed.
- Dropdowns and the Performance team list load only 100 employees. Search on Employees covers only the current page.
- HR headcount and attrition can be 5 minutes old (cache).
- Unused after closing registration: `AuthService.register`, `RegisterRequest`, `USER_REGISTERED`, and `/api/auth/register` in `NO_RETRY` (`src/lib/api.ts`).
