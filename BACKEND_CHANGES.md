# Backend changes

Newest first. Add an entry after every backend change: what, file, why.

## 31 Dec 2026: manager dashboard and rating trend (not committed)

| Service | Change | Files | Why |
|---|---|---|---|
| employee | `GET /api/dashboard/manager` (MANAGER only): team size, on leave today, waiting leave requests, open and overdue goals, average progress, rating trend | `DashboardController`, `ManagerDashboardService`, `ManagerDashboardServiceImpl`, `ManagerDashboardDto` (new) | A manager gets the numbers of their team in one call |
| employee | `GET /api/performances/trend/{employeeId}`: average rating per month, last 6 months. Same access rule as the scorecard | `PerformanceController`, `PerformanceService`, `PerformanceServiceImpl`, `RatingTrendPoint` (new) | Shows if someone gets better or worse |
| employee | The calculation for one person and for a team is in one class | `insights/RatingTrend` (new) | Both are counted the same way, in India time |
| employee | New queries for a list of employee ids | `GoalRepository`, `PerformanceReviewRepository`, `LeaveRequestRepository` | One query for the whole team instead of one per person |
| employee | Tests | `ManagerDashboardTests` (new) | |

- A month without reviews has `averageRating: null`, not 0. The trend uses ratings only, because old goal progress is not saved.

## 31 Dec 2026: announcements and reminders (not committed)

| Service | Change | Files | Why |
|---|---|---|---|
| employee | Tables: `announcements`; three new notification types allowed | `V15__create_announcements.sql` (new) | The old check on `notifications.type` would refuse the new types |
| employee | `GET /api/announcements` (everyone, newest 20), `POST` and `DELETE /{id}` (HR, ADMIN) | `AnnouncementController`, `AnnouncementService`, `AnnouncementServiceImpl`, `Announcement`, `AnnouncementRepository`, two DTOs (new) | Company news. Everyone who works here, except the author, gets a bell message |
| employee | Every day at 9:00 India time: goals due in 3 days or 1 day (to the employee), waiting leave requests (to the manager, working days only) | `ReminderService` (new), `GoalRepository`, `application.yml` (`app.reminders.cron`) | Nobody forgets a deadline or a request |
| employee | The new types are shown in the bell only, without email and SMS | `NotificationType`, `NotificationListener` | An email to the whole company each time would be too much |
| gateway | New path `/api/announcements/**` | `application.yml` | Without it the gateway answers 404 |
| employee | Tests | `AnnouncementTests`, `ReminderTests` (new) | |

- A key in Redis (`reminders:<date>`) makes sure the reminders go out once per day, even with two copies of the service. If the service or Redis is off at 9:00, that day has no reminders.

## 31 Dec 2026: Excel and PDF exports (not committed)

| Service | Change | Files | Why |
|---|---|---|---|
| employee | `GET /api/employees/export`, `/api/attendance/export?month=`, `/api/payroll/runs/{id}/export`, all with `?format=XLSX` or `PDF` (HR, ADMIN) | `ExportController`, `ExportService`, `ExportServiceImpl`, `ExportFormat`, `ExportFile` (new) | HR can download the data |
| employee | One class turns any table into an Excel or PDF file | `TableFileService` (new) | The three exports share the same code |
| employee | Library Apache POI | `pom.xml` | Java can't create Excel files without a library |
| employee | Query for everyone's attendance in a date range | `AttendanceRepository` | One query for the month |
| employee | Tests | `ExportTests` (new) | |

- The PDF font has no Hindi letters or the rupee sign: they would be missing in the file.

## 31 Dec 2026: no admin in the attrition list (not committed)

| Service | Change | Files | Why |
|---|---|---|---|
| employee | People with the ADMIN role are not in the attrition list and the dashboard numbers | `EmployeeRepository` (`findAdminEmployeeIds`), `InsightServiceImpl` | The admin account runs the system, it is not a person who may leave |
| employee | Test | `AttritionListTests` (new) | |

- Reads the roles from auth-service's tables, so both services must use the same database (the audit log needs this too).

## 31 Dec 2026: CI, production Compose and Kubernetes (not committed)

