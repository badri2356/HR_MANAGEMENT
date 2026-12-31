package com.employee.dtos.response;

import java.util.List;

// The numbers of one manager's own team
public record ManagerDashboardDto(
        int teamSize,
        int onLeaveToday,
        int pendingLeaveRequests,
        int openGoals,                       // goals that are not DONE
        int overdueGoals,                    // open goals with a due date before today
        Double averageGoalProgress,          // %, null when the team has no goals
        List<RatingTrendPoint> ratingTrend   // last 6 months, oldest first
) {
}
