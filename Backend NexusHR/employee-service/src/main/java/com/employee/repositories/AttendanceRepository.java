
package com.employee.repositories;

import com.employee.domain.entity.Attendance;
import com.employee.domain.enums.AttendanceStatus;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AttendanceRepository extends JpaRepository<Attendance, Long> {

    boolean existsByEmployeeIdAndWorkDate(
            Long employeeId,
            LocalDate workDate
    );

    Optional<Attendance> findByEmployeeIdAndWorkDate(
            Long employeeId,
            LocalDate workDate
    );

    List<Attendance> findByEmployeeIdAndWorkDateBetweenOrderByWorkDateAsc(
            Long employeeId,
            LocalDate from,
            LocalDate to
    );

    @EntityGraph(attributePaths = {"employee"})
    List<Attendance> findByWorkDateOrderByCheckInTimeAsc(
            LocalDate workDate
    );

    // Same as above, but only a manager's own team
    @EntityGraph(attributePaths = {"employee"})
    List<Attendance> findByWorkDateAndEmployeeManagerEmailOrderByCheckInTimeAsc(
            LocalDate workDate,
            String managerEmail
    );

    long countByWorkDateAndAttendanceStatus(
            LocalDate workDate,
            AttendanceStatus status
    );
    //any employee have an attendance record in this date range
    boolean existsByWorkDateBetween(
            LocalDate from,
            LocalDate to
    );
    // Everyone's attendance in a date range, for the export. Loads employee and department in the same query
    @EntityGraph(attributePaths = {"employee", "employee.department"})
    List<Attendance> findByWorkDateBetweenOrderByWorkDateAscEmployeeFirstNameAsc(
            LocalDate from,
            LocalDate to
    );

    // Days before this date with a check-in but no check-out
    List<Attendance> findByWorkDateBeforeAndCheckOutTimeIsNullAndAttendanceStatusIn(
            LocalDate date,
            List<AttendanceStatus> statuses
    );
}