| Service | Change | Files | Why |
|---|---|---|---|
| all | GitHub Actions: tests of the three services with Postgres and Redis, frontend build, Docker images, chart check | `.github/workflows/ci.yml` (new) | Errors are found before a merge |
| all | Production settings: only the frontend has a port; SQL logs and password links in logs are off; Swagger stays on for the evaluators | `docker-compose.prod.yml` (new) | Nothing internal is reachable from outside |
| all | Helm chart with HPA, Prometheus and Grafana, and the same as plain YAML | `deploy/helm/nexushr`, `deploy/k8s`, `deploy/README.md` (new) | Run on Kubernetes |

- No Java code changed. The gateway already answers 403 when another website opens `/ws`, because its CORS rule (`FRONTEND_ORIGIN`) also covers WebSockets.
- Not done yet: `/actuator/prometheus` in the services. Until then `monitoring.appMetrics` stays `false`.

## 30 Dec 2026: demo data (not committed)

| Service | Change | Files | Why |
|---|---|---|---|
| database | Optional demo data, started by hand. No Java code, table or migration changed | `deploy/postgres/demo-seed.sql` (new) | Screens and roles can be tested with realistic data |

- It is not a Flyway migration on purpose: a migration would also run on a real server.
- The holidays and payroll formula are copied from employee-service. If those change, change the script too.

## 30 Dec 2026: one Docker project name (not committed)

| Service | Change | Files | Why |
|---|---|---|---|
| all | Project name `nexushr`, no `container_name`; containers are now `nexushr-<service>-1` | `docker-compose.yml` | The names were mixed |
| all | Volumes keep their old names (`nexushrproject_...`) | `docker-compose.yml` | A new project name would open a different database |

## 30 Dec 2026: notice period and faster AI fallback (not committed)

| Service | Change | Files | Why |
|---|---|---|---|
| employee | People in their notice period can check in and out, and are counted in the attendance summaries | `AttendanceServiceImpl`, `EmployeeRepository` | They work until their exit date; payroll counted them as absent |
| employee | People in their notice period can apply for leave, with the same rules as ACTIVE | `LeaveRequestServiceImpl` | They still work until their exit date |
| employee | Leave can not end after the employee's exit date | `LeaveRequestServiceImpl` | After that day they no longer work here |
| employee | Ollama must send JSON (`format: json`); the model stays in memory for 30 minutes (`keep-alive`) | `application.yml` | The model forgot the last `}`, so Java could not read the answer; loading the model is slow |
| employee | Prompt: only the warning signs as reasons, always "the employee"; repeated reasons are removed (`distinct`) | `AttritionPredictionServiceImpl` | The AI added wrong reasons and guessed the gender from names |
| employee | A failed AI call is not retried (`spring.ai.retry.max-attempts: 0`) | `application.yml` | The retries took longer than the gateway's 60 second limit, so the page got a 504 |
| employee | Tests with mocks | `AttendanceRulesTests`, `LeaveRulesTests`, `AiFallbackTests` (new) | |

- Days missed before this fix still count as absent.
- The exit date is only saved when HR marks someone as exited. Until notice-period employees get a planned exit date, the leave check has nothing to compare with.

## 30 Dec 2026: Redis password in Docker (not committed)

| Service | Change | Files | Why |
|---|---|---|---|
| redis | Starts with `--requirepass`; the health check logs in | `docker-compose.yml` | Redis was open without a password |
| gateway, auth, employee | All use `SPRING_DATA_REDIS_HOST`, `_PORT` and `_PASSWORD` | `docker-compose.yml` | Same names everywhere; no Java or `application.yml` change needed |

- `REDIS_PASSWORD` in `.env` is required. A service started outside Docker against this Redis needs `SPRING_DATA_REDIS_PASSWORD`.

## 29 Dec 2026: message for a failed login (not committed)

| Service | Change | Files | Why |
|---|---|---|---|
| auth | A wrong email or password, or an invalid refresh token, gives 401 with a JSON message | `GlobalException` | The 401 had an empty body |

## 29 Dec 2026: Docker Compose fixes (not committed)

