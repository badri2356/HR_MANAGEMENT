# Backend changes

Newest first. Add an entry after every backend change: what, file, why.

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
