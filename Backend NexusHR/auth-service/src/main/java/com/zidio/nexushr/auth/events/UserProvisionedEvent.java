package com.zidio.nexushr.auth.events;

// "A new login was created for this email"
public record UserProvisionedEvent(Long userId, String email) {
}