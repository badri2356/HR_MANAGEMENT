-- Demo data for NexusHR: departments, employees, logins, attendance, leave, payroll, goals, reviews,
-- pulse checks and notifications. For demos and tests only, never for a real company database.
--
-- docker compose exec postgres sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB -f /scripts/demo-seed.sql'
--
-- * Safe to run again. It only inserts what is missing. The one update: it adds the check-out to its own
--   attendance rows of an earlier day. Running it on a later day adds the attendance of the new days.
-- * It never deletes, and it does not touch other accounts (your Admin) or the audit logs.
-- * Every row it makes has created_by = 'demo-seed.sql'.
-- * Demo logins have no password, so nobody can log in until you set one with a reset link (see the README).
-- * Emails end with .example, a domain that can never exist, so no real person gets an email.

\set ON_ERROR_STOP on
\set QUIET on
SET client_encoding = 'UTF8';
SET client_min_messages = warning;

BEGIN;

SELECT pg_advisory_xact_lock(hashtext('demo-seed.sql')) \g /dev/null

-- ---------- Helpers (temporary: gone when psql closes) ----------

-- Same rule as AttendanceProperties.isWorkingDay. Keep the holidays the same as in employee-service application.yml
CREATE FUNCTION pg_temp.is_working_day(d date) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
    SELECT extract(isodow FROM d) < 6 AND d NOT IN (DATE '2026-12-25', DATE '2027-01-26')
$$;

CREATE FUNCTION pg_temp.working_days(from_day date, to_day date) RETURNS integer LANGUAGE sql IMMUTABLE AS $$
    SELECT count(*)::int FROM generate_series(from_day::timestamp, to_day::timestamp, interval '1 day') g
    WHERE pg_temp.is_working_day(g::date)
$$;

-- Same rounding as PayrollServiceImpl.money (HALF_DOWN: exactly half a paisa is rounded down)
CREATE FUNCTION pg_temp.money(amount numeric) RETURNS numeric LANGUAGE sql IMMUTABLE AS $$
    SELECT round(ceil(amount * 100 - 0.5) / 100, 2)
$$;

-- A "random" number from 0 to 99 that is always the same for the same text
CREATE FUNCTION pg_temp.pick(seed text) RETURNS integer LANGUAGE sql IMMUTABLE AS $$
    SELECT ('x' || substr(md5(seed), 1, 7))::bit(28)::int % 100
$$;

-- ---------- Departments ----------

INSERT INTO employee.departments (name, created_at, updated_at, created_by, version)
SELECT name, now(), now(), 'demo-seed.sql', 0
FROM (VALUES ('Engineering'), ('Human Resources'), ('Finance'), ('Sales'), ('Marketing')) d(name)
ON CONFLICT (name) DO NOTHING;

-- ---------- Employees ----------
-- skip_pct: how often this person is absent without leave (percent of working days)

CREATE TEMP TABLE demo_people ON COMMIT DROP AS
SELECT 'EMP-DEMO' || lpad(no::text, 4, '0') AS code,
       lower(first_name || '.' || last_name) || '@nexushr.example' AS email,
       '+91 ' || lpad(no::text, 10, '0') AS phone,          -- starts with 0: not a real mobile number
       p.*
