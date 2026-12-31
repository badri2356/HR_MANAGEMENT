package com.employee.dtos.response;

// A finished file on its way from the service to the controller. It is kept in memory, never saved to disk.
public record ExportFile(
        String fileName,
        String contentType,
        byte[] content
) {
}
