package com.employee.events;

import com.employee.dtos.response.NotificationResponseDto;
import com.employee.repositories.EmployeeRepository;
import com.employee.services.service.NotificationService;
import com.employee.services.serviceImpl.NotificationEmailService;
import com.employee.services.serviceImpl.SmsService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Slf4j
@Component
public class NotificationListener {

    private final NotificationService notificationService;
    private final SimpMessagingTemplate messagingTemplate;      // the "postman" that delivers WebSocket messages
    private final NotificationEmailService emailService;
    private final SmsService smsService;
    private final EmployeeRepository employeeRepository;

    public NotificationListener(NotificationService notificationService,
                                SimpMessagingTemplate messagingTemplate, NotificationEmailService emailService, SmsService smsService, EmployeeRepository employeeRepository) {
        this.notificationService = notificationService;
        this.messagingTemplate = messagingTemplate;
        this.emailService = emailService;
        this.smsService = smsService;
        this.employeeRepository = employeeRepository;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void handleNotificationEvent(NotificationEvent event) {
        String email = event.recipientEmail().toLowerCase();
        try {
            //Save it for the bell
            NotificationResponseDto saved = notificationService.create(
                    email, event.notificationType(), event.message());

            //Push it instantly to an open browser
            messagingTemplate.convertAndSendToUser(email, "/queue/notifications", saved);

            // Announcements and reminders are only shown in the bell
            if (!event.notificationType().isSentByEmail()) {
                return;
            }

            //New email in the background
            emailService.send(email, event.notificationType().getTitle(), event.message());

            //if the employee has a phone number
            employeeRepository.findByEmail(email)
                    .ifPresent(employee -> smsService.send(employee.getPhone(),
                            event.notificationType().getTitle() + ": " + event.message()));

        } catch (Exception e) {
            log.error("Could not deliver {} notification to {}: {}",
                    event.notificationType(), email, e.getMessage());
        }
    }
}
