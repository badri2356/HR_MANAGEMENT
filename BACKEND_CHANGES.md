# Backend changes

Newest first. Add an entry after every backend change: what, file, why.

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
