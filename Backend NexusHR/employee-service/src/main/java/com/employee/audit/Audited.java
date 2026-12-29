package com.employee.audit;

import com.employee.domain.enums.AuditAction;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Put this on a @Transactional service method to write an audit log entry when it succeeds.
 * The texts are SpEL: use the method's parameters (#id) and its answer (#result).
 */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface Audited {

    AuditAction action();

    /** Which record, e.g. "#id" or "#result.id" */
    String entityId();

    /** Normal text with values in #{...}, e.g. "Reason: #{#reason}" */
    String details() default "";
}
