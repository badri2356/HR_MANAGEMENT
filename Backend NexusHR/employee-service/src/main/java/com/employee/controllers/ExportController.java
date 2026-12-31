package com.employee.controllers;

import com.employee.domain.enums.ExportFormat;
import com.employee.dtos.response.ExportFile;
import com.employee.services.service.ExportService;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.YearMonth;

// Downloads as Excel (?format=XLSX) or PDF (?format=PDF).
// The files hold data of the whole company, so only HR and ADMIN can use every method here.
@RestController
@PreAuthorize("hasAnyRole('ADMIN', 'HR')")
public class ExportController {

    private final ExportService exportService;

    public ExportController(ExportService exportService) {
        this.exportService = exportService;
    }

    @GetMapping("/api/employees/export")
    public ResponseEntity<byte[]> exportEmployees(@RequestParam ExportFormat format) {
        return download(exportService.exportEmployees(format));
    }

    @GetMapping("/api/attendance/export")
    public ResponseEntity<byte[]> exportAttendance(@RequestParam YearMonth month, @RequestParam ExportFormat format) {
        return download(exportService.exportAttendance(month, format));
    }

    @GetMapping("/api/payroll/runs/{runId}/export")
    public ResponseEntity<byte[]> exportPayroll(@PathVariable Long runId, @RequestParam ExportFormat format) {
        return download(exportService.exportPayroll(runId, format));
    }

    private ResponseEntity<byte[]> download(ExportFile file) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .header(HttpHeaders.CONTENT_DISPOSITION,          // "save it with this name"
                        ContentDisposition.attachment().filename(file.fileName()).build().toString())
                .cacheControl(CacheControl.noStore())             // personal data: browsers must not keep a copy
                .body(file.content());
    }
}
