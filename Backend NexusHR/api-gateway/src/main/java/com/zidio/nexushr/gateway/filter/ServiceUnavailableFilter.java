package com.zidio.nexushr.gateway.filter;

import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.net.ConnectException;

/**
 * If a service is not running, the connection is refused and the gateway would answer 500.
 * 503 tells the frontend the truth: the service is unavailable, try again later.
 */
@Component
public class ServiceUnavailableFilter implements GlobalFilter, Ordered {

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        return chain.filter(exchange)
                .onErrorMap(ConnectException.class, e -> new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE, "Service is unavailable, please try again", e));
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE;   // wrap every other filter, including the one that calls the service
    }
}