FROM (VALUES
    ( 1, 'Priya',  'Nair',     'Engineering',     'Engineering Manager',  'FULL_TIME',  'ACTIVE',        DATE '2022-04-11', NULL,    'MANAGER',  85000, 34000, 21000,  1, ARRAY['Java', 'Microservices', 'SQL']),
    ( 2, 'Kavita', 'Rao',      'Human Resources', 'HR Manager',           'FULL_TIME',  'ACTIVE',        DATE '2021-09-06', NULL,    'HR',       70000, 28000, 17000,  0, ARRAY['Recruitment', 'Payroll', 'Employee Relations']),
    ( 3, 'Suresh', 'Menon',    'Finance',         'Finance Manager',      'FULL_TIME',  'ACTIVE',        DATE '2021-02-15', NULL,    'MANAGER',  75000, 30000, 18000,  1, ARRAY['Accounting', 'Taxation', 'Excel']),
    ( 4, 'Vikram', 'Singh',    'Sales',           'Sales Manager',        'FULL_TIME',  'ACTIVE',        DATE '2022-08-01', NULL,    'MANAGER',  68000, 27200, 22000,  2, ARRAY['Negotiation', 'CRM']),
    ( 5, 'Meera',  'Pillai',   'Marketing',       'Marketing Manager',    'FULL_TIME',  'ACTIVE',        DATE '2023-01-16', NULL,    'MANAGER',  66000, 26400, 16000,  1, ARRAY['Brand Strategy', 'Analytics']),
    ( 6, 'Rohit',  'Sharma',   'Engineering',     'Software Engineer',    'FULL_TIME',  'ACTIVE',        DATE '2024-06-03', 'Priya', 'EMPLOYEE', 42000, 16800, 11200,  2, ARRAY['Java', 'Spring Boot', 'SQL']),
    ( 7, 'Ananya', 'Iyer',     'Engineering',     'Senior Engineer',      'FULL_TIME',  'ACTIVE',        DATE '2023-03-20', 'Priya', 'EMPLOYEE', 58000, 23200, 14800,  1, ARRAY['React', 'TypeScript', 'SQL']),
    ( 8, 'Karan',  'Mehta',    'Engineering',     'Software Engineer',    'FULL_TIME',  'ACTIVE',        DATE '2026-08-03', 'Priya', 'EMPLOYEE', 38000, 15200,  9800, 25, ARRAY['Java']),
    ( 9, 'Sneha',  'Patil',    'Engineering',     'QA Engineer',          'FULL_TIME',  'ACTIVE',        DATE '2024-11-18', 'Priya', 'EMPLOYEE', 36000, 14400,  9600,  2, ARRAY['Selenium', 'SQL']),
    (10, 'Arjun',  'Reddy',    'Engineering',     'Engineering Intern',   'INTERN',     'ACTIVE',        DATE '2026-07-20', 'Priya', 'EMPLOYEE', 18000,     0,  2000,  3, ARRAY['React']),
    (11, 'Neha',   'Joshi',    'Human Resources', 'HR Executive',         'FULL_TIME',  'ACTIVE',        DATE '2024-02-05', 'Kavita','EMPLOYEE', 34000, 13600,  8400,  2, ARRAY['Employee Relations', 'Payroll']),
    (12, 'Imran',  'Sheikh',   'Human Resources', 'Recruiter',            'FULL_TIME',  'ACTIVE',        DATE '2025-05-12', 'Kavita','EMPLOYEE', 32000, 12800,  8200,  3, ARRAY['Recruitment']),
    (13, 'Divya',  'Kapoor',   'Finance',         'Senior Accountant',    'FULL_TIME',  'ACTIVE',        DATE '2023-07-10', 'Suresh','EMPLOYEE', 45000, 18000, 11000,  1, ARRAY['Accounting', 'Excel']),
    (14, 'Manoj',  'Das',      'Finance',         'Accounts Executive',   'FULL_TIME',  'ACTIVE',        DATE '2025-01-13', 'Suresh','EMPLOYEE', 30000, 12000,  7500, 12, ARRAY['Accounting', 'Excel']),
    (15, 'Pooja',  'Verma',    'Sales',           'Account Executive',    'FULL_TIME',  'ACTIVE',        DATE '2024-04-22', 'Vikram','EMPLOYEE', 33000, 13200, 12000,  2, ARRAY['CRM', 'Presentation']),
    (16, 'Rahul',  'Gupta',    'Sales',           'Sales Executive',      'FULL_TIME',  'ACTIVE',        DATE '2025-09-01', 'Vikram','EMPLOYEE', 28000, 11200,  9000,  4, ARRAY['Lead Generation']),
    (17, 'Fatima', 'Khan',     'Sales',           'Sales Executive',      'FULL_TIME',  'NOTICE_PERIOD', DATE '2023-10-09', 'Vikram','EMPLOYEE', 31000, 12400,  9600,  6, ARRAY['CRM', 'Negotiation']),
    (18, 'Aditya', 'Bose',     'Marketing',       'Content Strategist',   'FULL_TIME',  'ACTIVE',        DATE '2024-09-16', 'Meera', 'EMPLOYEE', 35000, 14000,  9000,  2, ARRAY['Content Writing', 'SEO']),
    (19, 'Ritu',   'Malhotra', 'Marketing',       'Graphic Designer',     'CONTRACTOR', 'ACTIVE',        DATE '2026-03-02', 'Meera', 'EMPLOYEE', 40000,     0,  5000,  3, ARRAY['Figma', 'Illustrator']),
    (20, 'Nikhil', 'Jain',     'Engineering',     'Software Engineer',    'FULL_TIME',  'ONBOARDING',    DATE '2027-01-04', 'Priya', 'EMPLOYEE', NULL,   NULL,  NULL,  0, ARRAY['Java', 'React']),
    (21, 'Deepak', 'Kumar',    'Sales',           'Sales Executive',      'FULL_TIME',  'EXITED',        DATE '2024-01-08', 'Vikram','EMPLOYEE', NULL,   NULL,  NULL,  5, ARRAY['CRM'])
) p(no, first_name, last_name, department, designation, employment_type, status, joining_date, manager, role,
    basic, hra, allowances, skip_pct, skills);

INSERT INTO employee.employees (employee_code, first_name, last_name, email, phone, designation, employment_type, status,
                                joining_date, exit_date, exit_reason, department_id, created_at, updated_at, created_by, version)
SELECT p.code, p.first_name, p.last_name, p.email, p.phone, p.designation, p.employment_type, p.status, p.joining_date,
       CASE WHEN p.status = 'EXITED' THEN DATE '2026-10-16' END,
       CASE WHEN p.status = 'EXITED' THEN 'Moved to another city' END,
       d.id, least(p.joining_date - 7, DATE '2026-12-28'), now(), 'demo-seed.sql', 0
