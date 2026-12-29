package com.zidio.nexushr.gateway.filter;

import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.time.Instant;

/**
 * RequestRateLimiter answers 429 with an empty body. With throw-on-limit it throws instead,
 * and this filter writes the same JSON as the services' ErrorResponse, so the frontend can show the message.
 */
@Component
public class TooManyRequestsFilter implements GlobalFilter, Ordered {

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        return chain.filter(exchange)
                .onErrorResume(HttpClientErrorException.TooManyRequests.class, e -> writeJson(exchange.getResponse()));
    }

    private Mono<Void> writeJson(ServerHttpResponse response) {
        String json = """
                {"status":429,"message":"Too many requests. Please wait a minute and try again.","timeStamp":"%s"}"""
                .formatted(Instant.now());
        response.setStatusCode(HttpStatus.TOO_MANY_REQUESTS);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        DataBuffer body = response.bufferFactory().wrap(json.getBytes(StandardCharsets.UTF_8));
        return response.writeWith(Mono.just(body));
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 2;
    }
}
