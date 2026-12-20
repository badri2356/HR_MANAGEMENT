package com.employee.dtos.request;

public record ProvisionRequest(
        String email,
        Long employeeId
) {}