FROM demo_people p
JOIN employee.departments d ON d.name = p.department
ORDER BY p.no
ON CONFLICT DO NOTHING;

-- From here on, only employees made by this script are used
CREATE TEMP TABLE demo_emp ON COMMIT DROP AS
SELECT e.id, e.email, e.first_name, e.last_name, e.status, e.joining_date, e.exit_date, e.manager_id, e.user_id,
       p.code, p.manager, p.role, p.basic, p.hra, p.allowances, p.skip_pct, p.skills, p.employment_type
FROM demo_people p
JOIN employee.employees e ON e.employee_code = p.code AND e.created_by = 'demo-seed.sql';

-- Skills and managers: only for employees that are new (they have no login yet), so later changes in the app stay
INSERT INTO employee.employee_skills (employee_id, skill)
SELECT e.id, unnest(e.skills) FROM demo_emp e WHERE e.user_id IS NULL
ON CONFLICT DO NOTHING;

UPDATE employee.employees e
SET manager_id = m.id
FROM demo_emp d
JOIN demo_emp m ON m.first_name = d.manager
WHERE e.id = d.id AND d.user_id IS NULL AND e.manager_id IS NULL;

UPDATE demo_emp d SET manager_id = e.manager_id FROM employee.employees e WHERE e.id = d.id;

-- ---------- Logins (no password) ----------

WITH new_users AS (
    INSERT INTO public.users (email, status, employee_id, failed_attempts, invitation_pending, created_at, updated_at, created_by, version)
    SELECT email, CASE WHEN status = 'EXITED' THEN 'DISABLED' ELSE 'ACTIVE' END, id, 0, TRUE, now(), now(), 'demo-seed.sql', 0
    FROM demo_emp
    WHERE user_id IS NULL
    ON CONFLICT DO NOTHING
    RETURNING id, email
)
INSERT INTO public.user_roles (user_id, role_id)
SELECT u.id, r.id
FROM new_users u
JOIN demo_emp e ON e.email = u.email
JOIN public.roles r ON r.name = e.role;

UPDATE employee.employees e
SET user_id = u.id
FROM public.users u
WHERE u.employee_id = e.id AND e.user_id IS NULL
  AND e.created_by = 'demo-seed.sql' AND u.created_by = 'demo-seed.sql';

-- ---------- Salaries ----------

INSERT INTO employee.salary_structures (employee_id, basic, hra, allowances, pf_applicable, created_at, updated_at, created_by, version)
SELECT id, basic, hra, allowances, employment_type = 'FULL_TIME', now(), now(), 'demo-seed.sql', 0
FROM demo_emp
WHERE basic IS NOT NULL
ON CONFLICT (employee_id) DO NOTHING;

-- ---------- Leave requests ----------
-- Only for employees without demo leaves, so leaves you approve or cancel in the app are not added again

INSERT INTO employee.leave_requests (employee_id, leave_type, from_date, to_date, days, reason, status, decided_by,
                                     created_at, updated_at, created_by, version)
SELECT e.id, l.type, l.from_date, l.to_date, pg_temp.working_days(l.from_date, l.to_date), l.reason, l.status,
       CASE WHEN l.status IN ('APPROVED', 'REJECTED') THEN coalesce(m.email, 'kavita.rao@nexushr.example') END,
       t.applied_at, t.applied_at, 'demo-seed.sql', 0
