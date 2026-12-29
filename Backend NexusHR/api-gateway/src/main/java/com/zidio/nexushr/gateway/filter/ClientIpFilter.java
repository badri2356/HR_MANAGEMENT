package com.zidio.nexushr.gateway.filter;

import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;

/**
 * Tells the services the real client address (for the audit log). They only see the gateway's own address.
 * A value sent by the client is always replaced, so nobody can fake it.
 */
@Component
public class ClientIpFilter implements GlobalFilter, Ordered {

    public static final String HEADER = "X-Client-IP";

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String ip = clientIp(exchange);
        return chain.filter(exchange.mutate()
                .request(request -> request.headers(headers -> headers.set(HEADER, ip)))
                .build());
    }

    // The address of the connection. X-Forwarded-For is not read here, because a client can fake it.
    // Behind a proxy (nginx in docker-compose) SERVER_FORWARD_HEADERS_STRATEGY=native makes the server
    // put the proxy's X-Forwarded-For value in getRemoteAddress(). Use that only behind a trusted proxy.
    public static String clientIp(ServerWebExchange exchange) {
        InetSocketAddress address = exchange.getRequest().getRemoteAddress();
        if (address == null) {
            return "unknown";
        }
        return address.getAddress() == null ? address.getHostString() : address.getAddress().getHostAddress();
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 1;
    }
}
