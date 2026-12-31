package com.employee.dtos.response;

// One month in the rating trend
public record RatingTrendPoint(
        String month,            // "2026-12"
        Double averageRating,    // 1 to 5; null when there was no review in this month
        int reviews
) {
}