FROM (VALUES
    ('Rohit',  'CASUAL', DATE '2026-10-12', DATE '2026-10-13', 'APPROVED',  'Family function'),
    ('Rohit',  'SICK',   DATE '2026-11-18', DATE '2026-11-18', 'APPROVED',  'Fever'),
    ('Rohit',  'EARNED', DATE '2027-01-14', DATE '2027-01-15', 'PENDING',   'Pongal with family'),
    ('Rohit',  'CASUAL', DATE '2027-01-25', DATE '2027-01-27', 'APPROVED',  'Short trip around Republic Day'),
    ('Priya',  'EARNED', DATE '2026-10-22', DATE '2026-10-23', 'APPROVED',  'Personal work'),
    ('Priya',  'CASUAL', DATE '2027-01-11', DATE '2027-01-11', 'PENDING',   'Bank and passport work'),
    ('Ananya', 'SICK',   DATE '2026-11-09', DATE '2026-11-10', 'APPROVED',  'Viral infection'),
    ('Ananya', 'CASUAL', DATE '2026-12-24', DATE '2026-12-28', 'APPROVED',  'Christmas holidays'),
    ('Karan',  'SICK',   DATE '2026-10-20', DATE '2026-10-21', 'APPROVED',  'Migraine'),
    ('Karan',  'CASUAL', DATE '2026-11-12', DATE '2026-11-13', 'APPROVED',  'Urgent work at home'),
    ('Karan',  'SICK',   DATE '2026-12-07', DATE '2026-12-08', 'APPROVED',  'Not feeling well'),
    ('Sneha',  'CASUAL', DATE '2026-11-27', DATE '2026-11-27', 'REJECTED',  'Shopping (release day)'),
    ('Sneha',  'EARNED', DATE '2026-12-28', DATE '2026-12-31', 'APPROVED',  'Year-end vacation'),
    ('Arjun',  'CASUAL', DATE '2027-01-04', DATE '2027-01-05', 'PENDING',   'College exam'),
    ('Neha',   'SICK',   DATE '2026-12-03', DATE '2026-12-03', 'APPROVED',  'Dental treatment'),
    ('Neha',   'CASUAL', DATE '2027-01-08', DATE '2027-01-08', 'PENDING',   'House shifting'),
    ('Imran',  'EARNED', DATE '2026-11-23', DATE '2026-11-25', 'CANCELLED', 'Trip was cancelled'),
    ('Divya',  'EARNED', DATE '2026-12-21', DATE '2026-12-24', 'APPROVED',  'Wedding in the family'),
    ('Divya',  'EARNED', DATE '2027-01-18', DATE '2027-01-20', 'PENDING',   'Visit to parents'),
    ('Manoj',  'SICK',   DATE '2026-10-28', DATE '2026-10-28', 'APPROVED',  'Food poisoning'),
    ('Pooja',  'CASUAL', DATE '2027-01-06', DATE '2027-01-06', 'PENDING',   'Parent-teacher meeting'),
    ('Rahul',  'CASUAL', DATE '2026-10-05', DATE '2026-10-06', 'APPROVED',  'Sister''s engagement'),
    ('Fatima', 'EARNED', DATE '2026-11-02', DATE '2026-11-06', 'APPROVED',  'Family vacation'),
    ('Aditya', 'EARNED', DATE '2026-12-10', DATE '2026-12-11', 'REJECTED',  'Long weekend (campaign launch)'),
    ('Ritu',   'SICK',   DATE '2026-12-14', DATE '2026-12-15', 'APPROVED',  'Back pain')
) l(first_name, type, from_date, to_date, status, reason)
JOIN demo_emp e ON e.first_name = l.first_name
LEFT JOIN demo_emp m ON m.id = e.manager_id
CROSS JOIN LATERAL (
    -- Sick leave is applied for on the day itself, other leave a week before
    SELECT least(((CASE WHEN l.type = 'SICK' THEN l.from_date ELSE l.from_date - 7 END) + TIME '09:00')
                 AT TIME ZONE 'Asia/Kolkata', now()) AS applied_at
) t
WHERE NOT EXISTS (SELECT 1 FROM employee.leave_requests x WHERE x.employee_id = e.id AND x.created_by = 'demo-seed.sql');

-- ---------- Attendance ----------
-- From 1 October 2026 until today, India time. No row = absent, the same as in the app.
-- Priya, Rohit and Kavita get no row for today, so you can test check-in with them.

INSERT INTO employee.attendance (employee_id, work_date, check_in_time, check_out_time, worked_minutes, attendance_status,
                                 created_at, updated_at, created_by, version)
SELECT a.employee_id, a.day, a.check_in,
       CASE WHEN a.finished THEN a.check_out END,
       CASE WHEN a.finished THEN a.worked END,
       CASE WHEN a.finished AND a.kind = 'HALF_DAY' THEN 'HALF_DAY'
            WHEN a.check_in > TIME '09:45' THEN 'LATE' ELSE 'PRESENT' END,
       (a.day + a.check_in) AT TIME ZONE 'Asia/Kolkata',
       (a.day + CASE WHEN a.finished THEN a.check_out ELSE a.check_in END) AT TIME ZONE 'Asia/Kolkata',
       'demo-seed.sql', 0
FROM (
    SELECT s.*, s.check_in + make_interval(mins => s.worked) AS check_out,
           s.day + s.check_in + make_interval(mins => s.worked) <= s.local_now AS finished
    FROM (
        SELECT k.*,
               -- LATE is 09:46 to 10:35, everybody else 09:05 to 09:44
               CASE WHEN k.kind = 'LATE' THEN TIME '09:46' + make_interval(mins => pg_temp.pick(k.key || 'in') / 2)
                    ELSE TIME '09:05' + make_interval(mins => pg_temp.pick(k.key || 'in') * 2 / 5) END AS check_in,
               -- Half day: 4h10 to 7h28. Full day: 8h05 to 9h11
               CASE WHEN k.kind = 'HALF_DAY' THEN 250 + pg_temp.pick(k.key || 'work') * 2
                    ELSE 485 + pg_temp.pick(k.key || 'work') * 2 / 3 END AS worked
        FROM (
            SELECT e.id AS employee_id, g::date AS day, n.local_now, e.code || g::date AS key,
                   CASE WHEN pg_temp.pick(e.code || g::date || 'kind') < 4 THEN 'HALF_DAY'
                        WHEN pg_temp.pick(e.code || g::date || 'kind') < 15 THEN 'LATE'
                        ELSE 'FULL' END AS kind
            FROM (SELECT now() AT TIME ZONE 'Asia/Kolkata' AS local_now) n
            CROSS JOIN demo_emp e
            CROSS JOIN LATERAL generate_series(
                greatest(e.joining_date, DATE '2026-10-01')::timestamp,
                least(e.exit_date, n.local_now::date)::timestamp, interval '1 day') g
            WHERE e.status IN ('ACTIVE', 'NOTICE_PERIOD', 'EXITED')
              AND pg_temp.is_working_day(g::date)
              AND pg_temp.pick(e.code || g::date || 'absent') >= e.skip_pct
              AND (g::date < n.local_now::date
                   OR (e.status = 'ACTIVE' AND e.first_name NOT IN ('Priya', 'Rohit', 'Kavita')))
              AND NOT EXISTS (SELECT 1 FROM employee.leave_requests l
                              WHERE l.employee_id = e.id AND l.status = 'APPROVED'
                                AND g::date BETWEEN l.from_date AND l.to_date)
        ) k
    ) s
    WHERE s.day + s.check_in <= s.local_now          -- nobody checks in later than now
) a
-- A demo row from an earlier run without a check-out gets it now. Rows made in the app are never changed.
ON CONFLICT (employee_id, work_date) DO UPDATE
SET check_out_time = EXCLUDED.check_out_time, worked_minutes = EXCLUDED.worked_minutes,
    attendance_status = EXCLUDED.attendance_status, updated_at = EXCLUDED.updated_at,
    version = attendance.version + 1
