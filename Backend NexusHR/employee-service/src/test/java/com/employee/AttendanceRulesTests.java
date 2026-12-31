package com.employee;

import com.employee.config.AttendanceProperties;
import com.employee.domain.entity.*;
import com.employee.domain.enums.*;
import com.employee.dtos.response.PayslipResponseDto;
import com.employee.repositories.*;
import com.employee.services.serviceImpl.AttendanceServiceImpl;
import com.employee.services.serviceImpl.InsightServiceImpl;
import com.employee.services.serviceImpl.PayrollServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;

import java.math.BigDecimal;
import java.time.*;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

// Office rules, without a database: the repositories are mocks.
class AttendanceRulesTests {

    private static final ZoneId INDIA = ZoneId.of("Asia/Kolkata");
    private static final YearMonth NOVEMBER = YearMonth.of(2025, 11);   // 20 weekdays, 1 Nov = Saturday
    private static final LocalDate HOLIDAY = LocalDate.of(2025, 11, 5); // a Wednesday

    private final AttendanceProperties rules = new AttendanceProperties(LocalTime.of(9, 45), 8, 4, Set.of(HOLIDAY));
    private final AttendanceRepository attendance = mock();
    private final EmployeeRepository employees = mock();
    private final LeaveRequestRepository leaves = mock();
    private final AttendanceServiceImpl service = new AttendanceServiceImpl(attendance, employees, leaves, rules);
    private Employee employee;

    @BeforeEach
    void setUp() {
        employee = new Employee();
        employee.setId(1L);
        employee.setFirstName("Test");
        employee.setLastName("Person");
        employee.setEmail("test@example.com");
        employee.setStatus(EmployeeStatus.ACTIVE);
        employee.setJoiningDate(LocalDate.of(2025, 1, 1));
        when(employees.findByEmail(anyString())).thenReturn(Optional.of(employee));
        when(attendance.save(any())).thenAnswer(call -> call.getArgument(0));
    }

    @ParameterizedTest
    @CsvSource({
            "0, PRESENT, ABSENT", "239, PRESENT, ABSENT", "240, PRESENT, HALF_DAY",      // 3h59, 4h
            "479, PRESENT, HALF_DAY", "480, PRESENT, PRESENT",                           // 7h59, 8h
            "239, LATE, ABSENT", "240, LATE, HALF_DAY", "479, LATE, HALF_DAY", "480, LATE, LATE"
    })
    void statusDependsOnWorkedMinutes(int minutes, AttendanceStatus checkIn, AttendanceStatus expected) {
        assertThat(rules.statusAtCheckOut(minutes, checkIn)).isEqualTo(expected);
    }

    @Test
    void checkOutRightAfterCheckInIsAbsent() {
        Attendance today = record(LocalDate.now(INDIA), AttendanceStatus.PRESENT);
        today.setCheckInTime(LocalTime.now(INDIA).withNano(0));
        when(attendance.findByEmployeeIdAndWorkDate(any(), any())).thenReturn(Optional.of(today));

        assertThat(service.checkOut("test@example.com").getStatus()).isEqualTo(AttendanceStatus.ABSENT);
    }

    @Test
    void forgottenCheckOutBecomesHalfDay() {
        Attendance old = record(LocalDate.now(INDIA).minusDays(1), AttendanceStatus.LATE);
        when(attendance.findByWorkDateBeforeAndCheckOutTimeIsNullAndAttendanceStatusIn(eq(LocalDate.now(INDIA)), any()))
                .thenReturn(List.of(old));

        service.closeForgottenCheckOuts();

        assertThat(old.getAttendanceStatus()).isEqualTo(AttendanceStatus.HALF_DAY);
    }

    @Test
    void weekendsHolidaysLeaveAndDaysOutsideEmploymentAreNotAbsent() {
        employee.setJoiningDate(LocalDate.of(2025, 11, 4));
        employee.setExitDate(LocalDate.of(2025, 11, 11));
        LeaveRequest leave = new LeaveRequest();
        leave.setStatus(LeaveStatus.APPROVED);
        leave.setFromDate(LocalDate.of(2025, 11, 6));
        leave.setToDate(LocalDate.of(2025, 11, 6));
        when(leaves.findByEmployeeIdOrderByFromDateDesc(1L)).thenReturn(List.of(leave));
        records(record(LocalDate.of(2025, 11, 7), AttendanceStatus.PRESENT),
                record(LocalDate.of(2025, 11, 8), AttendanceStatus.ABSENT),    // Saturday
                record(LocalDate.of(2025, 11, 10), AttendanceStatus.ABSENT));

        // 4 = no record, 10 = marked absent, 11 = no record (last day). Not 5, 6, 8, 9 or anything after the 11th
        assertThat(service.findAbsentDates(employee, NOVEMBER)).containsExactly(
                LocalDate.of(2025, 11, 4), LocalDate.of(2025, 11, 10), LocalDate.of(2025, 11, 11));
    }

