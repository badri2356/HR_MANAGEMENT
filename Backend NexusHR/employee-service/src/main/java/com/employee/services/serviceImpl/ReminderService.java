package com.employee.services.serviceImpl;

import com.employee.config.AttendanceProperties;
import com.employee.domain.entity.Employee;
import com.employee.domain.entity.Goal;
import com.employee.domain.entity.LeaveRequest;
import com.employee.domain.enums.EmployeeStatus;
import com.employee.domain.enums.GoalStatus;
import com.employee.domain.enums.LeaveStatus;
import com.employee.domain.enums.NotificationType;
import com.employee.events.NotificationEvent;
import com.employee.repositories.GoalRepository;
import com.employee.repositories.LeaveRequestRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

// Every morning: tells people about goals that are due soon, and managers about leave requests that wait for them.
@Service
public class ReminderService {

    private static final ZoneId OFFICE_ZONE = ZoneId.of("Asia/Kolkata");

    private final GoalRepository goalRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final AttendanceProperties rules;
    private final StringRedisTemplate redisTemplate;
    private final ApplicationEventPublisher eventPublisher;

    public ReminderService(GoalRepository goalRepository, LeaveRequestRepository leaveRequestRepository,
                           AttendanceProperties rules, StringRedisTemplate redisTemplate,
                           ApplicationEventPublisher eventPublisher) {
        this.goalRepository = goalRepository;
        this.leaveRequestRepository = leaveRequestRepository;
        this.rules = rules;
        this.redisTemplate = redisTemplate;
        this.eventPublisher = eventPublisher;
    }

    @Scheduled(cron = "${app.reminders.cron}", zone = "Asia/Kolkata")
    @Transactional   // needed: NotificationListener only runs after a commit
    public void sendDailyReminders() {
        LocalDate today = LocalDate.now(OFFICE_ZONE);
        if (!isFirstRunOf(today)) {
            return;
        }
        remindAboutGoals(today);
        // Managers don't decide leave on a weekend or holiday
        if (rules.isWorkingDay(today)) {
            remindAboutWaitingLeave();
        }
    }

    // If the service runs twice (two copies on a server), both start at 9:00.
    // setIfAbsent is true only for the first one, so nobody gets the same reminder twice.
    private boolean isFirstRunOf(LocalDate today) {
        return Boolean.TRUE.equals(
                redisTemplate.opsForValue().setIfAbsent("reminders:" + today, "sent", Duration.ofDays(1)));
    }

    // Two reminders for each goal: 3 days before the due date, and 1 day before
    void remindAboutGoals(LocalDate today) {
        List<LocalDate> dueDates = List.of(today.plusDays(3), today.plusDays(1));

        for (Goal goal : goalRepository.findByDueDateInAndStatusNot(dueDates, GoalStatus.DONE)) {
            Employee employee = goal.getEmployee();
            if (employee.getStatus() != EmployeeStatus.EXITED) {
                eventPublisher.publishEvent(new NotificationEvent(
                        employee.getEmail(), NotificationType.GOAL_DUE,
                        "\"" + goal.getTitle() + "\" is due on " + goal.getDueDate() + ". Progress: " + goal.getProgress() + "%."));
            }
        }
    }

    // One message for each manager with the number of requests, not one message for each request
    void remindAboutWaitingLeave() {
        Map<String, Integer> waitingByManager = new HashMap<>();
        for (LeaveRequest request : leaveRequestRepository.findByStatusOrderByCreatedAtAsc(LeaveStatus.PENDING)) {
            Employee manager = request.getEmployee().getManager();
            if (manager != null) {
                waitingByManager.merge(manager.getEmail(), 1, Integer::sum);   // first request = 1, then +1
            }
        }

        waitingByManager.forEach((managerEmail, count) -> eventPublisher.publishEvent(new NotificationEvent(
                managerEmail, NotificationType.LEAVE_WAITING,
                "Leave requests waiting for your decision: " + count + ".")));
    }
}
