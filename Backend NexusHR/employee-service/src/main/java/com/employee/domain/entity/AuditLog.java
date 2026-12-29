package com.employee.domain.entity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;

// One line of the audit log. No setters: an entry can't be changed after it is made.
@Entity
@Table(name = "audit_logs")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AuditLog {

    private static final int MAX_DETAILS = 500;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, updatable = false)
    private String userEmail;

    @Column(updatable = false)
    private String userRole;

    // Text, not the enum: auth-service writes here too, and an unknown name must not break the list
    @Column(nullable = false, updatable = false)
    private String action;

    @Column(nullable = false, updatable = false)
    private String entityType;

    @Column(updatable = false)
    private Long entityId;

    @Column(updatable = false, length = MAX_DETAILS)
    private String details;

    @Column(updatable = false)
    private String ipAddress;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    public AuditLog(String userEmail, String userRole, String action, String entityType,
                    Long entityId, String details, String ipAddress) {
        this.userEmail = userEmail;
        this.userRole = userRole;
        this.action = action;
        this.entityType = entityType;
        this.entityId = entityId;
        this.details = details != null && details.length() > MAX_DETAILS ? details.substring(0, MAX_DETAILS) : details;
        this.ipAddress = ipAddress;
        this.createdAt = Instant.now();
    }
}
