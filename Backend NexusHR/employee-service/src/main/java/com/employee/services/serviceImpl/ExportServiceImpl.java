package com.employee.services.serviceImpl;

import com.employee.domain.entity.Attendance;
import com.employee.domain.entity.Employee;
import com.employee.domain.entity.PayrollRun;
import com.employee.domain.entity.Payslip;
import com.employee.domain.enums.ExportFormat;
import com.employee.dtos.response.ExportFile;
import com.employee.exceptions.ResourceNotFoundException;
import com.employee.repositories.AttendanceRepository;
import com.employee.repositories.EmployeeRepository;
import com.employee.repositories.PayrollRunRepository;
import com.employee.repositories.PayslipRepository;
import com.employee.services.service.ExportService;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;

// Reads the data and puts it into rows. TableFileService turns the rows into a file.
@Service
public class ExportServiceImpl implements ExportService {

    private final EmployeeRepository employeeRepository;
    private final AttendanceRepository attendanceRepository;
    private final PayrollRunRepository payrollRunRepository;
    private final PayslipRepository payslipRepository;
    private final TableFileService tableFileService;

    public ExportServiceImpl(EmployeeRepository employeeRepository, AttendanceRepository attendanceRepository,
                             PayrollRunRepository payrollRunRepository, PayslipRepository payslipRepository,
                             TableFileService tableFileService) {
        this.employeeRepository = employeeRepository;
        this.attendanceRepository = attendanceRepository;
        this.payrollRunRepository = payrollRunRepository;
        this.payslipRepository = payslipRepository;
        this.tableFileService = tableFileService;
    }

    @Override
    @Transactional(readOnly = true)   // keeps the database session open, so department and manager can be read
    public ExportFile exportEmployees(ExportFormat format) {
        List<String> headers = List.of("Code", "Name", "Email", "Phone", "Designation", "Department",
                "Manager", "Type", "Status", "Joined", "Exit date");

        List<List<Object>> rows = new ArrayList<>();
        for (Employee employee : employeeRepository.findAll(Pageable.unpaged(Sort.by("firstName")))) {
            // ArrayList, because List.of() does not allow null values
            List<Object> row = new ArrayList<>();
            row.add(employee.getEmployeeCode());
            row.add(fullName(employee));
            row.add(employee.getEmail());
            row.add(employee.getPhone());
            row.add(employee.getDesignation());
            row.add(departmentName(employee));
            row.add(employee.getManager() == null ? null : fullName(employee.getManager()));
            row.add(employee.getEmploymentType());
            row.add(employee.getStatus());
            row.add(employee.getJoiningDate());
            row.add(employee.getExitDate());
            rows.add(row);
        }
        return file(format, "employees", "Employees", headers, rows);
    }

    @Override
    @Transactional(readOnly = true)
    public ExportFile exportAttendance(YearMonth month, ExportFormat format) {
        List<String> headers = List.of("Date", "Code", "Name", "Department", "Check in", "Check out",
                "Worked hours", "Status");

        List<List<Object>> rows = new ArrayList<>();
        for (Attendance day : attendanceRepository.findByWorkDateBetweenOrderByWorkDateAscEmployeeFirstNameAsc(
                month.atDay(1), month.atEndOfMonth())) {
            List<Object> row = new ArrayList<>();
            row.add(day.getWorkDate());
            row.add(day.getEmployee().getEmployeeCode());
            row.add(fullName(day.getEmployee()));
            row.add(departmentName(day.getEmployee()));
            row.add(day.getCheckInTime());
            row.add(day.getCheckOutTime());
            row.add(workedHours(day.getWorkedMinutes()));
            row.add(day.getAttendanceStatus());
            rows.add(row);
        }
        return file(format, "attendance-" + month, "Attendance " + month, headers, rows);
    }

    @Override
    @Transactional(readOnly = true)
    public ExportFile exportPayroll(Long runId, ExportFormat format) {
        PayrollRun run = payrollRunRepository.findById(runId)
                .orElseThrow(() -> new ResourceNotFoundException("Payroll run not found with id " + runId));
        List<String> headers = List.of("Code", "Name", "Working days", "Absent days", "Half days",
                "Gross pay", "PF", "Professional tax", "TDS", "Total deductions", "Net pay");

        List<List<Object>> rows = new ArrayList<>();
        for (Payslip payslip : payslipRepository.findByPayrollRunIdOrderByEmployeeFirstNameAsc(runId)) {
            List<Object> row = new ArrayList<>();
            row.add(payslip.getEmployee().getEmployeeCode());
            row.add(fullName(payslip.getEmployee()));
            row.add(payslip.getWorkingDays());
            row.add(payslip.getAbsentDays());
            row.add(payslip.getHalfDays());
            row.add(payslip.getGrossPay());
            row.add(payslip.getPf());
            row.add(payslip.getProfessionalTax());
            row.add(payslip.getTds());
            row.add(payslip.getTotalDeductions());
            row.add(payslip.getNetPay());
            rows.add(row);
        }

        // The status is in the name, so nobody mistakes a draft for the final numbers
        YearMonth month = YearMonth.of(run.getYear(), run.getMonth());
        String status = run.getStatus().name().toLowerCase();
        return file(format, "payroll-" + month + "-" + status, "Payroll " + month + " (" + status + ")", headers, rows);
    }

    private ExportFile file(ExportFormat format, String name, String title, List<String> headers, List<List<Object>> rows) {
        byte[] content = tableFileService.create(format, title, headers, rows);
        return new ExportFile(format.fileName(name), format.getContentType(), content);
    }

    private String fullName(Employee employee) {
        return employee.getFirstName() + " " + employee.getLastName();
    }

    private String departmentName(Employee employee) {
        return employee.getDepartment() == null ? null : employee.getDepartment().getName();
    }

    // 510 minutes -> 8.5 hours. Null = no check-out yet
    private Double workedHours(Integer minutes) {
        return minutes == null ? null : Math.round(minutes / 6.0) / 10.0;
    }
}
