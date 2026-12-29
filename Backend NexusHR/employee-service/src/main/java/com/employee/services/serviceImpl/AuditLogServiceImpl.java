package com.employee.services.serviceImpl;

import com.employee.domain.entity.AuditLog;
import com.employee.domain.enums.AuditAction;
import com.employee.dtos.response.AuditLogResponseDto;
import com.employee.dtos.response.PageResponse;
import com.employee.repositories.AuditLogRepository;
import com.employee.services.service.AuditLogService;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class AuditLogServiceImpl implements AuditLogService {

    private static final ZoneId OFFICE_ZONE = ZoneId.of("Asia/Kolkata");

    private final AuditLogRepository auditLogRepository;

    public AuditLogServiceImpl(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    // MANDATORY: must run inside the transaction of the audited action.
    // So both are saved, or both are rolled back: no change without its log entry.
    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void record(AuditAction action, Long entityId, String details) {
        Authentication user = SecurityContextHolder.getContext().getAuthentication();

        auditLogRepository.save(new AuditLog(
                user == null ? "system" : user.getName(),
                user == null ? null : roles(user),
                action.name(),
                action.getEntityType(),
                entityId,
                details,
                clientIp()));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<AuditLogResponseDto> search(AuditAction action, String user, LocalDate from, LocalDate to,
                                                    int page, int size) {
        if (from != null && to != null && to.isBefore(from)) {
            throw new IllegalArgumentException("The 'to' date can't be before the 'from' date");
        }
        // id as the second sort: entries with the same time keep a fixed order across pages
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by("createdAt", "id").descending());

        return new PageResponse<>(auditLogRepository.findAll(filter(action, user, from, to), pageable)
                .map(AuditLogResponseDto::from));
    }

    private static Specification<AuditLog> filter(AuditAction action, String user, LocalDate from, LocalDate to) {
        return (log, query, cb) -> {
            List<Predicate> conditions = new ArrayList<>();
            if (action != null) {
                conditions.add(cb.equal(log.get("action"), action.name()));
            }
            if (user != null && !user.isBlank()) {
                conditions.add(cb.like(cb.lower(log.get("userEmail")), "%" + escape(user.trim().toLowerCase()) + "%", '\\'));
            }
            if (from != null) {
                conditions.add(cb.greaterThanOrEqualTo(log.get("createdAt"), from.atStartOfDay(OFFICE_ZONE).toInstant()));
            }
            if (to != null) {   // before the next midnight, so the whole "to" day is included
                conditions.add(cb.lessThan(log.get("createdAt"), to.plusDays(1).atStartOfDay(OFFICE_ZONE).toInstant()));
            }
            return cb.and(conditions.toArray(Predicate[]::new));
        };
    }

    // In LIKE, _ and % mean "anything". Here they are normal letters of an email address.
    private static String escape(String text) {
        return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static String roles(Authentication user) {
        return user.getAuthorities().stream()
                .map(a -> a.getAuthority().replaceFirst("^ROLE_", ""))
                .sorted()
                .collect(Collectors.joining(","));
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
