package com.employee;

import com.employee.audit.AuditAspect;
import com.employee.audit.Audited;
import com.employee.config.TransactionConfig;
import com.employee.domain.entity.AuditLog;
import com.employee.domain.enums.AuditAction;
import com.employee.dtos.response.AuditLogResponseDto;
import com.employee.dtos.response.PageResponse;
import com.employee.repositories.AuditLogRepository;
import com.employee.services.service.AuditLogService;
import com.employee.services.serviceImpl.*;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.reflect.MethodSignature;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.mockito.ArgumentCaptor;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.EnableAspectJAutoProxy;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.AbstractPlatformTransactionManager;
import org.springframework.transaction.support.DefaultTransactionStatus;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

// The audit log without a database.
class AuditLogTests {

    private final AuditLogRepository repository = mock();
    private final AuditLogServiceImpl service = new AuditLogServiceImpl(repository);

    @AfterEach
    void cleanUp() {
        SecurityContextHolder.clearContext();
        RequestContextHolder.resetRequestAttributes();
    }

    @Test
    void entryHasUserRolesAndIp() {
        SecurityContextHolder.getContext().setAuthentication(
                new TestingAuthenticationToken("hr@example.com", null, "ROLE_HR", "ROLE_ADMIN"));
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("X-Client-IP", "203.0.113.7");
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(request));

        service.record(AuditAction.EMPLOYEE_EXITED, 5L, "x".repeat(600));

        ArgumentCaptor<AuditLog> saved = ArgumentCaptor.forClass(AuditLog.class);
        verify(repository).save(saved.capture());
        AuditLog log = saved.getValue();
        assertThat(log.getUserEmail()).isEqualTo("hr@example.com");
        assertThat(log.getUserRole()).isEqualTo("ADMIN,HR");
        assertThat(log.getAction()).isEqualTo("EMPLOYEE_EXITED");
        assertThat(log.getEntityType()).isEqualTo("EMPLOYEE");
        assertThat(log.getEntityId()).isEqualTo(5L);
        assertThat(log.getIpAddress()).isEqualTo("203.0.113.7");
        assertThat(log.getDetails()).hasSize(500);
        assertThat(log.getCreatedAt()).isNotNull();
    }

    @Test
    void searchLimitsThePageSizeAndChecksTheDates() {
        when(repository.findAll(any(Specification.class), any(Pageable.class))).thenReturn(Page.empty());
        service.search(null, null, null, null, -1, 5000);

        ArgumentCaptor<Pageable> page = ArgumentCaptor.forClass(Pageable.class);
        verify(repository).findAll(any(Specification.class), page.capture());
        assertThat(page.getValue().getPageNumber()).isZero();
        assertThat(page.getValue().getPageSize()).isEqualTo(100);

        LocalDate today = LocalDate.now();
        assertThatThrownBy(() -> service.search(null, null, today, today.minusDays(1), 0, 20))
                .isInstanceOf(IllegalArgumentException.class);
    }

    // The texts in @Audited are only read at runtime, so a typo would break the action. Try each one.
    @ParameterizedTest
    @MethodSource("auditedMethods")
    void everyAuditedMethodHasWorkingTexts(Method method) throws Exception {
        Object[] args = Arrays.stream(method.getParameterTypes())
                .map(type -> type == Long.class ? 7L : type == String.class ? "text" : null).toArray();
        Object result = method.getReturnType() == void.class ? null
                : filled(method.getReturnType());
        MethodSignature signature = mock();
        when(signature.getMethod()).thenReturn(method);
        JoinPoint call = mock();
        when(call.getSignature()).thenReturn(signature);
        when(call.getArgs()).thenReturn(args);
        when(call.getTarget()).thenReturn(this);
        AuditLogService audit = mock();
        Audited audited = method.getAnnotation(Audited.class);

        new AuditAspect(audit).writeLog(call, audited, result);

        verify(audit).record(eq(audited.action()), eq(7L), any());
        assertThat(method.isAnnotationPresent(Transactional.class)).isTrue();
    }

    // An answer with a value in every field. Empty fields would hide values that can't become text.
    private static Object filled(Class<?> type) throws Exception {
        Object answer = type.getDeclaredConstructor().newInstance();
        for (Field field : type.getDeclaredFields()) {
            Class<?> t = field.getType();
            Object value = t == Long.class ? (Object) 7L : t == String.class ? "text" : t == LocalDate.class ? LocalDate.now()
                    : t == Instant.class ? Instant.now() : t == BigDecimal.class ? BigDecimal.TEN
                    : t == List.class ? List.of("a", "b") : t.isEnum() ? t.getEnumConstants()[0] : null;
            if (value != null) {
                field.setAccessible(true);
                field.set(answer, value);
            }
        }
        return answer;
    }

    static Stream<Method> auditedMethods() {
        List<Method> methods = Stream.of(EmployeeServiceImpl.class, LeaveRequestServiceImpl.class,
                        PayrollServiceImpl.class, EmployeeDocumentServiceImpl.class)
                .flatMap(type -> Arrays.stream(type.getDeclaredMethods()))
                .filter(method -> method.isAnnotationPresent(Audited.class))
                .toList();
        assertThat(methods).hasSize(14);
        return methods.stream();
    }

    @Test
    void entryIsWrittenInsideTheTransactionAndOnlyOnSuccess() {
        try (var context = new AnnotationConfigApplicationContext(TestApp.class)) {
            Sample sample = context.getBean(Sample.class);
            RecordingAudit audit = context.getBean(RecordingAudit.class);

            sample.change(3L, false);
            assertThat(audit.entries).containsExactly("PAYROLL_PAID 3 id 3, in transaction: true");

            assertThatThrownBy(() -> sample.change(4L, true)).isInstanceOf(IllegalStateException.class);
            assertThat(audit.entries).hasSize(1);
        }
    }

    @EnableAspectJAutoProxy(proxyTargetClass = true)
    @Import({TransactionConfig.class, AuditAspect.class, Sample.class, RecordingAudit.class})
    static class TestApp {
        @Bean
        PlatformTransactionManager transactionManager() {
            return new AbstractPlatformTransactionManager() {
                @Override protected Object doGetTransaction() { return new Object(); }
                @Override protected void doBegin(Object transaction, TransactionDefinition definition) { }
                @Override protected void doCommit(DefaultTransactionStatus status) { }
                @Override protected void doRollback(DefaultTransactionStatus status) { }
            };
        }
    }

    static class Sample {
        @Audited(action = AuditAction.PAYROLL_PAID, entityId = "#id", details = "id #{#id}")
        @Transactional
        public void change(Long id, boolean fail) {
            if (fail) throw new IllegalStateException("refused");
        }
    }

    static class RecordingAudit implements AuditLogService {
        final List<String> entries = new ArrayList<>();

        @Override
        public void record(AuditAction action, Long entityId, String details) {
            entries.add(action + " " + entityId + " " + details
                    + ", in transaction: " + TransactionSynchronizationManager.isActualTransactionActive());
        }

        @Override
        public PageResponse<AuditLogResponseDto> search(AuditAction action, String user, LocalDate from, LocalDate to,
                                                        int page, int size) {
            return null;
        }
    }
}
