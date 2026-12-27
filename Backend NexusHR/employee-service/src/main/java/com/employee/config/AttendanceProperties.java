package com.employee.config;

import com.employee.domain.enums.AttendanceStatus;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.validation.annotation.Validated;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Set;

// The office rules from application.yml (app.attendance).
// @Validated: a missing or wrong value stops the app at startup, not later at check-out.
@Validated
@ConfigurationProperties(prefix = "app.attendance")
public record AttendanceProperties(
        @NotNull @DateTimeFormat(pattern = "HH:mm") LocalTime officeStart,
        @Positive int fullDayHours,
        @Positive int halfDayHours,
        Set<LocalDate> holidays) {

    public AttendanceProperties {
        holidays = holidays == null ? Set.of() : Set.copyOf(holidays);   // no list in the yml = no holidays
    }

    // The final status of a day. A full day keeps the check-in status (PRESENT or LATE).
    public AttendanceStatus statusAtCheckOut(int workedMinutes, AttendanceStatus statusAtCheckIn) {
        if (workedMinutes < halfDayHours * 60) {
            return AttendanceStatus.ABSENT;
        }
        return workedMinutes < fullDayHours * 60 ? AttendanceStatus.HALF_DAY : statusAtCheckIn;
    }

    // Used by absent days, payroll and attrition, so they always count the same days
    public boolean isWorkingDay(LocalDate day) {
        return day.getDayOfWeek() != DayOfWeek.SATURDAY
                && day.getDayOfWeek() != DayOfWeek.SUNDAY
                && !holidays.contains(day);
    }
}