    @Test
    void payrollDeductsOneDayForAbsentAndHalfForHalfDay() {
        // 19 working days (20 weekdays - 1 holiday): 1 absent, 2 half days, the rest present
        records(NOVEMBER.atDay(1).datesUntil(NOVEMBER.atEndOfMonth().plusDays(1))
                .filter(rules::isWorkingDay)
                .map(day -> record(day, day.getDayOfMonth() == 3 ? AttendanceStatus.ABSENT
                        : day.getDayOfMonth() == 4 || day.getDayOfMonth() == 6 ? AttendanceStatus.HALF_DAY
                        : AttendanceStatus.PRESENT))
                .toArray(Attendance[]::new));

        PayslipResponseDto payslip = novemberPayslip();

        assertThat(payslip.getWorkingDays()).isEqualTo(19);
        assertThat(payslip.getAbsentDays()).isEqualTo(1);
        assertThat(payslip.getHalfDays()).isEqualTo(2);
        assertThat(payslip.getLossOfPay()).isEqualByComparingTo("2000");   // 1000 a day x (1 + 2 x 0.5)
        assertThat(payslip.getGrossPay()).isEqualByComparingTo("17000");
        assertThat(payslip.getPf()).isEqualByComparingTo("2040");          // 12% of 17000
    }

    // Why: people in their notice period still work until their exit date
    @Test
    void noticePeriodEmployeeCanCheckIn() {
        employee.setStatus(EmployeeStatus.NOTICE_PERIOD);

        service.checkIn("test@example.com");

        verify(attendance).save(any());
    }

    @Test
    void noticePeriodEmployeeCanCheckOut() {
        employee.setStatus(EmployeeStatus.NOTICE_PERIOD);
        Attendance today = record(LocalDate.now(INDIA), AttendanceStatus.PRESENT);
        when(attendance.findByEmployeeIdAndWorkDate(any(), any())).thenReturn(Optional.of(today));

        service.checkOut("test@example.com");

        assertThat(today.getCheckOutTime()).isNotNull();
    }

    // Why: someone who already left must not be able to mark attendance
    @Test
    void exitedEmployeeCannotCheckIn() {
        employee.setStatus(EmployeeStatus.EXITED);

        assertThrows(IllegalStateException.class, () -> service.checkIn("test@example.com"));
    }

    // Why: they came to work every day, so no money may be deducted
    @Test
    void payrollCountsAttendanceInNoticePeriodNormally() {
        employee.setStatus(EmployeeStatus.NOTICE_PERIOD);
        employee.setExitDate(LocalDate.of(2025, 12, 15));
        records(NOVEMBER.atDay(1).datesUntil(NOVEMBER.atEndOfMonth().plusDays(1))
                .filter(rules::isWorkingDay)
                .map(day -> record(day, AttendanceStatus.PRESENT))
                .toArray(Attendance[]::new));

        PayslipResponseDto payslip = novemberPayslip();

        assertThat(payslip.getAbsentDays()).isZero();
        assertThat(payslip.getLossOfPay()).isEqualByComparingTo("0");
        assertThat(payslip.getGrossPay()).isEqualByComparingTo("19000");
    }

    // Why: they can check in, so they must also be in the "not checked in" number
    @Test
    void summariesCountPeopleInNoticePeriod() {
        List<EmployeeStatus> working = List.of(EmployeeStatus.ACTIVE, EmployeeStatus.NOTICE_PERIOD);
        when(employees.countByStatusIn(working)).thenReturn(20L);
        when(employees.countByManagerEmailAndStatusIn("boss@example.com", working)).thenReturn(5L);

        assertThat(service.attendanceSummary(login("hr@example.com", "ROLE_HR")).notCheckedIn()).isEqualTo(20);
        assertThat(service.attendanceSummary(login("boss@example.com", "ROLE_MANAGER")).notCheckedIn()).isEqualTo(5);
    }

