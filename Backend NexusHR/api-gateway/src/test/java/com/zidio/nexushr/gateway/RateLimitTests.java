package com.zidio.nexushr.gateway;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.cloud.gateway.filter.ratelimit.RateLimiter;
import org.springframework.cloud.gateway.filter.ratelimit.RedisRateLimiter;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import reactor.core.publisher.Mono;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

// The gateway with a mock rate limiter (no Redis). Port 65530 is closed: an allowed request ends with 503.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"AUTH_SERVICE_URL=http://localhost:65530", "EMPLOYEE_SERVICE_URL=http://localhost:65530"})
class RateLimitTests {

    @MockitoBean
    private RedisRateLimiter limiter;
    @Autowired
    private RouteLocator routes;
    @LocalServerPort
    private int port;

    @BeforeEach
    void allowEverything() {
        answer(true);
    }

    @ParameterizedTest
    @CsvSource({
            "/api/auth/login, auth-login",
            "/api/auth/forgot-password, auth-forgot-password",
            "/api/auth/me, auth-service",
            "/api/admin/users, auth-service-admin",
            "/api/employees, employee-service",
            "/api/audit-logs, employee-service",
    })
    void everyPathUsesTheLimitOfItsRoute(String path, String route) throws Exception {
        assertThat(get(path).statusCode()).isEqualTo(503);
        verify(limiter).isAllowed(eq(route), anyString());
    }

    @Test
    void overTheLimitIs429WithAMessageTheFrontendCanRead() throws Exception {
        answer(false);
        HttpResponse<String> response = get("/api/auth/login");

        assertThat(response.statusCode()).isEqualTo(429);
        assertThat(response.headers().firstValue("Content-Type")).hasValue("application/json");
        assertThat(response.headers().firstValue("Access-Control-Allow-Origin")).hasValue("http://localhost:5173");
        assertThat(response.body()).contains("\"status\":429",
                "\"message\":\"Too many requests. Please wait a minute and try again.\"");
    }

    @Test
    void aFakeForwardedAddressIsIgnored() throws Exception {
        get("/api/employees");   // sends X-Forwarded-For: 203.0.113.7
        verify(limiter).isAllowed("employee-service", "127.0.0.1");
    }

    @Test
    void noRouteIsWithoutALimit() {
        assertThat(routes.getRoutes().collectList().block())
                .isNotEmpty()
                .allSatisfy(route -> assertThat(route.getFilters().toString()).contains("RequestRateLimiter"));
    }

    private void answer(boolean allowed) {
        when(limiter.isAllowed(anyString(), anyString()))
                .thenReturn(Mono.just(new RateLimiter.Response(allowed, Map.of())));
    }

    private HttpResponse<String> get(String path) throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("Origin", "http://localhost:5173")
                .header("X-Forwarded-For", "203.0.113.7").build();
        return HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
    }
}
