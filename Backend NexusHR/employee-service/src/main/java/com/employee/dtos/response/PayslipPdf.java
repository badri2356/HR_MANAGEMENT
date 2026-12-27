package com.employee.dtos.response;

// Carries a finished payslip PDF from the service to the controller.
// fileName -> the name the browser saves it as, e.g. "Payslip-Rohit-Sharma-2026-11.pdf"
// content  -> the PDF file itself, as bytes (kept in memory, never saved to disk)

public record PayslipPdf(
        String fileName,
        byte[] content
) {
}
