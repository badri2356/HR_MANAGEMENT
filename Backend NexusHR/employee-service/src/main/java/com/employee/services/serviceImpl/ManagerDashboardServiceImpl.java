package com.employee.services.serviceImpl;

import com.employee.domain.entity.Employee;
import com.employee.domain.entity.Goal;
import com.employee.domain.entity.PerformanceReview;
import com.employee.domain.enums.EmployeeStatus;
import com.employee.domain.enums.GoalStatus;
import com.employee.domain.enums.LeaveStatus;
import com.employee.dtos.response.ManagerDashboardDto;
import com.employee.exceptions.ResourceNotFoundException;
import com.employee.insights.RatingTrend;
import com.employee.repositories.EmployeeRepository;
import com.employee.repositories.GoalRepository;
import com.employee.repositories.LeaveRequestRepository;
import com.employee.repositories.PerformanceReviewRepository;
import com.employee.services.service.ManagerDashboardService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;

@Service
public class ManagerDashboardServiceImpl implements ManagerDashboardService {

    private static final ZoneId OFFICE_ZONE = ZoneId.of("Asia/Kolkata");
    private static final List<EmployeeStatus> WORKING = List.of(EmployeeStatus.ACTIVE, EmployeeStatus.NOTICE_PERIOD);

    private final EmployeeRepository employeeRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final GoalRepository goalRepository;
    private final PerformanceReviewRepository reviewRepository;

    public ManagerDashboardServiceImpl(EmployeeRepository employeeRepository, LeaveRequestRepository leaveRequestRepository,
                                       GoalRepository goalRepository, PerformanceReviewRepository reviewRepository) {
        this.employeeRepository = employeeRepository;
        this.leaveRequestRepository = leaveRequestRepository;
        this.goalRepository = goalRepository;
        this.reviewRepository = reviewRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public ManagerDashboardDto getDashboard(String managerEmail) {
        Employee manager = employeeRepository.findByEmail(managerEmail.toLowerCase())
                .orElseThrow(() -> new ResourceNotFoundException("No employee profile found for " + managerEmail));
        LocalDate today = LocalDate.now(OFFICE_ZONE);

        // Everything below uses only these ids, so a manager never gets numbers of another team
        List<Long> teamIds = employeeRepository.findByManagerIdAndStatusIn(manager.getId(), WORKING).stream()
                .map(Employee::getId)
                .toList();
        List<Goal> goals = goalRepository.findByEmployeeIdIn(teamIds);
        List<Goal> openGoals = goals.stream().filter(goal -> goal.getStatus() != GoalStatus.DONE).toList();
        List<PerformanceReview> reviews = reviewRepository.findByEmployeeIdIn(teamIds);

        return new ManagerDashboardDto(
                teamIds.size(),
                leaveRequestRepository.countByEmployeeIdInAndStatusAndFromDateLessThanEqualAndToDateGreaterThanEqual(
                        teamIds, LeaveStatus.APPROVED, today, today),
                leaveRequestRepository.countByEmployeeIdInAndStatus(teamIds, LeaveStatus.PENDING),
                openGoals.size(),
                (int) openGoals.stream().filter(goal -> goal.getDueDate().isBefore(today)).count(),
                averageProgress(goals),
                RatingTrend.calculate(reviews, YearMonth.from(today)));
    }

    private Double averageProgress(List<Goal> goals) {
        if (goals.isEmpty()) {
            return null;   // no goals is not the same as 0% progress
        }
        double average = goals.stream().mapToInt(Goal::getProgress).average().orElse(0);
        return Math.round(average * 10) / 10.0;
    }
}