WHERE attendance.created_by = 'demo-seed.sql'
  AND attendance.check_out_time IS NULL AND EXCLUDED.check_out_time IS NOT NULL;

-- ---------- Payroll: October and November 2026, paid ----------
-- Same formula as PayrollServiceImpl.calculatePayslip. December is left for you to run in the app.
-- A month that already has a payroll run is skipped.

CREATE TEMP TABLE demo_payslips ON COMMIT DROP AS
SELECT d.*, d.pf + d.professional_tax + d.tds AS total_deductions,
       greatest(d.gross_pay - (d.pf + d.professional_tax + d.tds), 0) AS net_pay
FROM (
    SELECT c.*, c.gross_earnings - c.loss_of_pay AS gross_pay,
           CASE WHEN c.pf_applicable THEN pg_temp.money(c.day_basic * (c.employed - c.unpaid) * 0.12) ELSE 0.00 END AS pf,
           CASE WHEN c.gross_earnings > c.loss_of_pay THEN 200.00 ELSE 0.00 END AS professional_tax,
           pg_temp.money((c.gross_earnings - c.loss_of_pay) * 0.05) AS tds
    FROM (
        SELECT b.*, pg_temp.money(b.day_salary * b.employed) AS gross_earnings,
               pg_temp.money(b.day_salary * b.unpaid) AS loss_of_pay
        FROM (
            SELECT mo.first_day, mo.working_days, e.id AS employee_id, s.basic, s.hra, s.allowances, s.pf_applicable,
                   w.employed, w.absent, w.half, w.absent + 0.5 * w.half AS unpaid,
                   round((s.basic + s.hra + s.allowances) / mo.working_days, 10) AS day_salary,
                   round(s.basic / mo.working_days, 10) AS day_basic
            FROM (SELECT f AS first_day, (f + interval '1 month - 1 day')::date AS last_day,
                         pg_temp.working_days(f, (f + interval '1 month - 1 day')::date) AS working_days
                  FROM (VALUES (DATE '2026-10-01'), (DATE '2026-11-01')) v(f)) mo
            JOIN demo_emp e ON e.status IN ('ACTIVE', 'NOTICE_PERIOD') AND e.joining_date <= mo.last_day
            JOIN employee.salary_structures s ON s.employee_id = e.id
            CROSS JOIN LATERAL (
                SELECT count(*)::int AS employed,
                       (count(*) FILTER (WHERE NOT on_leave AND (at.attendance_status IS NULL OR at.attendance_status = 'ABSENT')))::int AS absent,
                       (count(*) FILTER (WHERE NOT on_leave AND at.attendance_status = 'HALF_DAY'))::int AS half
                FROM generate_series(greatest(e.joining_date, mo.first_day)::timestamp, mo.last_day::timestamp, interval '1 day') g
                CROSS JOIN LATERAL (SELECT EXISTS (
                    SELECT 1 FROM employee.leave_requests l
                    WHERE l.employee_id = e.id AND l.status = 'APPROVED' AND g::date BETWEEN l.from_date AND l.to_date) AS on_leave) lv
                LEFT JOIN employee.attendance at ON at.employee_id = e.id AND at.work_date = g::date
                WHERE pg_temp.is_working_day(g::date)
            ) w
        ) b
    ) c
) d;