    @Test
    void attendanceRateStartsAtJoiningDateOfThatEmployee() {
        AttendanceProperties noHolidays = new AttendanceProperties(LocalTime.of(9, 45), 8, 4, null);
        AttendanceServiceImpl plain = new AttendanceServiceImpl(attendance, employees, leaves, noHolidays);
        LocalDate joined = LocalDate.now(INDIA).minusDays(14);             // the last 14 days = 10 weekdays
        employee.setJoiningDate(joined);
        List<LocalDate> workdays = joined.datesUntil(LocalDate.now(INDIA)).filter(noHolidays::isWorkingDay).toList();
        records(workdays.stream().limit(5).map(day -> record(day, AttendanceStatus.PRESENT)).toArray(Attendance[]::new));
        when(employees.findById(1L)).thenReturn(Optional.of(employee));
        InsightServiceImpl insights = new InsightServiceImpl(employees, mock(), attendance, mock(), mock(), leaves, plain, noHolidays);

        assertThat(insights.getAttritionForEmployee(1L, login("admin@example.com", "ROLE_ADMIN")).attendanceRate()).isEqualTo(50.0);
    }

    @Test
    void applicationYmlIsReadCorrectly() {
        new ApplicationContextRunner()
                .withInitializer(new ConfigDataApplicationContextInitializer())
                .withUserConfiguration(Config.class)
                .run(context -> {
                    AttendanceProperties fromYml = context.getBean(AttendanceProperties.class);
                    assertThat(fromYml.officeStart()).isEqualTo(LocalTime.of(9, 45));
                    assertThat(fromYml.fullDayHours()).isEqualTo(8);
                    assertThat(fromYml.halfDayHours()).isEqualTo(4);
                    assertThat(fromYml.isWorkingDay(LocalDate.of(2026, 12, 25))).isFalse();   // Friday, holiday
                    assertThat(fromYml.isWorkingDay(LocalDate.of(2027, 1, 26))).isFalse();    // Tuesday, holiday
                    assertThat(fromYml.isWorkingDay(LocalDate.of(2026, 12, 24))).isTrue();
                });
    }

    @Configuration
    @EnableConfigurationProperties(AttendanceProperties.class)
    static class Config {
    }

    // Runs the November payroll for the test employee: basic salary 19000, so 1000 a day
    private PayslipResponseDto novemberPayslip() {
        when(attendance.existsByWorkDateBetween(any(), any())).thenReturn(true);

        SalaryStructure salary = new SalaryStructure();
        salary.setEmployee(employee);
        salary.setBasic(new BigDecimal("19000"));
        salary.setHra(BigDecimal.ZERO);
        salary.setAllowances(BigDecimal.ZERO);
        salary.setPfApplicable(true);
        SalaryStructureRepository salaries = mock();
        PayrollRunRepository runs = mock();
        when(salaries.findByEmployeeIdIn(any())).thenReturn(List.of(salary));
        when(employees.findByStatusIn(any())).thenReturn(List.of(employee));
        when(runs.save(any())).thenAnswer(call -> call.getArgument(0));
        PayrollServiceImpl payroll = new PayrollServiceImpl(salaries, mock(), employees, attendance, service, runs, mock(), rules, mock());
        return payroll.createRun(NOVEMBER).getPayslips().getFirst();
    }

    private static UsernamePasswordAuthenticationToken login(String email, String role) {
        return new UsernamePasswordAuthenticationToken(email, null, AuthorityUtils.createAuthorityList(role));
    }

    // The mock answers like the real query: only the records between the two dates
    private void records(Attendance... all) {
        when(attendance.findByEmployeeIdAndWorkDateBetweenOrderByWorkDateAsc(eq(1L), any(), any())).thenAnswer(call -> {
            LocalDate from = call.getArgument(1), to = call.getArgument(2);
            return List.of(all).stream()
                    .filter(r -> !r.getWorkDate().isBefore(from) && !r.getWorkDate().isAfter(to))
                    .toList();
        });
    }

    private Attendance record(LocalDate day, AttendanceStatus status) {
        Attendance record = new Attendance();
        record.setEmployee(employee);
        record.setWorkDate(day);
        record.setCheckInTime(LocalTime.of(9, 30));
        record.setAttendanceStatus(status);
        return record;
    }
}
