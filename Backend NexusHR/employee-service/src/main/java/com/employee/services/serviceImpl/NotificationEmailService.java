package com.employee.services.serviceImpl;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class NotificationEmailService {
    private final ObjectProvider<JavaMailSender> mailSenders;

    @Value("${app.mail.from:no-reply@nexushr.com}")
    private String from;

    @Value("${app.mail.redirect-to:}")
    private String redirectTo;
    private JavaMailSender sender;

    public NotificationEmailService(ObjectProvider<JavaMailSender> mailSenders) {
        this.mailSenders = mailSenders;
    }

    @Async
    public void send(String to, String subject, String body) {
        JavaMailSender sender = mailSenders.getIfAvailable();
        if (sender == null) {
            log.info("[EMAIL not configured] to {}: {}", to, subject);
            return;
        }

        // While testing, send to our own inbox, and show who it was really for
        boolean redirect = redirectTo != null && !redirectTo.isBlank();
        String actualTo = redirect ? redirectTo : to;
        String actualSubject = redirect ? "[for " + to + "] " + subject : subject;

        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(from);
            message.setTo(actualTo);
            message.setSubject("NexusHR: " + actualSubject);
            message.setText("Hi,\n\n" + body + "\n\nOpen NexusHR to see the details.\n\n— NexusHR");
            sender.send(message);
            log.info("Email '{}' sent to {}", subject, actualTo);
        } catch (Exception e) {
            // An email problem must never break anything else
            log.error("Could not send email to {}: {}", actualTo, e.getMessage());
        }
    }
}