| Service | Change | Files | Why |
|---|---|---|---|
| all | Build folders point to `Backend NexusHR/`; secrets have no default value | `docker-compose.yml` | The old folders do not exist; a missing secret now stops the start with a clear message |
| all | Database, Redis and backend ports open only on this computer (`127.0.0.1`) | `docker-compose.yml` | Only this computer should reach them |
| gateway | Service addresses, `FRONTEND_ORIGIN`, `SERVER_FORWARD_HEADERS_STRATEGY` | `docker-compose.yml` | `localhost` inside a container is the container itself; all users would share one rate limit |
| auth | `JWT_SECRET`, Redis host, mail settings, `FRONTEND_URL`; `DB_URL` without `currentSchema=auth` | `docker-compose.yml` | Could not start; its tables are in `public` |
| employee | `JWT_SECRET`, `APP_AUTH_URL`, uploads volume; Ollama is optional | `docker-compose.yml` | Could not start; documents were lost when the container was recreated |

## 29 Dec 2026: audit log for accounts (not committed)

| Service | Change | Files | Why |
|---|---|---|---|
| auth | Role changes, enable/disable, forgot-password requests and password resets are logged | `AccountAuditAspect` (new), `AuditAction`, `AuditLogService`, `AuditLogServiceImpl`, `LoginAuditAspect` | These decide who can get into the system |
| employee | The new actions can be used in the `action` filter | `AuditAction` | |
| employee | Calls to auth-service also pass on `X-Client-IP` | `FeignConfig` | An employee exit disables the login; the entry would show the wrong address |
| auth | Tests without a database | `AccountAuditTests` (new) | |

- A refused change and a wrong or expired reset link are not logged.
- A forgot-password request is logged also when no account has that email. The answer to the user stays the same.

## 29 Dec 2026: rate limiting (not committed)

| Service | Change | Files | Why |
|---|---|---|---|
| gateway | Limits per IP address and route, counted in Redis: login 10 at once then 10 per minute, forgot-password 3 at once then 1 per minute, all other routes 50 per second (peaks of 100) | `application.yml`, `RateLimitConfig` (new), `pom.xml` (Redis) | Stops password guessing and email spam |
| gateway | 429 has a JSON body with `status`, `message`, `timeStamp` | `TooManyRequestsFilter` (new) | The default body is empty, so the frontend had no message to show |
| gateway | Sends the client's address to the services as `X-Client-IP`; a value from the client is replaced | `ClientIpFilter` (new) | The services only saw the gateway's address |
| gateway | Tests with a mock limiter (no Redis needed) | `RateLimitTests`, `BehindProxyTests` (new) | |

- If Redis is down, requests are allowed (after a wait of about 1 second).
- People in one office often share one IP address, so they also share the limits.
- Behind a proxy such as nginx, `SERVER_FORWARD_HEADERS_STRATEGY=native` is needed, or all users share one limit.

## 29 Dec 2026: audit logs (not committed)

| Service | Change | Files | Why |
|---|---|---|---|
| employee | New table `employee.audit_logs` | `V14__create_audit_logs.sql`, `AuditLog`, `AuditLogRepository`, `AuditAction` (new) | Who did what, when and from where |
| employee | `@Audited` on a service method writes the entry (AOP) | `Audited`, `AuditAspect` (new), `pom.xml` (aspectj) | One place for the logging code, no copy-paste |
| employee | The entry is saved in the same transaction as the action | `TransactionConfig`, `AuditLogServiceImpl` (new) | No change without its log entry, and no entry for a change that was rolled back |
| employee | Logged: employee create, update, skills, approve, offboard, exit; leave approve, reject; salary change; payroll create, process, pay, delete; document verify | `EmployeeServiceImpl`, `LeaveRequestServiceImpl`, `PayrollServiceImpl`, `EmployeeDocumentServiceImpl` | |
| employee | `GET /api/audit-logs`, ADMIN only. Optional: `action`, `user` (part of the email), `from`, `to` (dates, India time, both included), `page`, `size` (max 100) | `AuditLogController`, `AuditLogService`, `AuditLogResponseDto` (new) | |
| auth | Login, failed login and logout go to the same table | `LoginAuditAspect`, `AuditLogServiceImpl` (new), `AuditLogService`, `pom.xml` (aspectj) | A failed login must stay logged although its transaction is rolled back, so this runs outside the transaction |
| gateway | Route for `/api/audit-logs` | `application.yml` | |
| both | Tests without a database | `AuditLogTests`, `LoginAuditTests` (new) | |

