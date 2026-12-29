package com.zidio.nexushr.gateway;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.cloud.gateway.filter.ratelimit.RateLimiter;
import org.springframework.cloud.gateway.filter.ratelimit.RedisRateLimiter;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import reactor.core.publisher.Mono;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

// Behind nginx (docker-compose) every user must have their own limit, not one limit for the nginx address.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"server.forward-headers-strategy=native", "EMPLOYEE_SERVICE_URL=http://localhost:65530"})
class BehindProxyTests {

    @MockitoBean
    private RedisRateLimiter limiter;
    @LocalServerPort
    private int port;

    @Test
    void theLimitCountsTheAddressFromTheProxy() throws Exception {
        when(limiter.isAllowed(anyString(), anyString()))
                .thenReturn(Mono.just(new RateLimiter.Response(true, Map.of())));

        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/employees"))
                .header("X-Forwarded-For", "203.0.113.7").build();
        HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.discarding());

        verify(limiter).isAllowed("employee-service", "203.0.113.7");
    }
}
