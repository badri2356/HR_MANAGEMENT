package com.zidio.nexushr.gateway.config;

import com.zidio.nexushr.gateway.filter.ClientIpFilter;
import org.springframework.cloud.gateway.filter.ratelimit.KeyResolver;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import reactor.core.publisher.Mono;

// The limits themselves are in application.yml
@Configuration
public class RateLimitConfig {

    // Who is counted: one counter per IP address and route.
    // Not per token: the gateway doesn't check tokens, so a new fake token each time would avoid the limit.
    @Bean
    public KeyResolver clientIpKeyResolver() {
        return exchange -> Mono.just(ClientIpFilter.clientIp(exchange));
    }
}