- auth-service writes into employee-service's table. This works because both use one database. If the table is missing, login still works and only the entry is lost.
- The old table `public.audit_log` and its `AuditLog` entity in auth-service were never used. They are still there.

## 27 Dec 2026: payslip PDF compile fix (committed in `e426685`)

| Service | Change | Files | Why |
|---|---|---|---|
| employee | Record field `pdfContent` renamed to `content` | `PayslipPdf` | The controller calls `pdf.content()`, so the code did not compile |

The rest of the payslip PDF download (`GET .../payslips/{payslipId}/pdf`) was made by the user.

## 27 Dec 2026: leave rules (committed in `a931ca4`)

| Service | Change | Files | Why |
|---|---|---|---|
| employee | Leave days skip holidays too, not only weekends | `LeaveRequestServiceImpl` | A holiday used up a day of the balance |
| employee | The pending list has no own requests, also for HR and ADMIN | `LeaveRequestServiceImpl` | Nobody can decide their own leave, so the buttons always failed |
| employee | Tests for leave days, self-approval and team rules (no database needed) | `LeaveRulesTests` (new) | |

Already there before: nobody can approve or reject their own leave, and a manager only their team's.
Old requests keep their saved number of days.

## 26 Dec 2026: attendance rules (committed in `a931ca4`)

| Service | Change | Files | Why |
|---|---|---|---|
| employee | Office start, full/half day hours and holidays are settings (`app.attendance`) | `application.yml`, `AttendanceProperties` (new), `EmployeeServiceApplication` | They were hard-coded |
| employee | Check-out: 8h+ = PRESENT/LATE, 4h to under 8h = HALF_DAY, under 4h = ABSENT | `AttendanceServiceImpl` | 0 minutes counted as a half day |
| employee | Every night at 00:05 (India) past days without a check-out become HALF_DAY | `AttendanceServiceImpl`, `AttendanceRepository`, `EmployeeServiceApplication` | They counted as a full day |
| employee | Weekends and holidays are skipped in absent days, payroll and attrition | `AttendanceServiceImpl`, `PayrollServiceImpl`, `InsightServiceImpl` | A short Saturday would have cost a day's pay |
| employee | A half day loses half a day's pay; new column `payslips.half_days` | `PayrollServiceImpl`, `Payslip`, `PayslipResponseDto`, `AttendanceService`, `V13__payslip_half_days.sql` | Half days were paid in full |
| employee | Attendance % starts at the employee's joining date (at most 60 days back) and stops at the exit date | `InsightServiceImpl`, `AttendanceRepository` | It started at the first check-in of anyone |
| employee | Tests for these rules (no database needed) | `AttendanceRulesTests` (new) | |

## 26 Dec 2026 and earlier (committed in `2a839f6`)

| Service | Change | Files | Why |
|---|---|---|---|
| employee | Employee list cache is cleared after a change is committed | `EmployeeServiceImpl` | New or approved employees could be missing for 5 minutes |
| employee | `@Valid` when creating an employee | `EmployeeController` | The DTO rules were never checked |
| employee | Managers see only their direct reports (employees, attendance) | `EmployeeServiceImpl`, `AttendanceServiceImpl`, `EmployeeRepository`, `AttendanceRepository`, their services and controllers, `AdminDashboardServiceImpl` | Managers could see everyone |
| employee | `skills` added to the employee answer (null in the list) | `EmployeeResponseDto`, `EmployeeServiceImpl` | My profile shows skills |
| employee | `markAllAsRead` is a normal transaction, not read-only | `NotificationServiceImpl` | It writes data |
| employee | Check-out uses India time, like check-in | `AttendanceServiceImpl` | The two times could use different time zones |
| auth | Public registration removed | `AuthController`, `SecurityConfig` | HR creates employees; the login is created automatically |
| employee | `GET /api/employees/{id}` only for ADMIN, HR, MANAGER | `EmployeeController` | Any employee could open anyone's data |

Also in that work, but made by the user (not by Claude): `gson` in `pom.xml`, `RedisConfig.java`, Redis settings in `application.yml`, the 401 entry point in employee-service `SecurityConfig`.
