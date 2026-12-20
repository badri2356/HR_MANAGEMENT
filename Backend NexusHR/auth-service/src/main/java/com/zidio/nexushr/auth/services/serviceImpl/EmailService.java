package com.zidio.nexushr.auth.services.serviceImpl;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Slf4j
@Service
public class EmailService {

    private final ObjectProvider<JavaMailSender> mailSender;

    @Value("${app.mail.from:no-reply@nexushr.com}")
    private String fromAddress;

    // Local development only: prints reset/welcome links in the console
    @Value("${app.mail.log-links:false}")
    private boolean logLinks;

    public EmailService(ObjectProvider<JavaMailSender> mailSender) {
        this.mailSender = mailSender;
    }

    public void sendPasswordReset(String to, String resetLink) {
        send(to, "Reset your NexusHR password",
                "Hi,\n\n" +
                        "Click the link below to reset your password:\n\n" +
                        resetLink +
                        "\n\nThis link expires in 15 minutes." +
                        "\nIf you didn't request this, you can ignore this email.",
                "Password reset", resetLink);
    }

    public void sendWelcome(String to, String setPasswordLink) {
        send(to, "Welcome to NexusHR - set your password",
                "Hi,\n\n" +
                        "Your NexusHR account has been created. " +
                        "Click the link below to set your password:\n\n" +
                        setPasswordLink +
                        "\n\nThis link expires in 48 hours." +
                        "\nIf it has expired, ask HR to send you a new invitation.",
                "Welcome", setPasswordLink);
    }

    // The link lets anyone set the password, so it must never reach the normal logs
    private void send(String to, String subject, String text, String type, String link) {

        if (logLinks) {
            log.info("[DEV ONLY] {} link for {}: {}", type, to, link);
        }

        JavaMailSender sender = mailSender.getIfAvailable();

        if (sender == null) {
            log.warn("{} email to {} not sent: no mail server is configured", type, to);
            return;
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromAddress);
        message.setTo(to);
        message.setSubject(subject);
        message.setText(text);

        try {
            sender.send(message);
            log.info("{} email sent to {}", type, to);
        } catch (Exception e) {
            log.error("Could not send {} email to {}: {}", type, to, e.getMessage());
        }
    }
}
