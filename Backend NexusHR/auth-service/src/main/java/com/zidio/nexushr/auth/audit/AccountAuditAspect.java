package com.zidio.nexushr.auth.audit;

import com.zidio.nexushr.auth.domain.entity.PasswordResetToken;
import com.zidio.nexushr.auth.domain.entity.User;
import com.zidio.nexushr.auth.domain.enums.AuditAction;
import com.zidio.nexushr.auth.dto.request.ForgotPasswordRequest;
import com.zidio.nexushr.auth.dto.request.ResetPasswordRequest;
import com.zidio.nexushr.auth.dto.response.UserSummaryDto;
import com.zidio.nexushr.auth.repositories.PasswordResetTokenRepository;
import com.zidio.nexushr.auth.security.TokenUtil;
import com.zidio.nexushr.auth.services.service.AuditLogService;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.AfterReturning;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.core.annotation.Order;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.stream.Collectors;

/**
 * Writes role changes, enable/disable and password resets to the audit log.
 * Like LoginAuditAspect it runs after the commit, so a refused change is never logged.
 */
@Aspect
@Component
@Order(0)   // outside the transaction
public class AccountAuditAspect {

    private static final String SERVICE = "execution(* com.zidio.nexushr.auth.services.service.";

    private final AuditLogService auditLogService;
    private final PasswordResetTokenRepository resetTokens;

    public AccountAuditAspect(AuditLogService auditLogService, PasswordResetTokenRepository resetTokens) {
        this.auditLogService = auditLogService;
        this.resetTokens = resetTokens;
    }

    @AfterReturning(pointcut = SERVICE + "AdminService.assignRoles(..))", returning = "user")
    public void rolesChanged(UserSummaryDto user) {
        recordByAdmin(AuditAction.USER_ROLES_CHANGED, user, "new roles: " + String.join(", ", user.roles()));
    }

    @AfterReturning(pointcut = SERVICE + "AdminService.updateStatus(..))", returning = "user")
    public void statusChanged(UserSummaryDto user) {
        recordByAdmin(AuditAction.USER_STATUS_CHANGED, user, "new status: " + user.status());
    }

    // Also logged when no account has this email: many of these can mean someone is guessing addresses
    @AfterReturning(SERVICE + "AuthService.forgotPassword(..))")
    public void resetRequested(JoinPoint call) {
        String email = ((ForgotPasswordRequest) call.getArgs()[0]).getEmail().trim().toLowerCase();
        auditLogService.record(AuditAction.PASSWORD_RESET_REQUESTED, email, null, null, null);
    }

    // Around: the link is deleted by the reset, so we must read who it belongs to before
    @Around(SERVICE + "AuthService.resetPassword(..))")
    public Object passwordChanged(ProceedingJoinPoint call) throws Throwable {
        ResetPasswordRequest request = (ResetPasswordRequest) call.getArgs()[0];
        User user = resetTokens.findByToken(TokenUtil.sha256Hex(request.getToken()))
                .map(PasswordResetToken::getUser)
                .orElse(null);

        Object result = call.proceed();   // throws for a wrong or expired link: nothing is logged

        if (user != null) {
            auditLogService.record(AuditAction.PASSWORD_CHANGED, user.getEmail(), null, user.getId(),
                    "Password set with an email link");
        }
        return result;
    }

    // Who = the logged-in ADMIN or HR, entity = the user that was changed
    private void recordByAdmin(AuditAction action, UserSummaryDto user, String change) {
        Authentication admin = SecurityContextHolder.getContext().getAuthentication();
        String roles = admin == null ? null : admin.getAuthorities().stream()
                .map(a -> a.getAuthority().replaceFirst("^ROLE_", ""))
                .sorted()
                .collect(Collectors.joining(","));
        auditLogService.record(action, admin == null ? "unknown" : admin.getName(), roles, user.id(),
                user.email() + ", " + change);
    }
}
