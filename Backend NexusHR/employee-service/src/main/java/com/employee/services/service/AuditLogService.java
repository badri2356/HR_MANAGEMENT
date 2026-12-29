package com.employee.services.service;

import com.employee.domain.enums.AuditAction;
import com.employee.dtos.response.AuditLogResponseDto;
import com.employee.dtos.response.PageResponse;

import java.time.LocalDate;

public interface AuditLogService {

    /** Saves one entry for the logged-in user. Called by AuditAspect, not by hand. */
    void record(AuditAction action, Long entityId, String details);

    /** Newest first. Every filter may be null. Both dates are included. */
    PageResponse<AuditLogResponseDto> search(AuditAction action, String user, LocalDate from, LocalDate to,
                                             int page, int size);
}
