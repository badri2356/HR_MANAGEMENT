package com.employee;

import com.employee.domain.entity.Employee;
import com.employee.domain.entity.Goal;
import com.employee.domain.entity.PerformanceReview;
import com.employee.domain.enums.GoalStatus;
import com.employee.dtos.response.ManagerDashboardDto;
import com.employee.dtos.response.RatingTrendPoint;
import com.employee.insights.RatingTrend;
import com.employee.repositories.EmployeeRepository;
import com.employee.repositories.GoalRepository;
import com.employee.repositories.LeaveRequestRepository;
import com.employee.repositories.PerformanceReviewRepository;
import com.employee.services.serviceImpl.ManagerDashboardServiceImpl;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ManagerDashboardTests {

    @Test
    void trendHasSixMonthsAndNullForAMonthWithoutReviews() {
        List<PerformanceReview> reviews = List.of(
                review(4, "2026-12-10T10:00:00Z"),
                review(5, "2026-12-20T10:00:00Z"),
                review(1, "2026-01-05T10:00:00Z"));   // too old, not counted

        List<RatingTrendPoint> trend = RatingTrend.calculate(reviews, YearMonth.of(2026, 12));

        assertEquals(6, trend.size());
        assertEquals("2026-07", trend.get(0).month());
        assertNull(trend.get(0).averageRating());
        assertEquals(new RatingTrendPoint("2026-12", 4.5, 2), trend.get(5));
    }

    // Why: 30 Nov 20:00 in UTC is already 1 Dec in India
    @Test
    void trendUsesIndiaTime() {
        List<RatingTrendPoint> trend = RatingTrend.calculate(
                List.of(review(3, "2026-11-30T20:00:00Z")), YearMonth.of(2026, 12));

        assertEquals(1, trend.get(5).reviews());
    }

    @Test
    void countsOpenAndOverdueGoalsOfTheTeam() {
        // Given: a manager (id 1) with one team member (id 2) who has three goals
        EmployeeRepository employees = mock(EmployeeRepository.class);
        GoalRepository goals = mock(GoalRepository.class);
        when(employees.findByEmail("priya@test.example")).thenReturn(Optional.of(employee(1L)));
        when(employees.findByManagerIdAndStatusIn(eq(1L), any())).thenReturn(List.of(employee(2L)));
        LocalDate today = LocalDate.now();
        when(goals.findByEmployeeIdIn(List.of(2L))).thenReturn(List.of(
                goal(GoalStatus.ON_TRACK, 50, today.plusDays(10)),
                goal(GoalStatus.BEHIND, 0, today.minusDays(10)),
                goal(GoalStatus.DONE, 100, today.minusDays(10))));   // finished, so not overdue

        // When
        ManagerDashboardServiceImpl service = new ManagerDashboardServiceImpl(
                employees, mock(LeaveRequestRepository.class), goals, mock(PerformanceReviewRepository.class));
        ManagerDashboardDto dashboard = service.getDashboard("Priya@test.example");

        // Then
        assertEquals(1, dashboard.teamSize());
        assertEquals(2, dashboard.openGoals());
        assertEquals(1, dashboard.overdueGoals());
        assertEquals(50.0, dashboard.averageGoalProgress());
    }

    private PerformanceReview review(int rating, String createdAt) {
        PerformanceReview review = new PerformanceReview();
        review.setRating(rating);
        review.setCreatedAt(Instant.parse(createdAt));
        return review;
    }

    private Goal goal(GoalStatus status, int progress, LocalDate dueDate) {
        Goal goal = new Goal();
        goal.setStatus(status);
        goal.setProgress(progress);
        goal.setDueDate(dueDate);
        return goal;
    }

    private Employee employee(Long id) {
        Employee employee = new Employee();
        employee.setId(id);
        return employee;
    }
}
