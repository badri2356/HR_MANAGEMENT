package com.zidio.nexushr.auth.services.service;

import com.zidio.nexushr.auth.domain.entity.User;
import com.zidio.nexushr.auth.domain.enums.RoleName;
import com.zidio.nexushr.auth.domain.enums.UserStatus;
import com.zidio.nexushr.auth.events.UserProvisionedEvent;
import com.zidio.nexushr.auth.exceptions.ResourceNotFoundException;
import com.zidio.nexushr.auth.repositories.RoleRepository;
import com.zidio.nexushr.auth.repositories.UserRepository;
import com.zidio.nexushr.auth.security.TokenUtil;
import com.zidio.nexushr.auth.services.serviceImpl.EmailService;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.Optional;


@Service
@RequiredArgsConstructor
public class UserProvisionService {

    public static final Duration INVITATION_VALIDITY = Duration.ofHours(48);

    private final UserRepository users;
    private final RoleRepository roles;
    private final PasswordLinkService passwordLinkService;
    private final EmailService emailService;
    private final ApplicationEventPublisher eventPublisher;
    private final PasswordEncoder passwordEncoder;

    /**
     * Creates (or links) the login account for an employee and returns its user id.
     * Idempotent: calling it again for the same email and employee returns the same user,
     * so employee-service can safely retry.
     */
    @Transactional
    public Long provision(String rawEmail, Long employeeId) {
        String email = rawEmail.trim().toLowerCase();

        Optional<User> existing = users.findByEmail(email);
        if (existing.isPresent()) {
            return linkEmployee(existing.get(), employeeId);
        }

        User user = new User();
        user.setEmail(email);
        // Random password nobody knows: the employee sets their own through the invitation link
        user.setPasswordHash(passwordEncoder.encode(TokenUtil.newToken()));
        user.getRoles().add(roles.findByName(RoleName.EMPLOYEE)
                .orElseThrow(() -> new IllegalStateException("EMPLOYEE role is not seeded")));
        user.setStatus(UserStatus.ACTIVE);
        user.setInvitationPending(true);
        user.setEmployeeId(employeeId);

        // saveAndFlush: fail on DB constraints before the event is published
        User saved = users.saveAndFlush(user);
        eventPublisher.publishEvent(new UserProvisionedEvent(saved.getId(), saved.getEmail()));

        return saved.getId();
    }

    /**
     * Sends a fresh invitation link. The password is never changed.
     * Not transactional on purpose: the link must be committed before the email is sent.
     */
    public void resendInvitation(Long userId) {
        User user = users.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        if (!user.isInvitationPending()) {
            throw new IllegalStateException("This user has already set a password");
        }

        String link = passwordLinkService.createPasswordLink(userId, INVITATION_VALIDITY);
        emailService.sendWelcome(user.getEmail(), link);
    }

    // Existing account: only the employee link may change, never the password, and no new invitation
    private Long linkEmployee(User user, Long employeeId) {
        // A pending account with another employeeId comes from an employee create that rolled back,
        // so re-linking it is correct (and makes retries work).
        boolean canLink = user.getEmployeeId() == null
                || user.getEmployeeId().equals(employeeId)
                || user.isInvitationPending();
        if (!canLink) {
            throw new IllegalStateException("This account is already linked to another employee");
        }

        user.setEmployeeId(employeeId);
        return users.saveAndFlush(user).getId();
    }
}
