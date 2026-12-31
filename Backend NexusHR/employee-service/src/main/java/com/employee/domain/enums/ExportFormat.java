package com.employee.domain.enums;

import lombok.Getter;

// The two file types HR can download
@Getter
public enum ExportFormat {

    XLSX("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    PDF("application/pdf");

    private final String contentType;   // tells the browser what kind of file it gets

    ExportFormat(String contentType) {
        this.contentType = contentType;
    }

    // "employees" -> "employees.xlsx" or "employees.pdf"
    public String fileName(String name) {
        return name + "." + name().toLowerCase();
    }
}
