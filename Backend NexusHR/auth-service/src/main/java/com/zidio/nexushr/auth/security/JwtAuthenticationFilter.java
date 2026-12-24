package com.zidio.nexushr.auth.security;

import com.zidio.nexushr.auth.services.service.JwtService;
import io.jsonwebtoken.Claims;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
@Slf4j
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtService jwtService;
    private final CustomUserDetailsService customUserDetailsService;
    private final StringRedisTemplate redisTemplate;                       // NEW: the revoked-token list
    // NEW: a name for the request attribute that carries the reason
    public static final String AUTH_ERROR = "auth_error";

    public JwtAuthenticationFilter(JwtService jwtService,
                                   CustomUserDetailsService customUserDetailsService,
                                   StringRedisTemplate redisTemplate) {
        this.jwtService = jwtService;
        this.customUserDetailsService = customUserDetailsService;
        this.redisTemplate = redisTemplate;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain)
            throws ServletException, IOException {

        String header = request.getHeader("Authorization");

        if (header == null || !header.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = header.substring(7);

        try {
            // NEW: read the claims once, and skip tokens that were logged out
            Claims claims = jwtService.parse(token);

            if (isRevoked(claims)) {
                // Not authenticated: protected endpoints answer 401/403,
                // public ones (like logout) still work
                filterChain.doFilter(request, response);
                return;
            }

            String username = claims.getSubject();                         // same as extractUsername(token)

            if (username != null &&
                    SecurityContextHolder.getContext().getAuthentication() == null) {

                UserDetails userDetails =
                        customUserDetailsService.loadUserByUsername(username);

                // isEnabled(): a token issued before the account was disabled no longer works
                if (userDetails.isEnabled() && jwtService.isTokenValid(token, userDetails)) {

                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(
                                    userDetails,
                                    null,
                                    userDetails.getAuthorities()
                            );

                    SecurityContextHolder.getContext()
                            .setAuthentication(authentication);
                }
            }

        } catch (io.jsonwebtoken.JwtException | IllegalArgumentException e) {
            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }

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