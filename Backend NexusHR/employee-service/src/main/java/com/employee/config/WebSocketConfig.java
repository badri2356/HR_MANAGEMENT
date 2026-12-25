package com.employee.config;

import com.employee.services.serviceImpl.JwtService;
import io.jsonwebtoken.Claims;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import java.util.List;

@Slf4j
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final JwtService jwtService;
    private final StringRedisTemplate redisTemplate;   // the list of logged-out tokens, written by auth-service

    public WebSocketConfig(JwtService jwtService, StringRedisTemplate redisTemplate) {
        this.jwtService = jwtService;
        this.redisTemplate = redisTemplate;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns("*");    // any website may connect while developing
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/queue");      // a simple built-in post office for "/queue/..." channels
        registry.setUserDestinationPrefix("/user"); // "/user/..." means "this one user's private channel"
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);

                // Only check when the browser first connects
                if (accessor != null && StompCommand.CONNECT.equals(accessor.getCommand())) {

                    String header = accessor.getFirstNativeHeader("Authorization");
                    if (header == null || !header.startsWith("Bearer ")) {
                        throw new IllegalArgumentException("Missing token");      // no token → connection refused
                    }

                    // JWT verification
                    Claims claims = jwtService.parse(header.substring(7));
                    if (isRevoked(claims)) {
                        throw new IllegalArgumentException("Token was logged out");   // connection refused
                    }
                    String email = claims.getSubject().toLowerCase();

                    accessor.setUser(new UsernamePasswordAuthenticationToken(email, null, List.of()));
                }
                return message;
            }
        });
    }

    // Same rule as JwtAuthenticationFilter: if Redis is down, skip the check so the app keeps working
    private boolean isRevoked(Claims claims) {
        if (claims.getId() == null) {
            return false;
        }
        try {
            return Boolean.TRUE.equals(redisTemplate.hasKey("revoked:" + claims.getId()));
        } catch (Exception e) {
            log.warn("Redis unavailable, revocation check skipped: {}", e.getMessage());
            return false;
        }
    }
}