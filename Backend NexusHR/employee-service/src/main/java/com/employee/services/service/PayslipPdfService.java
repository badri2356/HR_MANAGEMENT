package com.employee.services.service;

import com.employee.domain.entity.Payslip;

public interface PayslipPdfService {

    byte[] createPdf(Payslip payslip);
}