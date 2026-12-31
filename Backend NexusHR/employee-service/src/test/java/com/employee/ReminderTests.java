package com.employee;

import com.employee.config.AttendanceProperties;
import com.employee.domain.entity.Employee;
import com.employee.domain.entity.Goal;
import com.employee.domain.entity.LeaveRequest;
import com.employee.domain.enums.LeaveStatus;
import com.employee.domain.enums.NotificationType;
import com.employee.events.NotificationEvent;
import com.employee.repositories.GoalRepository;
import com.employee.repositories.LeaveRequestRepository;
import com.employee.services.serviceImpl.ReminderService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;
import java.time.LocalDate;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

@SuppressWarnings("unchecked")   // mock(ValueOperations.class) has no type information
class ReminderTests {

    private final GoalRepository goals = mock(GoalRepository.class);
    private final LeaveRequestRepository leaves = mock(LeaveRequestRepository.class);
    private final AttendanceProperties rules = mock(AttendanceProperties.class);
    private final StringRedisTemplate redis = mock(StringRedisTemplate.class);
    private final ValueOperations<String, String> redisValues = mock(ValueOperations.class);
    private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
    private final ReminderService service = new ReminderService(goals, leaves, rules, redis, events);

    @BeforeEach
    void setUp() {
        when(redis.opsForValue()).thenReturn(redisValues);
        when(rules.isWorkingDay(any())).thenReturn(true);
    }

    @Test
    void remindsTheEmployeeAndTheManager() {
        // Given: one goal due soon, and two leave requests of the same team
        when(redisValues.setIfAbsent(any(), any(), any(Duration.class))).thenReturn(true);
        when(goals.findByDueDateInAndStatusNot(any(), any())).thenReturn(List.of(goal("rohit@test.example")));
        when(leaves.findByStatusOrderByCreatedAtAsc(LeaveStatus.PENDING))
                .thenReturn(List.of(leaveOfTeam("priya@test.example"), leaveOfTeam("priya@test.example")));

        // When
        service.sendDailyReminders();

        // Then: one message each. The manager gets the number, not two messages
        verify(events).publishEvent(new NotificationEvent("rohit@test.example", NotificationType.GOAL_DUE,
                "\"Learn SQL\" is due on 2027-01-05. Progress: 40%."));
        verify(events).publishEvent(new NotificationEvent("priya@test.example", NotificationType.LEAVE_WAITING,
                "Leave requests waiting for your decision: 2."));
        verifyNoMoreInteractions(events);
    }

    // Why: with two copies of the service, both start at 9:00
    @Test
    void secondRunOnTheSameDaySendsNothing() {
        when(redisValues.setIfAbsent(any(), any(), any(Duration.class))).thenReturn(false);

        service.sendDailyReminders();

        verifyNoInteractions(events, goals, leaves);
    }

    private Goal goal(String email) {
        Goal goal = new Goal();
        goal.setEmployee(employee(email));
        goal.setTitle("Learn SQL");
        goal.setDueDate(LocalDate.of(2027, 1, 5));
        goal.setProgress(40);
        return goal;
    }

    private LeaveRequest leaveOfTeam(String managerEmail) {
        Employee member = employee("member@test.example");
        member.setManager(employee(managerEmail));
        LeaveRequest leave = new LeaveRequest();
        leave.setEmployee(member);
        return leave;
    }

    private Employee employee(String email) {
        Employee employee = new Employee();
        employee.setEmail(email);
        return employee;
    }
}