WITH new_runs AS (
    INSERT INTO employee.payroll_runs (year, month, status, working_days, employee_count, total_gross, total_deductions, total_net,
                                       processed_by, paid_by, created_at, updated_at, created_by, version)
    SELECT extract(year FROM first_day)::int, extract(month FROM first_day)::int, 'PAID', working_days, count(*),
           sum(gross_pay), sum(total_deductions), sum(net_pay), 'demo-seed.sql', 'demo-seed.sql',
           ((first_day + interval '1 month') + TIME '11:00') AT TIME ZONE 'Asia/Kolkata',
           ((first_day + interval '1 month') + TIME '15:00') AT TIME ZONE 'Asia/Kolkata', 'demo-seed.sql', 0
    FROM demo_payslips
    GROUP BY first_day, working_days
    ORDER BY first_day
    ON CONFLICT (year, month) DO NOTHING
    RETURNING id, year, month, created_at
)
INSERT INTO employee.payslips (payroll_run_id, employee_id, working_days, absent_days, half_days, basic, hra, allowances,
                               gross_earnings, loss_of_pay, gross_pay, pf, professional_tax, tds, total_deductions, net_pay,
                               created_at, updated_at, created_by, version)
SELECT r.id, p.employee_id, p.working_days, p.absent, p.half, p.basic, p.hra, p.allowances,
       p.gross_earnings, p.loss_of_pay, p.gross_pay, p.pf, p.professional_tax, p.tds, p.total_deductions, p.net_pay,
       r.created_at, r.created_at, 'demo-seed.sql', 0
FROM new_runs r
JOIN demo_payslips p ON p.first_day = make_date(r.year, r.month, 1);

-- ---------- Goals (100% = DONE, the same rule as in the app) ----------

INSERT INTO employee.goals (employee_id, title, progress, status, due_date, created_at, updated_at, created_by, version)
SELECT e.id, g.title, g.progress, g.status, g.due_date, TIMESTAMPTZ '2026-10-05 10:00+05:30', now(), 'demo-seed.sql', 0
FROM (VALUES
    ('Priya',  'Release the leave module without major bugs',  100, 'DONE',     DATE '2026-11-30'),
    ('Priya',  'Hire two backend engineers',                    50, 'ON_TRACK', DATE '2027-02-26'),
    ('Rohit',  'Build the payslip PDF download',               100, 'DONE',     DATE '2026-12-18'),
    ('Rohit',  'Reach 80% test coverage in employee-service',   60, 'ON_TRACK', DATE '2027-01-29'),
    ('Rohit',  'Finish the Spring Security course',             30, 'AT_RISK',  DATE '2027-01-15'),
    ('Ananya', 'Move all pages to TanStack Query',             100, 'DONE',     DATE '2026-12-11'),
    ('Ananya', 'Make every screen usable by keyboard',          70, 'ON_TRACK', DATE '2027-02-12'),
    ('Karan',  'Complete the onboarding tasks',                 45, 'BEHIND',   DATE '2026-11-30'),
    ('Karan',  'Fix ten open bugs in the attendance module',    20, 'AT_RISK',  DATE '2027-01-22'),
    ('Sneha',  'Automate the regression tests',                 75, 'ON_TRACK', DATE '2027-01-29'),
    ('Arjun',  'Build the employee search filter',              55, 'ON_TRACK', DATE '2027-01-20'),
    ('Kavita', 'Bring attrition below 10%',                     65, 'ON_TRACK', DATE '2027-03-31'),
    ('Neha',   'Digitise all employee files',                   80, 'ON_TRACK', DATE '2027-01-29'),
    ('Imran',  'Close five open positions',                     40, 'AT_RISK',  DATE '2027-01-31'),
    ('Suresh', 'Prepare the third-quarter audit',               85, 'ON_TRACK', DATE '2027-01-15'),
    ('Divya',  'Close the monthly books within five days',     100, 'DONE',     DATE '2026-12-07'),
    ('Manoj',  'Clear all pending vendor invoices',             35, 'BEHIND',   DATE '2026-12-31'),
    ('Vikram', 'Grow quarterly revenue by 15%',                 60, 'ON_TRACK', DATE '2027-03-31'),
    ('Pooja',  'Sign four new enterprise customers',            75, 'ON_TRACK', DATE '2027-02-26'),
    ('Rahul',  'Make 200 qualified sales calls',                50, 'ON_TRACK', DATE '2027-01-29'),
    ('Fatima', 'Hand over all customer accounts',               25, 'ON_TRACK', DATE '2027-01-22'),
    ('Meera',  'Launch the new company website',                70, 'ON_TRACK', DATE '2027-02-15'),
    ('Aditya', 'Publish twelve blog posts',                     58, 'ON_TRACK', DATE '2027-03-15'),
    ('Ritu',   'Finish the new brand guidelines',               90, 'ON_TRACK', DATE '2027-01-08')
) g(first_name, title, progress, status, due_date)
JOIN demo_emp e ON e.first_name = g.first_name
WHERE NOT EXISTS (SELECT 1 FROM employee.goals x WHERE x.employee_id = e.id AND x.created_by = 'demo-seed.sql');

-- ---------- Reviews (SELF: own, MANAGER: by the manager, PEER: same department) ----------

