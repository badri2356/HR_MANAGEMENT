package com.zidio.nexushr.auth.services.service;

import com.zidio.nexushr.auth.domain.enums.AuditAction;

public interface AuditLogService {

    /** Saves one entry. userId = the account it is about. Never throws: a problem with the log must not stop a login. */
    void record(AuditAction action, String userEmail, String roles, Long userId, String details);
}
