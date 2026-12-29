package com.zidio.nexushr.auth.services.serviceImpl;

import com.zidio.nexushr.auth.domain.enums.AuditAction;
import com.zidio.nexushr.auth.services.service.AuditLogService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Writes to employee.audit_logs, so the admin has one list for both services.
 * The table belongs to employee-service (its migration V14). Both services use the same database.
 */
@Slf4j
@Service
public class AuditLogServiceImpl implements AuditLogService {

    private static final String INSERT = """
            INSERT INTO employee.audit_logs
                (user_email, user_role, action, entity_type, entity_id, details, ip_address, created_at)
            VALUES (?, ?, ?, 'USER', ?, ?, ?, CURRENT_TIMESTAMP)
            """;

    private final JdbcTemplate jdbcTemplate;

    public AuditLogServiceImpl(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void record(AuditAction action, String userEmail, String roles, Long userId, String details) {
        try {
            jdbcTemplate.update(INSERT, cut(userEmail, 255), cut(roles, 100), action.name(),
                    userId, cut(details, 500), clientIp());
        } catch (Exception e) {
            log.error("Could not write {} to the audit log: {}", action, e.getMessage());
        }
    }

    // A failed login can contain any text, so keep it inside the column size
    private static String cut(String text, int max) {
        return text != null && text.length() > max ? text.substring(0, max) : text;
    }

    // The gateway sets X-Client-IP. Without the gateway, use the address of the connection.
    private static String clientIp() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            String ip = attrs.getRequest().getHeader("X-Client-IP");
            return ip != null && !ip.isBlank() && ip.length() <= 64 ? ip : attrs.getRequest().getRemoteAddr();
        }
        return null;
    }
}
