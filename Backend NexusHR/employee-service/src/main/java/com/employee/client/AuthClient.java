package com.employee.client;

import com.employee.dtos.request.ProvisionRequest;
import com.employee.dtos.response.ApiResponse;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

import java.util.Map;

// Authorization header is added by FeignConfig.bearerTokenForwarder
@FeignClient(name = "auth-service", url = "${app.auth-url:http://localhost:8081}")
public interface AuthClient {

    @PostMapping("/api/admin/users/provision")
    ApiResponse<Map<String, Long>> provision(@RequestBody ProvisionRequest request);
}
