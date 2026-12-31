package com.employee;

import com.employee.domain.entity.Employee;
import com.employee.domain.enums.NotificationType;
import com.employee.dtos.request.AnnouncementRequestDto;
import com.employee.events.NotificationEvent;
import com.employee.repositories.AnnouncementRepository;
import com.employee.repositories.EmployeeRepository;
import com.employee.services.serviceImpl.AnnouncementServiceImpl;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

class AnnouncementTests {

    // Why: everyone should see the news in the bell, but the author already knows it
    @Test
    void everyoneExceptTheAuthorIsNotified() {
        // Given: HR writes the news, and one other person works here
        AnnouncementRepository announcements = mock(AnnouncementRepository.class);
        EmployeeRepository employees = mock(EmployeeRepository.class);
        ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
        when(announcements.save(any())).thenAnswer(call -> call.getArgument(0));
        when(employees.findByStatusIn(any())).thenReturn(List.of(
                employee("hr@test.example"), employee("rohit@test.example")));

        // When
        AnnouncementServiceImpl service = new AnnouncementServiceImpl(announcements, employees, events);
        service.create(new AnnouncementRequestDto("Office closed", "Monday is a holiday"), "hr@test.example");

        // Then: only the other person gets a message
        verify(events).publishEvent(new NotificationEvent(
                "rohit@test.example", NotificationType.ANNOUNCEMENT, "Office closed"));
        verifyNoMoreInteractions(events);
    }

    private Employee employee(String email) {
        Employee employee = new Employee();
        employee.setEmail(email);
        return employee;
    }
}
