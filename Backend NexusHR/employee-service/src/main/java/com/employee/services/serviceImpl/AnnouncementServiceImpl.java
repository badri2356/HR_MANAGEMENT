package com.employee.services.serviceImpl;

import com.employee.domain.entity.Announcement;
import com.employee.domain.entity.Employee;
import com.employee.domain.enums.EmployeeStatus;
import com.employee.domain.enums.NotificationType;
import com.employee.dtos.request.AnnouncementRequestDto;
import com.employee.dtos.response.AnnouncementResponseDto;
import com.employee.events.NotificationEvent;
import com.employee.exceptions.ResourceNotFoundException;
import com.employee.repositories.AnnouncementRepository;
import com.employee.repositories.EmployeeRepository;
import com.employee.services.service.AnnouncementService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AnnouncementServiceImpl implements AnnouncementService {

    private static final List<EmployeeStatus> WORKING = List.of(EmployeeStatus.ACTIVE, EmployeeStatus.NOTICE_PERIOD);

    private final AnnouncementRepository announcementRepository;
    private final EmployeeRepository employeeRepository;
    private final ApplicationEventPublisher eventPublisher;

    public AnnouncementServiceImpl(AnnouncementRepository announcementRepository, EmployeeRepository employeeRepository,
                                   ApplicationEventPublisher eventPublisher) {
        this.announcementRepository = announcementRepository;
        this.employeeRepository = employeeRepository;
        this.eventPublisher = eventPublisher;
    }

    @Override
    @Transactional   // NotificationListener waits for the commit, so nobody gets a message about news that was not saved
    public AnnouncementResponseDto create(AnnouncementRequestDto request, String authorEmail) {
        Announcement announcement = new Announcement();
        announcement.setTitle(request.title().trim());
        announcement.setMessage(request.message().trim());
        Announcement saved = announcementRepository.save(announcement);

        for (Employee employee : employeeRepository.findByStatusIn(WORKING)) {
            // The author already knows the news
            if (!employee.getEmail().equalsIgnoreCase(authorEmail)) {
                eventPublisher.publishEvent(new NotificationEvent(
                        employee.getEmail(), NotificationType.ANNOUNCEMENT, saved.getTitle()));
            }
        }
        return toResponse(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AnnouncementResponseDto> getLatest() {
        return announcementRepository.findTop20ByOrderByCreatedAtDesc().stream()
                .map(this::toResponse)
                .toList();
    }

    @Override
    @Transactional
    public void delete(Long id) {
        Announcement announcement = announcementRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Announcement not found with id " + id));
        announcementRepository.delete(announcement);
    }

    private AnnouncementResponseDto toResponse(Announcement announcement) {
        return new AnnouncementResponseDto(
                announcement.getId(),
                announcement.getTitle(),
                announcement.getMessage(),
                announcement.getCreatedAt());
    }
}
