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

## Project status (31 Dec 2026)

**Git:** everything up to audit logs, rate limits and the Docker setup is committed (`bfd40bf`), demo data and HR workflow fixes (`b547f5a`, branch `fix/401-403-and-revoked-tokens`). Mark later uncommitted work with (new). Check `git status` for the current state.

**Done**
- All pages use real data: role-based dashboards (HR/Admin, Manager, Employee), My profile, Employees (add, approve), Attendance & leave, Payroll, Performance, AI insights.
- Skeleton loaders on all pages. Sample data removed. README updated.
- Backend fixes: see `BACKEND_CHANGES.md`.
- Null-safe pages, `ErrorBoundary` around each page, real name and highest role in the sidebar.
- Attendance rules, holidays, half-day pay, and leave rules in employee-service. Tested with mocks only: restart employee-service and test for real.
- Payslip PDF download (backend and frontend).
- Notification bell in the page header with live messages (STOMP over `/ws`). Tested in Chrome with a fake server only.
- Opening the bell or the new `/notifications` page marks all as read; new ones stay highlighted. A click opens a page by type (`src/lib/notificationLinks.ts`). The dashboard Notifications card is gone; employees have an "Upcoming" leave card. Tested in Chrome with a fake server only.
- Audit log: `GET /api/audit-logs` (ADMIN only; filters `action`, `user`, `from`, `to`, `page`, `size`). Use `@Audited` on a `@Transactional` service method in employee-service; auth-service uses aspects in its `audit` package. Logs employee, leave, salary, payroll and document actions, logins, role and status changes, and password resets.
- Rate limits in the gateway (Redis, per IP address and route, numbers in `application.yml`); over the limit gives 429 with a JSON message.
- Both were tested end to end through the gateway on 29 Dec with a temporary Postgres and Redis, not with the user's own data.
- Docker setup: `docker-compose.yml`, Dockerfiles, nginx, `.env.example`, `deploy/postgres/first-admin.sql`. Steps are in the frontend README. The session that wrote this status did not run it.
- Demo data: `deploy/postgres/demo-seed.sql`, safe to run again, steps in the frontend README. Tested on a temporary copy; the user runs it on the real database.
- (new) Exports: Excel and PDF from the backend (`/api/employees/export`, `/api/attendance/export`, `/api/payroll/runs/{id}/export`, HR and ADMIN), CSV made in the browser (`src/lib/csv.ts`: Employees, Payroll, Audit log).
- (new) Announcements: `/api/announcements`, card on every dashboard; HR and ADMIN write and delete; everyone else gets a live bell message.
- (new) Reminders: every day at 9:00 India time in the bell, for goals due soon (employee) and waiting leave requests (manager). No email.
- (new) Manager dashboard: `/api/dashboard/manager` (Team overview, team rating trend), "My team" with today's check-ins. Rating trend per person on the Performance page.
- (new) Audit log page (`/audit-log`, ADMIN only) with filters.
- (new) CI (`.github/workflows/ci.yml`, not run on GitHub yet), `docker-compose.prod.yml`, Helm chart with HPA, Prometheus and Grafana. Steps in `deploy/README.md`. After a chart change, make `deploy/k8s/nexushr.yaml` again.
- (new) Swagger in production: `/swagger-ui.html` on the website, through nginx. `SWAGGER_ENABLED=false` in `.env` turns it off.
- Frontend build passes. The new screens were tested on 31 Dec in Chrome with the real backend and demo data, on a temporary database. The reminders were not tested there.

**In progress: test checklist with the real backend**
- First restart all three services: employee-service runs migrations up to V15 (announcements), and the gateway now needs Redis for the limits.
- Part 1, no login: passed (register and all protected calls give 401).
- Part 2, Rohit (EMPLOYEE): waiting for the user's results. Then Priya (MANAGER), HR, Admin.
  - Rohit: menu has no Employees/Payroll/AI insights; `/payroll` redirects; check in/out in India time; apply, duplicate and cancel leave; goal to 100% = Done; self review; with his token `/api/employees/1` and `/api/payroll/runs` give 403.
  - Priya: sees only direct reports; approves Rohit's leave; adds a goal and review for him; an employee outside her team gives 403.
  - HR: add and approve an employee (sends a real invitation email); set salary, create draft; no Process/Pay buttons; cannot approve own leave.
  - Admin: process and pay a run; Rohit then sees the payslip; same month again gives an "already exists" error.
  - Admin: `/api/audit-logs` shows the actions above; HR gets 403.
  - Everyone: light/dark, "Try again" after stopping employee-service, old token gives 401 after logout.

**Next**
1. Finish the checklist and fix what fails.
2. Metrics: `/actuator/prometheus` in the three services (not done). Then set `monitoring.appMetrics: true` in the chart.
3. Missing screens: edit/offboard/exit employee, edit skills, documents.

**Open bugs and limits**
- No failed tests known: all tests of the three services passed on 29 Dec, and the employee-service tests again on 31 Dec with the new features (without `EmployeeServiceApplicationTests`). The `*ApplicationTests` of auth-service and employee-service need a database.
- The first admin of an empty database is made with `deploy/postgres/first-admin.sql`. Old self-registered accounts should be reviewed.
- Rate limits: people in one office can share one IP address, so they share the limit (login: 10 at once, then 10 per minute). Behind a proxy the gateway needs `SERVER_FORWARD_HEADERS_STRATEGY=native`. If Redis is down, there is no limit.
- auth-service writes into `employee.audit_logs`, so both services must use the same database. The old `public.audit_log` table and `AuditLog` entity in auth-service are unused.
- Dropdowns and the Performance team list load only 100 employees. Search on Employees covers only the current page.
- HR headcount and attrition can be 5 minutes old (cache).
- Unused after closing registration: `AuthService.register`, `RegisterRequest`, `USER_REGISTERED`, and `/api/auth/register` in `NO_RETRY` (`src/lib/api.ts`).
