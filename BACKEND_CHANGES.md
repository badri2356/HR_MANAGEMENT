# Backend changes

Newest first. Nothing here is committed yet. Add an entry after every backend change: what, file, why.

## 26 Dec 2026 and earlier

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

Also uncommitted, but made by the user (not by Claude): `gson` in `pom.xml`, `RedisConfig.java`, Redis settings in `application.yml`, the 401 entry point in employee-service `SecurityConfig`.
