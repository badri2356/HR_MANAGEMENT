package com.zidio.nexushr.auth.services.service;

import com.zidio.nexushr.auth.domain.entity.PasswordResetToken;
import com.zidio.nexushr.auth.domain.entity.User;
import com.zidio.nexushr.auth.exceptions.ResourceNotFoundException;
import com.zidio.nexushr.auth.repositories.PasswordResetTokenRepository;
import com.zidio.nexushr.auth.repositories.UserRepository;
import com.zidio.nexushr.auth.security.TokenUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;

@Service
@RequiredArgsConstructor
public class PasswordLinkService {

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;

    // Where the link points (the frontend's reset page)
    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    /**
     * Creates a one-time set/reset-password link and cancels the user's older ones.
     * REQUIRES_NEW: the token is committed when this returns, so the caller can send the email safely.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public String createPasswordLink(Long userId, Duration validFor) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        // Only the newest link should work. Flush so the delete runs before the insert (user_id is unique)
        passwordResetTokenRepository.deleteByUser(user);
        passwordResetTokenRepository.flush();

        // The raw token goes in the link, only its hash is stored
        String rawToken = TokenUtil.newToken();

        PasswordResetToken resetToken = new PasswordResetToken();
        resetToken.setUser(user);
        resetToken.setToken(TokenUtil.sha256Hex(rawToken));
        resetToken.setExpiresAt(Instant.now().plus(validFor));
        passwordResetTokenRepository.save(resetToken);

        return frontendUrl + "/reset-password?token=" + rawToken;
    }
}
