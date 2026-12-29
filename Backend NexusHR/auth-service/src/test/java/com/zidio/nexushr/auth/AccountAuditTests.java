package com.zidio.nexushr.auth;

import com.zidio.nexushr.auth.audit.AccountAuditAspect;
import com.zidio.nexushr.auth.domain.entity.PasswordResetToken;
import com.zidio.nexushr.auth.domain.entity.User;
import com.zidio.nexushr.auth.domain.enums.AuditAction;
import com.zidio.nexushr.auth.dto.request.ForgotPasswordRequest;
import com.zidio.nexushr.auth.dto.request.ResetPasswordRequest;
import com.zidio.nexushr.auth.dto.response.UserSummaryDto;
import com.zidio.nexushr.auth.repositories.PasswordResetTokenRepository;
import com.zidio.nexushr.auth.security.TokenUtil;
import com.zidio.nexushr.auth.services.service.AdminService;
import com.zidio.nexushr.auth.services.service.AuditLogService;
import com.zidio.nexushr.auth.services.service.AuthService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.aop.aspectj.annotation.AspectJProxyFactory;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

// Role, status and password events, without a database: the real aspect around mock services.
class AccountAuditTests {

    private final AdminService adminTarget = mock();
    private final AuthService authTarget = mock();
    private final AuditLogService audit = mock();
    private final PasswordResetTokenRepository tokens = mock();
    private final AdminService admin = proxy(adminTarget);
    private final AuthService auth = proxy(authTarget);

    @BeforeEach
    void login() {
        SecurityContextHolder.getContext().setAuthentication(
                new TestingAuthenticationToken("admin@example.com", null, "ROLE_ADMIN"));
    }

    @AfterEach
    void cleanUp() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void roleChangeIsLogged() {
        when(adminTarget.assignRoles(any(), any(), any())).thenReturn(rohit("ACTIVE", Set.of("MANAGER", "EMPLOYEE")));
        admin.assignRoles(5L, null, "admin@example.com");
        verify(audit).record(AuditAction.USER_ROLES_CHANGED, "admin@example.com", "ADMIN", 5L,
                "rohit@example.com, new roles: EMPLOYEE, MANAGER");
    }

    @Test
    void enableAndDisableAreLogged() {
        when(adminTarget.updateStatus(any(), any(), any())).thenReturn(rohit("DISABLED", Set.of()), rohit("ACTIVE", Set.of()));
        admin.updateStatus(5L, null, null);
        admin.updateStatus(5L, null, null);
        verify(audit).record(AuditAction.USER_STATUS_CHANGED, "admin@example.com", "ADMIN", 5L,
                "rohit@example.com, new status: DISABLED");
        verify(audit).record(AuditAction.USER_STATUS_CHANGED, "admin@example.com", "ADMIN", 5L,
                "rohit@example.com, new status: ACTIVE");
    }

    @Test
    void refusedChangesAreNotLogged() {
        when(adminTarget.assignRoles(any(), any(), any())).thenThrow(new IllegalArgumentException("own role"));
        assertThatThrownBy(() -> admin.assignRoles(1L, null, null)).isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(audit);
    }

    @Test
    void forgotPasswordIsLogged() {
        ForgotPasswordRequest request = new ForgotPasswordRequest();
        request.setEmail("Rohit@Example.com ");
        auth.forgotPassword(request);
        verify(audit).record(AuditAction.PASSWORD_RESET_REQUESTED, "rohit@example.com", null, null, null);
    }

    @Test
    void onlyASuccessfulResetIsLogged() {
        User user = new User();
        user.setId(5L);
        user.setEmail("rohit@example.com");
        PasswordResetToken link = new PasswordResetToken();
        link.setUser(user);
        when(tokens.findByToken(TokenUtil.sha256Hex("link"))).thenReturn(Optional.of(link));
        ResetPasswordRequest request = new ResetPasswordRequest();
        request.setToken("link");

        doThrow(new IllegalArgumentException("expired")).doNothing().when(authTarget).resetPassword(request);
        assertThatThrownBy(() -> auth.resetPassword(request)).isInstanceOf(IllegalArgumentException.class);
        verifyNoInteractions(audit);

        auth.resetPassword(request);
        verify(audit).record(AuditAction.PASSWORD_CHANGED, "rohit@example.com", null, 5L,
                "Password set with an email link");
    }

    private static UserSummaryDto rohit(String status, Set<String> roles) {
        return new UserSummaryDto(5L, "rohit@example.com", status, new TreeSet<>(roles), 2L, null);
    }

    private <T> T proxy(T target) {
        AspectJProxyFactory factory = new AspectJProxyFactory(target);
        factory.addAspect(new AccountAuditAspect(audit, tokens));
        return factory.getProxy();
    }
}