INSERT INTO employee.performance_review (employee_id, reviewer_id, type, rating, comments, created_at, updated_at, created_by, version)
SELECT e.id, r.id, v.type, v.rating, v.comments, v.written_at, v.written_at, 'demo-seed.sql', 0
FROM (VALUES
    ('Rohit',  'Ananya', 'PEER',    4, 'Helpful in code reviews and always on time.',                  TIMESTAMPTZ '2026-12-09 11:00+05:30'),
    ('Rohit',  'Priya',  'MANAGER', 4, 'Solid work on payslips. Next step: write more tests.',         TIMESTAMPTZ '2026-12-16 15:00+05:30'),
    ('Ananya', 'Ananya', 'SELF',    4, 'Good quarter. I want to take on more design work.',            TIMESTAMPTZ '2026-12-08 10:00+05:30'),
    ('Ananya', 'Priya',  'MANAGER', 5, 'Outstanding quality, and a mentor for the team.',              TIMESTAMPTZ '2026-12-16 15:30+05:30'),
    ('Karan',  'Karan',  'SELF',    3, 'I need more time to learn the code base.',                     TIMESTAMPTZ '2026-12-10 10:00+05:30'),
    ('Karan',  'Priya',  'MANAGER', 2, 'Often absent and behind on tasks. We agreed on weekly calls.', TIMESTAMPTZ '2026-12-17 12:00+05:30'),
    ('Sneha',  'Priya',  'MANAGER', 4, 'The automated tests save us a day per release.',               TIMESTAMPTZ '2026-12-17 14:00+05:30'),
    ('Arjun',  'Priya',  'MANAGER', 4, 'Learns fast and asks good questions.',                         TIMESTAMPTZ '2026-12-17 16:00+05:30'),
    ('Neha',   'Kavita', 'MANAGER', 4, 'Reliable, and trusted by the employees.',                      TIMESTAMPTZ '2026-12-15 11:00+05:30'),
    ('Imran',  'Neha',   'PEER',    4, 'Good contact with candidates.',                                TIMESTAMPTZ '2026-12-10 12:00+05:30'),
    ('Imran',  'Kavita', 'MANAGER', 3, 'Good effort, but hiring takes too long.',                      TIMESTAMPTZ '2026-12-15 12:00+05:30'),
    ('Divya',  'Suresh', 'MANAGER', 5, 'Books closed on time every month.',                            TIMESTAMPTZ '2026-12-14 11:00+05:30'),
    ('Manoj',  'Suresh', 'MANAGER', 3, 'Careful work, but too many open invoices.',                    TIMESTAMPTZ '2026-12-14 12:00+05:30'),
    ('Pooja',  'Vikram', 'MANAGER', 5, 'Best closing rate in the team.',                               TIMESTAMPTZ '2026-12-18 11:00+05:30'),
    ('Rahul',  'Vikram', 'MANAGER', 3, 'Many calls, but the follow-up must improve.',                  TIMESTAMPTZ '2026-12-18 12:00+05:30'),
    ('Fatima', 'Vikram', 'MANAGER', 4, 'We are sorry to see her go.',                                  TIMESTAMPTZ '2026-12-18 14:00+05:30'),
    ('Aditya', 'Ritu',   'PEER',    4, 'Clear briefs, easy to work with.',                             TIMESTAMPTZ '2026-12-11 11:00+05:30'),
    ('Aditya', 'Meera',  'MANAGER', 4, 'The blog traffic doubled.',                                    TIMESTAMPTZ '2026-12-15 15:00+05:30'),
    ('Ritu',   'Meera',  'MANAGER', 4, 'Strong designs, delivered quickly.',                           TIMESTAMPTZ '2026-12-15 16:00+05:30')
) v(first_name, reviewer, type, rating, comments, written_at)
JOIN demo_emp e ON e.first_name = v.first_name
JOIN demo_emp r ON r.first_name = v.reviewer
WHERE NOT EXISTS (SELECT 1 FROM employee.performance_review x WHERE x.employee_id = e.id AND x.created_by = 'demo-seed.sql');

-- ---------- Pulse checks: October 2026 until this month ----------
-- Rohit has not answered this month, so you can test the form with him

INSERT INTO employee.engagement_responses (employee_id, month, job_satisfaction, manager_support, work_life_balance, career_growth,
                                           created_at, updated_at, created_by, version)
SELECT e.id, to_char(g, 'YYYY-MM'),
       greatest(a.base - pg_temp.pick(k.key || 'job') / 60, 1), greatest(a.base - pg_temp.pick(k.key || 'manager') / 70, 1),
       greatest(a.base - pg_temp.pick(k.key || 'balance') / 45, 1), greatest(a.base - pg_temp.pick(k.key || 'growth') / 50, 1),
       t.answered_at, t.answered_at, 'demo-seed.sql', 0
FROM (SELECT now() AT TIME ZONE 'Asia/Kolkata' AS local_now) n
CROSS JOIN generate_series(TIMESTAMP '2026-10-01', n.local_now, interval '1 month') g
JOIN demo_emp e ON e.status IN ('ACTIVE', 'NOTICE_PERIOD') AND e.joining_date <= g::date
CROSS JOIN LATERAL (SELECT e.code || to_char(g, 'YYYY-MM') AS key) k
CROSS JOIN LATERAL (SELECT CASE WHEN e.first_name IN ('Karan', 'Fatima') THEN 3
                                WHEN pg_temp.pick(k.key) < 55 THEN 5 ELSE 4 END AS base) a
