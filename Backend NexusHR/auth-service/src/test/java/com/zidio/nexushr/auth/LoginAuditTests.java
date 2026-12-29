package com.zidio.nexushr.auth;

import com.zidio.nexushr.auth.audit.LoginAuditAspect;
import com.zidio.nexushr.auth.domain.enums.AuditAction;
import com.zidio.nexushr.auth.dto.request.LoginRequest;
import com.zidio.nexushr.auth.dto.request.RefreshTokenRequest;
import com.zidio.nexushr.auth.dto.response.AuthResponse;
import com.zidio.nexushr.auth.exceptions.AccountInactiveException;
import com.zidio.nexushr.auth.services.service.AuditLogService;
import com.zidio.nexushr.auth.services.service.AuthService;
import com.zidio.nexushr.auth.services.serviceImpl.AuditLogServiceImpl;
import com.zidio.nexushr.auth.services.serviceImpl.JwtServiceImpl;
import org.junit.jupiter.api.Test;
import org.springframework.aop.aspectj.annotation.AspectJProxyFactory;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.userdetails.User;

import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

// Which login events are logged, without a database: the real aspect around a mock AuthService.
class LoginAuditTests {

    private static final String SECRET = Base64.getEncoder().encodeToString(new byte[32]);   // for tests only

    private final AuthService target = mock();
    private final AuditLogService audit = mock();
    private final JwtServiceImpl jwt = new JwtServiceImpl(SECRET, 60_000);
    private final AuthService service = proxy();

    private final LoginRequest login = new LoginRequest(" Admin@Example.com ", "password");

    @Test
    void loginIsLoggedWithTheRoles() {
        when(target.login(login)).thenReturn(new AuthResponse(token(jwt), "refresh", "Bearer", 1L));
        service.login(login);
        verify(audit).record(AuditAction.LOGIN_SUCCESS, "admin@example.com", "ADMIN,HR", null, null);
    }

    @Test
    void refusedLoginsAreLogged() {
        when(target.login(login)).thenThrow(new BadCredentialsException("Invalid email or password"))
                .thenThrow(new AccountInactiveException("User is not active"));

        assertThatThrownBy(() -> service.login(login)).isInstanceOf(BadCredentialsException.class);
        verify(audit).record(AuditAction.LOGIN_FAILED, "admin@example.com", null, null, "Invalid email or password");

        assertThatThrownBy(() -> service.login(login)).isInstanceOf(AccountInactiveException.class);
        verify(audit).record(AuditAction.LOGIN_FAILED, "admin@example.com", null, null, "User is not active");
    }

    @Test
    void technicalErrorIsNotAFailedLogin() {
        when(target.login(login)).thenThrow(new DataAccessResourceFailureException("database down"));
        assertThatThrownBy(() -> service.login(login)).isInstanceOf(DataAccessResourceFailureException.class);
        verifyNoInteractions(audit);
    }

    @Test
    void logoutKnowsTheUserAlsoWithAnExpiredToken() {
        String expired = token(new JwtServiceImpl(SECRET, -60_000));
        service.logout(new RefreshTokenRequest(), "Bearer " + expired);
        verify(audit).record(AuditAction.LOGOUT, "admin@example.com", "ADMIN,HR", null, null);
    }

    @Test
    void logoutWithoutOrWithAFakeTokenIsUnknown() {
        service.logout(new RefreshTokenRequest(), null);
        service.logout(new RefreshTokenRequest(), "Bearer fake");
        verify(audit, times(2)).record(AuditAction.LOGOUT, "unknown", null, null, null);
    }

    @Test
    void aBrokenAuditLogDoesNotStopALogin() {
        JdbcTemplate jdbc = mock();
        when(jdbc.update(anyString(), any(Object[].class))).thenThrow(new DataAccessResourceFailureException("no table"));
        assertThatCode(() -> new AuditLogServiceImpl(jdbc).record(AuditAction.LOGOUT, "a@example.com", null, null, null))
                .doesNotThrowAnyException();
    }

    private AuthService proxy() {
        AspectJProxyFactory factory = new AspectJProxyFactory(target);
        factory.addAspect(new LoginAuditAspect(audit, jwt));
        return factory.getProxy();
    }

    private static String token(JwtServiceImpl jwt) {
        return jwt.generateAccessToken(User.withUsername("admin@example.com").password("x").roles("HR", "ADMIN").build());
    }
}
