package com.employee.dtos.response;

import java.io.Serializable;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public record AdminDashboardDto(
        Headcount headCount,
        AttendanceSummaryDto attendanceToday,
        long pendingLeaveRequests,
        LatestPayroll latestPayroll,
        AttritionSummary attritionSummary,
        List<SkillGapDto> departmentsWithGaps, // at least one missing department
        Double engagementPercent  // this month company score
) implements Serializable {
    public record Headcount(
            long total,
            Map<String, Long> byStatus,
            Map<String, Long> byDepartment
    ) implements Serializable {
    }

    public record LatestPayroll(
            String month,
            String status,
            BigDecimal totalNet,
            int employeeCount
    ) implements Serializable {
    }

    public record AttritionSummary(
            long high,
            long medium,
            long low, List<AttritionInsightDto> topAtRisk
    ) implements Serializable {
    }
}

