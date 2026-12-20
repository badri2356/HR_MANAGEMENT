package com.zidio.nexushr.auth.events;

import com.zidio.nexushr.auth.services.service.PasswordLinkService;
import com.zidio.nexushr.auth.services.service.UserProvisionService;
import com.zidio.nexushr.auth.services.serviceImpl.EmailService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Slf4j
@Component
@RequiredArgsConstructor
public class UserProvisionedListener {

    private final PasswordLinkService passwordLinkService;
    private final EmailService emailService;

    // Runs only once the new user is committed. The link is committed in its own transaction before the email goes out.
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void handleUserProvisioned(UserProvisionedEvent event) {
        try {
            String link = passwordLinkService.createPasswordLink(
                    event.userId(), UserProvisionService.INVITATION_VALIDITY);
            emailService.sendWelcome(event.email(), link);
        } catch (Exception e) {
            // The account exists either way; an admin can use resend-invitation. Never log the link here.
            log.error("Could not send the invitation for user {}: {}", event.userId(), e.getMessage());
        }
    }
}
