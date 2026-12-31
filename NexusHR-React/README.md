# NexusHR – Frontend

React 19 + TypeScript + Vite + Tailwind CSS v4 + TanStack Query + React Router.
Glass look with light and dark mode.

## Run it

1. Start the backend (auth-service 8081, employee-service 8082, api-gateway **8080**, PostgreSQL, Redis).
2. In this folder:

```bash
npm install      # first time only, downloads packages into node_modules
npm run dev      # opens on http://localhost:5173
```

Vite forwards every `/api/...` call and the `/ws` WebSocket to `http://localhost:8080` (see `vite.config.ts`), so you don't get CORS errors in development.

## Folder map

| Path | What it does |
|---|---|
| `src/main.tsx` | Starts React and wraps the app in providers (theme, query cache, router, auth) |
| `src/App.tsx` | URL → page map. Pages inside `<ProtectedRoute>` need login |
| `src/index.css` | All colours (light + dark) and the glass classes: `glass`, `card`, `card-dark`, `pill`, `pill-acc`, `round-btn`, `field`, `hatch`, `big` |
| `src/lib/tokens.ts` | Keeps the access token in memory and the refresh token in localStorage |
| `src/lib/api.ts` | One axios instance: adds `Bearer` token, on 401 refreshes the token once and retries (if that fails, sends to login with "Your session has ended"). A 403 never refreshes or logs out, it means "wrong role" |
| `src/lib/roles.ts` | `PAGE_ROLES` (which roles can open each page), `userRoles()` and `hasAnyRole()`. Used by the menu, the routes and `<ShowFor>` |
| `src/context/AuthContext.tsx` | `login`, `logout`, current user (`/api/auth/me`), restores session after F5 |
| `src/context/ThemeContext.tsx` | Dark/light switch, saved in localStorage |
| `src/components/RoleRoute.tsx` | Wraps a page that only some roles can open. Wrong role → sent to `/dashboard`, still logged in |
| `src/components/ShowFor.tsx` | Shows its children (e.g. a button) only for the given roles, otherwise nothing |
| `src/components/` | Sidebar layout, icons, small shared pieces |
| `src/pages/` | Login, Dashboard (`DashboardPage` picks the HR, Manager or Employee version by role), My profile, Employees, Attendance & leave, Payroll, Performance, AI insights, Notifications, Audit log |
| `src/lib/csv.ts` | Makes the CSV exports in the browser (Employees, Payroll, Audit log). The Excel and PDF files come from the backend (`FileExportButtons`) |

## Backend endpoints used so far

"Who" is the role that uses the call in this app. The backend checks every call again.

