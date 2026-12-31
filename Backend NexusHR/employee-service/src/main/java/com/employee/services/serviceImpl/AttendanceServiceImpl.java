package com.employee.services.serviceImpl;

import com.employee.config.AttendanceProperties;
import com.employee.domain.entity.Attendance;
import com.employee.domain.entity.Employee;
import com.employee.domain.enums.AttendanceStatus;
import com.employee.domain.enums.EmployeeStatus;
import com.employee.domain.enums.LeaveStatus;
import com.employee.dtos.response.AttendanceResponseDto;
import com.employee.dtos.response.AttendanceSummaryDto;
import com.employee.exceptions.DuplicateResourceException;
import com.employee.exceptions.ResourceNotFoundException;
import com.employee.repositories.AttendanceRepository;
import com.employee.repositories.EmployeeRepository;
import com.employee.repositories.LeaveRequestRepository;
import com.employee.services.service.AttendanceService;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class AttendanceServiceImpl implements AttendanceService {

    private static final ZoneId OFFICE_ZONE = ZoneId.of("Asia/Kolkata");
    // People in their notice period still work until their exit date
    private static final List<EmployeeStatus> WORKING = List.of(EmployeeStatus.ACTIVE, EmployeeStatus.NOTICE_PERIOD);

    private final AttendanceRepository attendanceRepository;
    private final EmployeeRepository employeeRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final AttendanceProperties rules;

    public AttendanceServiceImpl(AttendanceRepository attendanceRepository, EmployeeRepository employeeRepository, LeaveRequestRepository leaveRequestRepository, AttendanceProperties rules) {
        this.attendanceRepository = attendanceRepository;
        this.employeeRepository = employeeRepository;
        this.leaveRequestRepository = leaveRequestRepository;
        this.rules = rules;
    }

    @Override
    @Transactional
    public AttendanceResponseDto checkIn(String email) {

        Employee activeEmployee = findWorkingEmployee(email);
        LocalDate today = LocalDate.now(OFFICE_ZONE);
        LocalTime now = LocalTime.now(OFFICE_ZONE).withNano(0);

        if (attendanceRepository.existsByEmployeeIdAndWorkDate(activeEmployee.getId(), today)) {
            throw new DuplicateResourceException("You are already checked in today");
        }

        Attendance attendance = new Attendance();

        attendance.setEmployee(activeEmployee);
        attendance.setWorkDate(today);
        attendance.setCheckInTime(now);
        attendance.setAttendanceStatus(now.isAfter(rules.officeStart()) ? AttendanceStatus.LATE : AttendanceStatus.PRESENT);

        Attendance save = attendanceRepository.save(attendance);

        return toResponse(save);
    }

    @Override
    @Transactional
    public AttendanceResponseDto checkOut(String email) {
        Employee activeEmployee = findWorkingEmployee(email);
        LocalDate today = LocalDate.now(OFFICE_ZONE);
        LocalTime now = LocalTime.now(OFFICE_ZONE).withNano(0);

        Attendance attendance = attendanceRepository.findByEmployeeIdAndWorkDate(activeEmployee.getId(), today)
                .orElseThrow(
                        () -> new IllegalStateException("You are not checked in today")
                );
        if (attendance.getCheckOutTime() != null) {
            throw new IllegalStateException("You are already checked out for today");
        }

        int worked = (int) Duration.between(attendance.getCheckInTime(), now).toMinutes();

        attendance.setCheckOutTime(now);
        attendance.setWorkedMinutes(worked);
        attendance.setAttendanceStatus(rules.statusAtCheckOut(worked, attendance.getAttendanceStatus()));

        return toResponse(attendanceRepository.save(attendance));
    }

    // Every night: a past day without a check-out becomes a half day, because we don't know how long they worked.
    // It checks all past days, so a night when the server was off is fixed the next time.
    @Scheduled(cron = "0 5 0 * * *", zone = "Asia/Kolkata")
    @Transactional
    public void closeForgottenCheckOuts() {
        attendanceRepository.findByWorkDateBeforeAndCheckOutTimeIsNullAndAttendanceStatusIn(
                        LocalDate.now(OFFICE_ZONE), List.of(AttendanceStatus.PRESENT, AttendanceStatus.LATE))
                .forEach(a -> a.setAttendanceStatus(AttendanceStatus.HALF_DAY));   // saved when the transaction ends
    }

    @Override
    @Transactional(readOnly = true)
    public AttendanceSummaryDto attendanceSummary(Authentication authentication) {
        LocalDate today = LocalDate.now(OFFICE_ZONE);
        // A manager gets the numbers of their own team only
        if (!isHrOrAdmin(authentication)) {
            return teamSummary(today, authentication.getName().toLowerCase());
        }

        long active = employeeRepository.countByStatusIn(WORKING);
        long present = attendanceRepository.countByWorkDateAndAttendanceStatus(today, AttendanceStatus.PRESENT);
        long late = attendanceRepository.countByWorkDateAndAttendanceStatus(today, AttendanceStatus.LATE);
        long halfDay = attendanceRepository.countByWorkDateAndAttendanceStatus(today, AttendanceStatus.HALF_DAY);
        long notCheckedIn = Math.max(
                0, active - present - late - halfDay);


        return new AttendanceSummaryDto(today, active, present, late, halfDay, notCheckedIn);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AttendanceResponseDto> getMyAttendance(String email, YearMonth month) {

        Employee employee = employeeRepository.findByEmail(email.toLowerCase())
                .orElseThrow(() ->
                        new ResourceNotFoundException(
                                "No employee profile found for " + email
                        ));

        LocalDate from = month.atDay(1);
        LocalDate to = month.atEndOfMonth();

        return attendanceRepository
                .findByEmployeeIdAndWorkDateBetweenOrderByWorkDateAsc(
                        employee.getId(), from, to
                )
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<AttendanceResponseDto> getAttendanceByDate(LocalDate date, Authentication authentication) {

        List<Attendance> records = isHrOrAdmin(authentication)
                ? attendanceRepository.findByWorkDateOrderByCheckInTimeAsc(date)
                : attendanceRepository.findByWorkDateAndEmployeeManagerEmailOrderByCheckInTimeAsc(
                        date, authentication.getName().toLowerCase());

        return records.stream()
                .map(this::toResponse)
                .toList();
    }


    // Working days with no attendance record, or with one marked ABSENT
    @Override
    @Transactional(readOnly = true)
    public List<LocalDate> findAbsentDates(Employee employee, YearMonth month) {
        Map<LocalDate, AttendanceStatus> statusByDay = statusByDay(employee, month);

        return expectedDays(employee, month).stream()
                .filter(day -> !statusByDay.containsKey(day) || statusByDay.get(day) == AttendanceStatus.ABSENT)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<LocalDate> findHalfDays(Employee employee, YearMonth month) {
        Map<LocalDate, AttendanceStatus> statusByDay = statusByDay(employee, month);

        return expectedDays(employee, month).stream()
                .filter(day -> statusByDay.get(day) == AttendanceStatus.HALF_DAY)
                .toList();
    }

    // True if at least one attendance record exists in the month (i.e. the month was tracked)
    @Override
    public boolean hasAttendanceData(YearMonth month) {
        return attendanceRepository.existsByWorkDateBetween(month.atDay(1), month.atEndOfMonth());
    }

    // The days this employee had to work in the month: from the joining date to the exit date, never after yesterday,
    // without weekends, holidays and approved leave
    private List<LocalDate> expectedDays(Employee employee, YearMonth month) {
        LocalDate start = month.atDay(1);
        if (employee.getJoiningDate().isAfter(start)) {
            start = employee.getJoiningDate();
        }

        LocalDate end = month.atEndOfMonth();
        LocalDate yesterday = LocalDate.now(OFFICE_ZONE).minusDays(1);
        if (yesterday.isBefore(end)) {
            end = yesterday;
        }
        if (employee.getExitDate() != null && employee.getExitDate().isBefore(end)) {
            end = employee.getExitDate();
        }
        if (end.isBefore(start)) {
            return List.of();
        }

        Set<LocalDate> approvedLeaveDates = leaveRequestRepository.findByEmployeeIdOrderByFromDateDesc(employee.getId())
                .stream()
                .filter(l -> l.getStatus() == LeaveStatus.APPROVED)
                .flatMap(l -> l.getFromDate().datesUntil(l.getToDate().plusDays(1)))
                .collect(Collectors.toSet());

        return start.datesUntil(end.plusDays(1))
                .filter(rules::isWorkingDay)
                .filter(day -> !approvedLeaveDates.contains(day))
                .toList();
    }

    // One record per day (unique in the database), so a map is safe
    private Map<LocalDate, AttendanceStatus> statusByDay(Employee employee, YearMonth month) {
        return attendanceRepository
                .findByEmployeeIdAndWorkDateBetweenOrderByWorkDateAsc(employee.getId(), month.atDay(1), month.atEndOfMonth())
                .stream()
                .collect(Collectors.toMap(Attendance::getWorkDate, Attendance::getAttendanceStatus));
    }

    private boolean isHrOrAdmin(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_HR") || a.getAuthority().equals("ROLE_ADMIN"));
    }

    // Same numbers as attendanceSummary(), but only for the people who report to this manager
    private AttendanceSummaryDto teamSummary(LocalDate today, String managerEmail) {
        List<Attendance> records = attendanceRepository
                .findByWorkDateAndEmployeeManagerEmailOrderByCheckInTimeAsc(today, managerEmail);

        long active = employeeRepository.countByManagerEmailAndStatusIn(managerEmail, WORKING);
        long present = countStatus(records, AttendanceStatus.PRESENT);
        long late = countStatus(records, AttendanceStatus.LATE);
        long halfDay = countStatus(records, AttendanceStatus.HALF_DAY);
        long notCheckedIn = Math.max(0, active - present - late - halfDay);

        return new AttendanceSummaryDto(today, active, present, late, halfDay, notCheckedIn);
    }

    private static long countStatus(List<Attendance> records, AttendanceStatus status) {
        return records.stream()
                .filter(r -> r.getAttendanceStatus() == status)
                .count();
    }

    private Employee findWorkingEmployee(String email) {
        Employee employee = employeeRepository.findByEmail(email.toLowerCase())
                .orElseThrow(
                        () -> new ResourceNotFoundException("No employee found for " + email)
                );
        if (!WORKING.contains(employee.getStatus())) {
            throw new IllegalStateException("Only working employees can mark attendance");
        }
        return employee;
    }

    private AttendanceResponseDto toResponse(Attendance attendance) {
        AttendanceResponseDto response = new AttendanceResponseDto();

        response.setId(attendance.getId());
        response.setEmployeeId(attendance.getEmployee().getId());
        response.setEmployeeName(attendance.getEmployee().getFirstName() + " "
                + attendance.getEmployee().getLastName());
        response.setWorkDate(attendance.getWorkDate());
        response.setCheckInTime(attendance.getCheckInTime());
        response.setCheckOutTime(attendance.getCheckOutTime());
        response.setWorkedMinutes(attendance.getWorkedMinutes());
        response.setStatus(attendance.getAttendanceStatus());

        return response;
    }
}
