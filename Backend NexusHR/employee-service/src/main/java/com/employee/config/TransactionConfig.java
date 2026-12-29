package com.employee.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.transaction.annotation.EnableTransactionManagement;

/**
 * The transaction must start before AuditAspect and end after it (a lower number is further outside).
 * Then an action and its audit log entry are saved together. With the default order this isn't guaranteed.
 */
@Configuration
@EnableTransactionManagement(proxyTargetClass = true, order = Ordered.LOWEST_PRECEDENCE - 1)
public class TransactionConfig {
}
