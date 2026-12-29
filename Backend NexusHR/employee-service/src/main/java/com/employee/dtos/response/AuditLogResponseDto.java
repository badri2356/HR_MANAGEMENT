package com.employee.dtos.response;

import com.employee.domain.entity.AuditLog;

import java.time.Instant;

public record AuditLogResponseDto(
        Long id,
        String userEmail,
        String userRole,
        String action,
        String entityType,
        Long entityId,
        String details,
        String ipAddress,
        Instant createdAt
) {
    public static AuditLogResponseDto from(AuditLog log) {
        return new AuditLogResponseDto(log.getId(), log.getUserEmail(), log.getUserRole(), log.getAction(),
                log.getEntityType(), log.getEntityId(), log.getDetails(), log.getIpAddress(), log.getCreatedAt());
    }
}
