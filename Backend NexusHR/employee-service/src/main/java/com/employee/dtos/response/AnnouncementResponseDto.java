package com.employee.dtos.response;

import java.time.Instant;

public record AnnouncementResponseDto(
        Long id,
        String title,
        String message,
        Instant createdAt
) {
}
