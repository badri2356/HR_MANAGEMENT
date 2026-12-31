package com.employee.services.service;

import com.employee.domain.enums.ExportFormat;
import com.employee.dtos.response.ExportFile;

import java.time.YearMonth;

public interface ExportService {

    ExportFile exportEmployees(ExportFormat format);

    ExportFile exportAttendance(YearMonth month, ExportFormat format);

    ExportFile exportPayroll(Long runId, ExportFormat format);
}
