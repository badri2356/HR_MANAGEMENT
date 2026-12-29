package com.employee.domain.enums;

import lombok.Getter;

// Every action in the audit log, and the kind of record it is about
@Getter
public enum AuditAction {
    // Written by auth-service (same names as its own AuditAction)
    LOGIN_SUCCESS("USER"),
    LOGIN_FAILED("USER"),
    LOGOUT("USER"),
    USER_ROLES_CHANGED("USER"),
    USER_STATUS_CHANGED("USER"),
    PASSWORD_RESET_REQUESTED("USER"),
    PASSWORD_CHANGED("USER"),

    EMPLOYEE_CREATED("EMPLOYEE"),
    EMPLOYEE_UPDATED("EMPLOYEE"),
    EMPLOYEE_APPROVED("EMPLOYEE"),
    EMPLOYEE_OFFBOARDED("EMPLOYEE"),
    EMPLOYEE_EXITED("EMPLOYEE"),
    SALARY_UPDATED("EMPLOYEE"),

    LEAVE_APPROVED("LEAVE_REQUEST"),
    LEAVE_REJECTED("LEAVE_REQUEST"),

    PAYROLL_CREATED("PAYROLL_RUN"),
    PAYROLL_PROCESSED("PAYROLL_RUN"),
    PAYROLL_PAID("PAYROLL_RUN"),
    PAYROLL_DELETED("PAYROLL_RUN"),

    DOCUMENT_VERIFIED("DOCUMENT");

    private final String entityType;

    AuditAction(String entityType) {
        this.entityType = entityType;
    }
}
