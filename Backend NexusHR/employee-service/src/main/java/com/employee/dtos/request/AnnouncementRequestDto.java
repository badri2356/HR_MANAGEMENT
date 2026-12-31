package com.employee.dtos.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// The limits are the same as the column sizes in the database
public record AnnouncementRequestDto(
        @NotBlank @Size(max = 150) String title,
        @NotBlank @Size(max = 2000) String message
) {
}
