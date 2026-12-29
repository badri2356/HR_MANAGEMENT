package com.zidio.nexushr.auth.audit;

import com.zidio.nexushr.auth.domain.enums.AuditAction;
import com.zidio.nexushr.auth.dto.request.LoginRequest;
import com.zidio.nexushr.auth.dto.response.AuthResponse;
import com.zidio.nexushr.auth.exceptions.AccountInactiveException;
import com.zidio.nexushr.auth.services.service.AuditLogService;
import com.zidio.nexushr.auth.services.service.JwtService;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.annotation.AfterReturning;
import org.aspectj.lang.annotation.AfterThrowing;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.core.annotation.Order;
import org.springframework.security.core.AuthenticationException;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.stream.Collectors;

/**
 * Writes login, failed login and logout to the audit log. AuthServiceImpl doesn't know about it.
 * It runs outside the transaction: a failed login is rolled back, but its log entry must stay.
 */
@Aspect
@Component
@Order(0)   // the transaction has the lowest precedence, so this is outside it
public class LoginAuditAspect {

    private static final String LOGIN = "execution(* com.zidio.nexushr.auth.services.service.AuthService.login(..))";
    private static final String LOGOUT = "execution(* com.zidio.nexushr.auth.services.service.AuthService.logout(..))";

    private final AuditLogService auditLogService;
    private final JwtService jwtService;

    public LoginAuditAspect(AuditLogService auditLogService, JwtService jwtService) {
        this.auditLogService = auditLogService;
        this.jwtService = jwtService;
    }

    @AfterReturning(pointcut = LOGIN, returning = "response")
    public void loggedIn(AuthResponse response) {
        record(AuditAction.LOGIN_SUCCESS, response.getAccessToken());
    }

    @AfterThrowing(pointcut = LOGIN, throwing = "error")
    public void loginFailed(JoinPoint call, RuntimeException error) {
        // Only refused logins. A technical error (e.g. database down) is not a failed login.
        if (error instanceof AuthenticationException || error instanceof AccountInactiveException) {
            LoginRequest request = (LoginRequest) call.getArgs()[0];
            auditLogService.record(AuditAction.LOGIN_FAILED, request.getEmail().trim().toLowerCase(),
                    null, null, error.getMessage());
        }
    }

    @AfterReturning(LOGOUT)
    public void loggedOut(JoinPoint call) {
        String authorization = (String) call.getArgs()[1];
        record(AuditAction.LOGOUT, authorization != null && authorization.startsWith("Bearer ")
                ? authorization.substring(7) : null);
    }

    private void record(AuditAction action, String accessToken) {
        Claims claims = readClaims(accessToken);
        auditLogService.record(action, claims == null ? "unknown" : claims.getSubject(), roles(claims), null, null);
    }

    private Claims readClaims(String accessToken) {
        if (accessToken == null) {
            return null;
        }
        try {
            return jwtService.parse(accessToken);
        } catch (ExpiredJwtException e) {
            return e.getClaims();   // normal at logout: the signature is valid, so we still know who it is
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static String roles(Claims claims) {
        if (claims == null || !(claims.get("roles") instanceof List<?> roles)) {
            return null;
        }
        return roles.stream()
                .map(role -> role.toString().replaceFirst("^ROLE_", ""))
                .sorted()
                .collect(Collectors.joining(","));
    }
}
