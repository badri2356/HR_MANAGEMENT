package com.employee.domain.enums;

import lombok.Getter;

@Getter
public enum NotificationType {

    LEAVE_APPLIED("New leave request"),
    LEAVE_APPROVED("Leave approved"),
    LEAVE_REJECTED("Leave rejected"),
    DOCUMENT_VERIFIED("Document verified"),
    EMPLOYEE_APPROVED("Welcome aboard!"),
    PAYROLL_PAID("Payslip ready"),

    // Only in the bell: an email and SMS to many people every day would be too much
    ANNOUNCEMENT("New announcement", false),
    GOAL_DUE("Goal due soon", false),
    LEAVE_WAITING("Leave requests waiting", false);

    private final String title;
    private final boolean sentByEmail;   // true = also by email and SMS

    NotificationType(String title) {
        this(title, true);
    }

    NotificationType(String title, boolean sentByEmail) {
        this.title = title;
        this.sentByEmail = sentByEmail;
    }

}
