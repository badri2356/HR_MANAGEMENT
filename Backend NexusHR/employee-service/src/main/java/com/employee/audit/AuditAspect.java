package com.employee.audit;

import com.employee.services.service.AuditLogService;
import org.aspectj.lang.JoinPoint;
import org.aspectj.lang.annotation.AfterReturning;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.context.expression.MethodBasedEvaluationContext;
import org.springframework.core.DefaultParameterNameDiscoverer;
import org.springframework.core.Ordered;
import org.springframework.core.ParameterNameDiscoverer;
import org.springframework.core.annotation.Order;
import org.springframework.core.convert.support.DefaultConversionService;
import org.springframework.expression.ExpressionParser;
import org.springframework.expression.ParserContext;
import org.springframework.expression.spel.standard.SpelExpressionParser;
import org.springframework.expression.spel.support.StandardTypeConverter;
import org.springframework.stereotype.Component;

import java.time.temporal.Temporal;

/**
 * Writes the audit log for every method with @Audited, so the services contain no logging code.
 * AfterReturning: only when the method succeeded. A refused action changed nothing.
 */
@Aspect
@Component
@Order(Ordered.LOWEST_PRECEDENCE)   // inside the transaction, see TransactionConfig
public class AuditAspect {

    private static final StandardTypeConverter TO_TEXT = textConverter();

    private final AuditLogService auditLogService;
    private final ExpressionParser parser = new SpelExpressionParser();
    private final ParameterNameDiscoverer parameterNames = new DefaultParameterNameDiscoverer();

    public AuditAspect(AuditLogService auditLogService) {
        this.auditLogService = auditLogService;
    }

    @AfterReturning(pointcut = "@annotation(audited)", returning = "result")
    public void writeLog(JoinPoint call, Audited audited, Object result) {
        var method = ((MethodSignature) call.getSignature()).getMethod();
        var values = new MethodBasedEvaluationContext(call.getTarget(), method, call.getArgs(), parameterNames);
        values.setVariable("result", result);
        values.setTypeConverter(TO_TEXT);

        Long entityId = parser.parseExpression(audited.entityId()).getValue(values, Long.class);
        String details = audited.details().isEmpty() ? null
                : parser.parseExpression(audited.details(), ParserContext.TEMPLATE_EXPRESSION)
                        .getValue(values, String.class);

        auditLogService.record(audited.action(), entityId, details);
    }

    // SpEL can't put dates (LocalDate, Instant...) into a text by itself
    private static StandardTypeConverter textConverter() {
        DefaultConversionService conversion = new DefaultConversionService();
        conversion.addConverter(Temporal.class, String.class, Object::toString);
        return new StandardTypeConverter(conversion);
    }
}
