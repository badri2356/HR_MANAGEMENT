package com.employee.insights;

import com.employee.domain.entity.PerformanceReview;
import com.employee.dtos.response.RatingTrendPoint;

import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

// Average review rating per month. Used for one employee and for a whole team, so both are counted the same way.
public class RatingTrend {

    private static final ZoneId OFFICE_ZONE = ZoneId.of("Asia/Kolkata");
    private static final int MONTHS = 6;

    // The last 6 months including lastMonth, oldest first. A month without reviews stays in the list with null.
    public static List<RatingTrendPoint> calculate(List<PerformanceReview> reviews, YearMonth lastMonth) {
        List<RatingTrendPoint> trend = new ArrayList<>();
        for (int monthsAgo = MONTHS - 1; monthsAgo >= 0; monthsAgo--) {
            trend.add(pointFor(lastMonth.minusMonths(monthsAgo), reviews));
        }
        return trend;
    }

    private static RatingTrendPoint pointFor(YearMonth month, List<PerformanceReview> reviews) {
        int count = 0;
        int sum = 0;
        for (PerformanceReview review : reviews) {
            YearMonth reviewMonth = YearMonth.from(review.getCreatedAt().atZone(OFFICE_ZONE));
            if (reviewMonth.equals(month)) {
                count++;
                sum += review.getRating();
            }
        }
        // null, not 0: "no review" is not the same as "a bad review"
        Double average = count == 0 ? null : Math.round(sum * 10.0 / count) / 10.0;
        return new RatingTrendPoint(month.toString(), average, count);
    }
}