| Call | Who | When |
|---|---|---|
| **Login** | | |
| `POST /api/auth/login` `{ email, password }` | Everyone | Sign in |
| `POST /api/auth/refresh-token` `{ refreshToken }` | Everyone | Access token expired, or page reload |
| `GET /api/auth/me` | Everyone | Load the logged-in user |
| `POST /api/auth/logout` `{ refreshToken }` + `Authorization` header | Everyone | Log out (refresh token deleted, access token blocked in Redis) |
| **Employees** | | |
| `GET /api/employees/me` | Everyone | My profile, greeting |
| `GET /api/employees?page=&size=` | Admin, HR, Manager | Employees page, dropdowns and CSV export, "My team" on the manager dashboard (a manager gets only their team) |
| `GET /api/employees/export?format=` | Admin, HR | Excel or PDF file (`XLSX`, `PDF`) |
| `POST /api/employees` | Admin, HR | Add employee (also creates the login) |
| `PATCH /api/employees/{id}/approve` | Admin, HR | Approve onboarding |
| `GET /api/departments` | Admin, HR | Department dropdown in the Add employee form |
| **Attendance and leave** | | |
| `POST /api/attendance/check-in`, `POST /api/attendance/check-out` | Everyone | Check in and out |
| `GET /api/attendance/me?month=` | Everyone | My attendance for a month |
| `GET /api/attendance/summary/today` | Admin, HR, Manager | Today's numbers on the dashboard (a manager gets only their team) |
| `GET /api/attendance?date=` | Manager | "My team" on the dashboard: who checked in today |
| `GET /api/attendance/export?month=&format=` | Admin, HR | Everyone's attendance of a month as Excel or PDF |
| `GET /api/leaves/me`, `GET /api/leaves/balance/me` | Everyone | My requests and leave balance |
| `POST /api/leaves` | Everyone | Apply for leave |
| `PATCH /api/leaves/{id}/cancel` | Everyone | Cancel my own leave |
| `GET /api/leaves/pending` | Admin, HR, Manager | Leave requests waiting for a decision |
| `PATCH /api/leaves/{id}/approve`, `PATCH /api/leaves/{id}/reject` | Admin, HR, Manager | Decide a request (never your own) |
| **Payroll** | | |
| `GET /api/payroll/payslips/me` | Everyone | My payslips |
| `GET /api/payroll/payslips/{id}/pdf` | Everyone (your own, paid months); Admin, HR (anyone's) | Download a payslip as PDF |
| `GET /api/payroll/runs`, `GET /api/payroll/runs/{id}` | Admin, HR | List of runs, payslips of one run (also as CSV) |
| `GET /api/payroll/runs/{id}/export?format=` | Admin, HR | One run as Excel or PDF |
| `POST /api/payroll/runs?month=` | Admin, HR | Create a draft |
| `DELETE /api/payroll/runs/{id}` | Admin, HR | Delete a draft |
| `PATCH /api/payroll/runs/{id}/process`, `PATCH /api/payroll/runs/{id}/pay` | Admin | Draft → processed → paid |
| `GET /api/payroll/salary/{employeeId}`, `PUT /api/payroll/salary/{employeeId}` | Admin, HR | See and save a monthly salary |
| **Performance** | | |
| `GET /api/performances/goals/me` | Everyone | My goals on the dashboard |
| `GET /api/performances/goals/employee/{id}`, `GET /api/performances/reviews/employee/{id}`, `GET /api/performances/scorecards/{id}` | Everyone | Performance page (yourself or your direct reports) |
| `POST /api/performances/goals`, `PATCH /api/performances/goals/{id}` | Everyone | Add or update a goal |
| `POST /api/performances/reviews` | Everyone | Self review, or a review of a direct report |
| **Engagement and notifications** | | |
| `GET /api/engagement/me?month=`, `POST /api/engagement/responses` | Everyone | Monthly pulse check |
| `GET /api/engagement/results?month=` | Admin, HR, Manager | Engagement scores |
| `GET /api/notifications/me`, `PATCH /api/notifications/read-all` | Everyone | Bell and Notifications page (one shared list). Opening one of them marks all as read |
| `GET /api/announcements` | Everyone | Announcements card on the dashboard |
| `POST /api/announcements`, `DELETE /api/announcements/{id}` | Admin, HR | Write and delete company news |
| WebSocket `/ws`, channel `/user/queue/notifications` | Everyone | New notifications arrive live |
| **Audit log** | | |
| `GET /api/audit-logs?action=&user=&from=&to=&page=&size=` | Admin | Audit log page and its CSV export |
| **Dashboard and AI insights** | | |
| `GET /api/dashboard/admin` | Admin, HR | Headcount and attrition watch |
| `GET /api/dashboard/manager` | Manager | Team overview and team rating trend |
| `GET /api/performances/trend/{id}` | Yourself, your manager, Admin, HR | Rating trend on the Performance page |
| `GET /api/insights/attrition`, `GET /api/insights/skill-gaps` | Admin, HR | Risk scores and missing skills |
| `GET /api/insights/attrition/{employeeId}/prediction` | Admin, HR | AI explanation for one person |

## Build for production

```bash
npm run build    # output goes to dist/
```

Set `VITE_API_URL` in a `.env` file (see `.env.example`) to your deployed gateway URL.
The live notifications always connect to `/ws` on the same host as the website, so the web server must forward `/ws` to the gateway.

## Run everything with Docker

This is the setup for your own computer. For a real server or Kubernetes, see `deploy/README.md`.

In the project root (the folder with `docker-compose.yml`), in PowerShell:

```powershell
Copy-Item .env.example .env      # then fill in the 3 required secrets
docker compose up --build        # opens on http://localhost:3000
```

Stop everything (your data stays; do not add `-v`, it deletes the database):

```powershell
docker compose --profile "*" down    # "*" also stops the optional AI services
```

A new database has no users. Create the first admin (use your own email):

```powershell
docker compose exec postgres sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -v email=you@example.com -f /scripts/first-admin.sql'
```

Then set its password. The website has no "Forgot password" and "Reset password" pages yet, so call the API:

```powershell
$api = "http://localhost:3000/api/auth"
Invoke-RestMethod "$api/forgot-password" -Method Post -ContentType application/json -Body (@{ email = "you@example.com" } | ConvertTo-Json)

# Without a mail server the link is in the log (only when MAIL_LOG_LINKS=true). Copy the text after "token="
docker compose logs auth-service | Select-String "reset-password"

$body = @{ token = Read-Host "Token"; newPassword = Read-Host "New password" } | ConvertTo-Json
Invoke-RestMethod "$api/reset-password" -Method Post -ContentType application/json -Body $body
```

### Demo data (optional)

Adds 21 employees in 5 departments with attendance, leave, paid payroll for October and November 2026, goals, reviews, pulse checks and notifications. Never run it on a real company database.

```powershell
docker compose exec postgres sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -f /scripts/demo-seed.sql'
```

- At the end it prints the number of rows and four checks that must be 0. Lists in the app can show old data for up to 5 minutes (cache).
- You can run it again: it adds only what is missing, for example the attendance of new days. It never deletes and does not touch your Admin or the audit logs.
- Demo logins have no password. Set one with the reset link steps above: `rohit.sharma@nexushr.example` (Employee), `priya.nair@nexushr.example` (Manager), `kavita.rao@nexushr.example` (HR).
- The login page lists the demo emails. Change them in `src/config/demoAccounts.ts`. To hide the box, set `VITE_SHOW_DEMO_ACCOUNTS=false` in the root `.env` and run `docker compose up -d --build frontend`.
- See the rows it made: every row has `created_by = 'demo-seed.sql'`.

Only the frontend has an open port. nginx (`nginx/default.conf.template`) forwards `/api` and `/ws` to the gateway.
