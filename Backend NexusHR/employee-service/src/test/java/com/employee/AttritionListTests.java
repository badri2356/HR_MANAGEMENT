package com.employee;

import com.employee.config.AttendanceProperties;
import com.employee.domain.entity.Employee;
import com.employee.domain.enums.EmployeeStatus;
import com.employee.dtos.response.AttritionInsightDto;
import com.employee.repositories.*;
import com.employee.services.service.AttendanceService;
import com.employee.services.serviceImpl.InsightServiceImpl;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.TestingAuthenticationToken;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class AttritionListTests {

    // Why: the admin account runs the system, it is not a person who may leave
    @Test
    void adminIsNotInTheAttritionList() {
        // Given: one normal employee (id 1) and one admin (id 2)
        EmployeeRepository employeeRepository = mock(EmployeeRepository.class);
        when(employeeRepository.findWithSkillsByStatusIn(any())).thenReturn(List.of(employee(1L), employee(2L)));
        when(employeeRepository.findAdminEmployeeIds()).thenReturn(List.of(2L));

        InsightServiceImpl service = new InsightServiceImpl(
                employeeRepository, mock(DepartmentRepository.class), mock(AttendanceRepository.class),
                mock(PerformanceReviewRepository.class), mock(GoalRepository.class), mock(LeaveRequestRepository.class),
                mock(AttendanceService.class), mock(AttendanceProperties.class));

        // When: HR opens the list
        List<AttritionInsightDto> list = service.getAttritionRisk(
                new TestingAuthenticationToken("hr@test.example", null, "ROLE_HR"));

        // Then: only the normal employee is there
        assertEquals(1, list.size());
        assertEquals(1L, list.get(0).employeeId());
    }

    private Employee employee(Long id) {
        Employee employee = new Employee();
        employee.setId(id);
        employee.setFirstName("Test");
        employee.setLastName("Person");
        employee.setStatus(EmployeeStatus.ACTIVE);
        employee.setJoiningDate(LocalDate.now().minusYears(1));
        return employee;
    }
}