CROSS JOIN LATERAL (SELECT least((g + interval '4 days 11 hours') AT TIME ZONE 'Asia/Kolkata', now()) AS answered_at) t
WHERE NOT (e.first_name = 'Rohit' AND date_trunc('month', n.local_now) = g)
ON CONFLICT (employee_id, month) DO NOTHING;

-- ---------- Notifications (same texts as the app) ----------

INSERT INTO employee.notifications (recipient_email, type, title, message, is_read, created_at, updated_at, created_by, version)
SELECT n.email, n.type, n.title, n.message, n.is_read, n.created_at, n.created_at, 'demo-seed.sql', 0
FROM (
    SELECT m.email, 'LEAVE_APPLIED' AS type, 'New leave request' AS title,
           e.first_name || ' ' || e.last_name || ' applied for ' || l.leave_type || ' leave from ' || l.from_date || ' to ' || l.to_date || '.' AS message,
           FALSE AS is_read, l.created_at
    FROM employee.leave_requests l
    JOIN demo_emp e ON e.id = l.employee_id
    JOIN demo_emp m ON m.id = e.manager_id
    WHERE l.created_by = 'demo-seed.sql' AND l.status = 'PENDING'
    UNION ALL
    SELECT e.email, 'LEAVE_' || l.status, 'Leave ' || lower(l.status),
           'Your ' || l.leave_type || ' leave from ' || l.from_date || ' to ' || l.to_date || ' has been ' || lower(l.status) || '.',
           l.from_date < DATE '2026-12-01', l.created_at
    FROM employee.leave_requests l
    JOIN demo_emp e ON e.id = l.employee_id
    WHERE l.created_by = 'demo-seed.sql' AND l.status IN ('APPROVED', 'REJECTED')
    UNION ALL
    SELECT e.email, 'PAYROLL_PAID', 'Payslip ready',
           'Your payslip for ' || r.year || '-' || lpad(r.month::text, 2, '0') || ' is ready. Net pay: ₹' || p.net_pay || '.',
           r.month = 10, r.updated_at
    FROM employee.payslips p
    JOIN employee.payroll_runs r ON r.id = p.payroll_run_id
    JOIN demo_emp e ON e.id = p.employee_id
    WHERE p.created_by = 'demo-seed.sql'
) n
WHERE NOT EXISTS (SELECT 1 FROM employee.notifications x WHERE x.recipient_email = n.email AND x.created_by = 'demo-seed.sql')
ORDER BY n.created_at;

COMMIT;

-- ---------- Result ----------

\echo
\echo 'Rows in the database (demo = made by this script):'
SELECT what AS "table", count(*) FILTER (WHERE by = 'demo-seed.sql') AS demo, count(*) FILTER (WHERE by IS DISTINCT FROM 'demo-seed.sql') AS other
FROM (
    SELECT 'departments' AS what, created_by AS by FROM employee.departments
    UNION ALL SELECT 'employees', created_by FROM employee.employees
    UNION ALL SELECT 'logins', created_by FROM public.users
    UNION ALL SELECT 'salaries', created_by FROM employee.salary_structures
    UNION ALL SELECT 'attendance', created_by FROM employee.attendance
    UNION ALL SELECT 'leave requests', created_by FROM employee.leave_requests
    UNION ALL SELECT 'payroll runs', created_by FROM employee.payroll_runs
    UNION ALL SELECT 'payslips', created_by FROM employee.payslips
    UNION ALL SELECT 'goals', created_by FROM employee.goals
    UNION ALL SELECT 'reviews', created_by FROM employee.performance_review
    UNION ALL SELECT 'pulse checks', created_by FROM employee.engagement_responses
    UNION ALL SELECT 'notifications', created_by FROM employee.notifications
    UNION ALL SELECT 'audit logs', NULL FROM employee.audit_logs
) t
GROUP BY what ORDER BY what;

\echo 'Checks (every number must be 0):'
SELECT
    (SELECT count(*) FROM employee.employees e LEFT JOIN public.users u ON u.id = e.user_id AND u.employee_id = e.id
     WHERE e.created_by = 'demo-seed.sql' AND u.id IS NULL) AS employees_without_login,
    (SELECT count(*) FROM public.users u LEFT JOIN public.user_roles r ON r.user_id = u.id
     WHERE u.created_by = 'demo-seed.sql' AND r.user_id IS NULL) AS logins_without_role,
    (SELECT count(*) FROM employee.payroll_runs r WHERE r.created_by = 'demo-seed.sql'
        AND r.total_net <> (SELECT coalesce(sum(p.net_pay), 0) FROM employee.payslips p WHERE p.payroll_run_id = r.id)) AS wrong_payroll_totals,
    (SELECT count(*) FROM employee.attendance a JOIN employee.leave_requests l ON l.employee_id = a.employee_id
        AND l.status = 'APPROVED' AND a.work_date BETWEEN l.from_date AND l.to_date
     WHERE a.created_by = 'demo-seed.sql') AS attendance_during_leave;
