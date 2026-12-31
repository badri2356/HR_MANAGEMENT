package com.employee;

import com.employee.config.AttendanceProperties;
import com.employee.domain.entity.Employee;
import com.employee.domain.entity.LeaveRequest;
import com.employee.domain.enums.*;
import com.employee.dtos.request.LeaveRequestDto;
import com.employee.dtos.response.LeaveResponseDto;
import com.employee.repositories.EmployeeRepository;
import com.employee.repositories.LeaveRequestRepository;
import com.employee.services.serviceImpl.LeaveRequestServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.AuthorityUtils;

import java.time.*;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

// Leave days and who may decide, without a database: the repositories are mocks.
class LeaveRulesTests {

    // Leave can't start in the past, so the test uses the first Thursday of February next year
    private static final LocalDate THURSDAY = LocalDate.of(LocalDate.now().getYear() + 1, 2, 1)
            .with(TemporalAdjusters.nextOrSame(DayOfWeek.THURSDAY));
    private static final LocalDate HOLIDAY = THURSDAY.plusDays(1);

    private final AttendanceProperties rules = new AttendanceProperties(LocalTime.of(9, 45), 8, 4, Set.of(HOLIDAY));
    private final LeaveRequestRepository leaves = mock();
    private final EmployeeRepository employees = mock();
    private final LeaveRequestServiceImpl service = new LeaveRequestServiceImpl(leaves, employees, mock(), rules);

    private final Employee manager = person(1L, "manager@example.com", null);
    private final Employee member = person(2L, "member@example.com", manager);
    private final Employee outsider = person(3L, "outsider@example.com", null);
    private final Employee hr = person(4L, "hr@example.com", manager);

    @BeforeEach
    void setUp() {
        when(leaves.save(any())).thenAnswer(call -> call.getArgument(0));
        for (Employee e : List.of(manager, member, outsider, hr)) {
            when(employees.findByEmail(e.getEmail())).thenReturn(Optional.of(e));
        }
    }

    @Test
    void weekendsAndHolidaysAreNotCounted() {
        // Thursday to Monday: Friday is a holiday, then the weekend -> 2 days
        assertThat(service.apply("member@example.com", request(THURSDAY, THURSDAY.plusDays(4))).getDays()).isEqualTo(2);
    }

    @Test
    void onlyDaysOffIsRefused() {
        assertThatThrownBy(() -> service.apply("member@example.com", request(HOLIDAY, HOLIDAY.plusDays(2))))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("The selected days are only weekends or holidays");
        verify(leaves, never()).save(any());
    }

    // Why: people in their notice period still work until their exit date
    @Test
    void noticePeriodEmployeeCanApplyForLeave() {
        member.setStatus(EmployeeStatus.NOTICE_PERIOD);

        LeaveResponseDto leave = service.apply("member@example.com", request(THURSDAY, THURSDAY));

        assertThat(leave.getStatus()).isEqualTo(LeaveStatus.PENDING);
    }

    // Why: after the exit date the person no longer works here
    @Test
    void leaveAfterExitDateIsRefused() {
        member.setStatus(EmployeeStatus.NOTICE_PERIOD);
        member.setExitDate(THURSDAY);

        // The last working day itself is allowed, one day later is not
        assertThat(service.apply("member@example.com", request(THURSDAY, THURSDAY)).getDays()).isEqualTo(1);
        assertThatThrownBy(() -> service.apply("member@example.com", request(THURSDAY, THURSDAY.plusDays(1))))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("exit date");
    }

    // Why: someone who already left must not be able to ask for leave
    @Test
    void exitedEmployeeCannotApplyForLeave() {
        member.setStatus(EmployeeStatus.EXITED);

        assertThatThrownBy(() -> service.apply("member@example.com", request(THURSDAY, THURSDAY)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Only working employees can apply for leave");
    }

    @Test
    void nobodyDecidesTheirOwnLeave() {
        for (String role : List.of("ROLE_HR", "ROLE_ADMIN", "ROLE_MANAGER")) {
            LeaveRequest own = pendingLeave(hr);
            Authentication me = login("HR@example.com", role);   // capital letters must not help
            assertThatThrownBy(() -> service.approved(9L, me)).isInstanceOf(AccessDeniedException.class);
            assertThatThrownBy(() -> service.reject(9L, me)).isInstanceOf(AccessDeniedException.class);
            assertThat(own.getStatus()).isEqualTo(LeaveStatus.PENDING);
        }
    }

    @Test
    void managerDecidesOnlyTheirTeam() {
        Authentication login = login("manager@example.com", "ROLE_MANAGER");

        LeaveRequest foreign = pendingLeave(outsider);
        assertThatThrownBy(() -> service.approved(9L, login)).isInstanceOf(AccessDeniedException.class);
        assertThat(foreign.getStatus()).isEqualTo(LeaveStatus.PENDING);

        pendingLeave(member);
        assertThat(service.approved(9L, login).getStatus()).isEqualTo(LeaveStatus.APPROVED);
    }

    @Test
    void pendingListHasNoOwnRequests() {
        LeaveRequest own = pendingLeave(hr), other = pendingLeave(member);
        when(leaves.findByStatusOrderByCreatedAtAsc(LeaveStatus.PENDING)).thenReturn(List.of(own, other));

        assertThat(service.pending(login("hr@example.com", "ROLE_HR")))
                .extracting(LeaveResponseDto::getEmployeeName).containsExactly("member@example.com Test");
    }

    private LeaveRequest pendingLeave(Employee applicant) {
        LeaveRequest leave = new LeaveRequest();
        leave.setEmployee(applicant);
        leave.setLeaveType(LeaveType.CASUAL);
        leave.setStatus(LeaveStatus.PENDING);
        leave.setFromDate(THURSDAY);
        leave.setToDate(THURSDAY);
        leave.setDays(1);
        when(leaves.findById(9L)).thenReturn(Optional.of(leave));
        return leave;
    }

    private static LeaveRequestDto request(LocalDate from, LocalDate to) {
        LeaveRequestDto request = new LeaveRequestDto();
        request.setLeaveType(LeaveType.CASUAL);
        request.setFromDate(from);
        request.setToDate(to);
        return request;
    }

    private static Employee person(Long id, String email, Employee manager) {
        Employee e = new Employee();
        e.setId(id);
        e.setFirstName(email);
        e.setLastName("Test");
        e.setEmail(email);
        e.setStatus(EmployeeStatus.ACTIVE);
        e.setManager(manager);
        return e;
    }

    private static Authentication login(String email, String role) {
        return new UsernamePasswordAuthenticationToken(email, null, AuthorityUtils.createAuthorityList(role));
    }
}
